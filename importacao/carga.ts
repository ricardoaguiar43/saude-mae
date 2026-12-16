// Carga dos itens aprovados nos lotes de revisão (fase 8). Usada por importacao/carregar.ts e pelos testes.
// Valida tudo antes de gravar; grava com upsert por origem_ref (origem = 'importacao'), então rodar de novo
// não duplica nada, e itens sem mudança não são regravados (cada UPDATE geraria histórico).
import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { LIMITE_ANEXO, caminhoAnexo } from "@/lib/anexos/caminho";
import { DEFS, ENTIDADES, SCHEMAS, type NomeEntidade } from "@/lib/entidades";
import { dataOpcional, textoOpcional } from "@/lib/entidades/zod";

/** Pendências ficam fora dos lotes: a família as resolve no app, e a carga desfaria isso. */
type NomeImportavel = Exclude<NomeEntidade, "pendencias">;
export type Tabela = NomeImportavel | "anexos";
export const ORDEM: Tabela[] = ["medicos", "consultas", "exames", "prescricoes", "condicoes", "ocorrencias", "anexos"];

const PREFIXO: Record<Tabela, string> = {
  medicos: "medico",
  consultas: "consulta",
  exames: "exame",
  prescricoes: "prescricao",
  condicoes: "condicao",
  ocorrencias: "ocorrencia",
  anexos: "anexo",
};
const TABELA_DO_PREFIXO = Object.fromEntries(Object.entries(PREFIXO).map(([t, p]) => [p, t as Tabela]));

/** Referências aceitas por entidade e as tabelas para onde cada uma pode apontar. */
const REFERENCIAS: Record<Tabela, Record<string, Tabela[]>> = {
  medicos: {},
  consultas: { medico_id: ["medicos"] },
  exames: { medico_solicitante_id: ["medicos"], consulta_id: ["consultas"] },
  prescricoes: { medico_id: ["medicos"], consulta_id: ["consultas"], substitui_id: ["prescricoes"] },
  condicoes: { medico_id: ["medicos"] },
  ocorrencias: {},
  anexos: { entidade: ENTIDADES.filter((e): e is NomeImportavel => e !== "pendencias") },
};

const CHAVE = /^[a-z]+:[a-z0-9][a-z0-9._-]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const referencia = z.string().refine((v) => CHAVE.test(v) || UUID.test(v), "deve ser a chave de um item ou um uuid");

const fonteSchema = z.strictObject({
  tipo: z.enum(["whatsapp", "audio", "arquivo", "notion"]),
  ref: z.string().min(1),
  trecho: z.string().optional(),
});

const itemSchema = z.strictObject({
  chave: z.string().regex(CHAVE, "chave inválida (ex.: consulta:2025-03-10-cardiologia)"),
  entidade: z.enum(ORDEM as [Tabela, ...Tabela[]]),
  campos: z.record(z.string(), z.unknown()),
  referencias: z
    .strictObject({
      medico_id: referencia.optional(),
      medico_solicitante_id: referencia.optional(),
      consulta_id: referencia.optional(),
      substitui_id: referencia.optional(),
      entidade: referencia.optional(),
    })
    .optional(),
  arquivo: z.string().min(1).optional(),
  fontes: z.array(fonteSchema).min(1, "informe ao menos uma fonte"),
  confianca: z.enum(["alta", "media", "baixa"]),
  conflitos: z.array(z.string()),
  status: z.enum(["pendente", "aprovado", "rejeitado"]),
  nota_revisao: z.string().optional(),
});

const loteSchema = z.strictObject({
  lote: z.string().regex(/^lote-[a-z0-9-]+$/, "nome de lote inválido (ex.: lote-001)"),
  descricao: z.string().optional(),
  itens: z.array(itemSchema),
});

const anexoCamposSchema = z.strictObject({
  nome_arquivo: textoOpcional(300),
  mime: textoOpcional(100),
  data_documento: dataOpcional(),
  texto_extraido: textoOpcional(1_000_000),
});

const mensagemSchema = z.object({
  ref: z.string().regex(/^whatsapp:\S+$/),
  data_hora: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "data_hora inválida"),
  autor: z.string().nullable().optional(),
  texto: z.string().nullable().optional(),
  midia: z.string().nullable().optional(),
});

export type Item = z.infer<typeof itemSchema>;
export type Mensagem = z.infer<typeof mensagemSchema>;
export type LoteLido = { arquivo: string; conteudo: unknown };

type Contagem = { criados: number; atualizados: number; inalterados: number };
export type Relatorio = {
  simulado: boolean;
  erros: string[];
  avisos: string[];
  ignorados: { pendente: number; rejeitado: number };
  contagem: Record<Tabela | "mensagens_importadas", Contagem>;
  enviados: number; // arquivos enviados ao Storage
};

export type Opcoes = {
  /** Só valida e conta; não grava nada. */
  simular?: boolean;
  /** Base dos caminhos relativos de "arquivo" nos anexos (a raiz do projeto). */
  raiz: string;
  mensagens?: Mensagem[];
  log?: (msg: string) => void;
};

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
  ".heic": "image/heic", ".pdf": "application/pdf", ".opus": "audio/ogg", ".ogg": "audio/ogg", ".oga": "audio/ogg",
  ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".aac": "audio/aac", ".amr": "audio/amr",
  ".mp4": "video/mp4", ".txt": "text/plain", ".md": "text/markdown", ".csv": "text/csv",
};

// --- Leitura -------------------------------------------------------------------------------------

export async function lerLotes(pasta: string): Promise<LoteLido[]> {
  const nomes = (await readdir(pasta)).filter((n) => /^lote-.*\.json$/.test(n)).sort();
  return Promise.all(
    nomes.map(async (n) => {
      const arquivo = path.join(pasta, n);
      try {
        return { arquivo: n, conteudo: JSON.parse(await readFile(arquivo, "utf8")) as unknown };
      } catch (e) {
        return { arquivo: n, conteudo: { __erro: `JSON inválido: ${(e as Error).message}` } };
      }
    }),
  );
}

export function lerMensagens(jsonl: string): { mensagens: Mensagem[]; erros: string[] } {
  const mensagens: Mensagem[] = [];
  const erros: string[] = [];
  jsonl.split(/\r?\n/).forEach((linha, i) => {
    if (!linha.trim()) return;
    try {
      const r = mensagemSchema.safeParse(JSON.parse(linha));
      if (r.success) mensagens.push(r.data);
      else erros.push(`mensagens, linha ${i + 1}: ${z.prettifyError(r.error)}`);
    } catch {
      erros.push(`mensagens, linha ${i + 1}: JSON inválido`);
    }
  });
  return { mensagens, erros };
}

// --- Validação -------------------------------------------------------------------------------------

type Preparado = {
  item: Item;
  tabela: Tabela;
  dados: Record<string, unknown>;
  arquivo?: { caminho: string; sha256: string; tamanho: number };
};

function camposPermitidos(t: NomeImportavel): Set<string> {
  const refs = Object.keys(REFERENCIAS[t]);
  const nomes = DEFS[t].campos.map((c) => c.nome).filter((n) => !refs.includes(n));
  if (DEFS[t].temDataAproximada) nomes.push("data_aproximada");
  return new Set(nomes);
}

async function hashArquivo(caminho: string): Promise<string> {
  return createHash("sha256").update(await readFile(caminho)).digest("hex");
}

function mensagemDeErro(e: z.ZodError): string {
  return e.issues.map((i) => `${i.path.join(".") || "(raiz)"}: ${i.message}`).join("; ");
}

/** Ordena as prescrições para que a substituída venha antes da que a substitui. Devolve null se houver ciclo. */
function ordenarPrescricoes(itens: Preparado[]): Preparado[] | null {
  const porChave = new Map(itens.map((p) => [p.item.chave, p]));
  const saida: Preparado[] = [];
  const estado = new Map<string, "visitando" | "feito">();
  const visitar = (p: Preparado): boolean => {
    const e = estado.get(p.item.chave);
    if (e === "feito") return true;
    if (e === "visitando") return false;
    estado.set(p.item.chave, "visitando");
    const anterior = p.item.referencias?.substitui_id;
    if (anterior && porChave.has(anterior) && !visitar(porChave.get(anterior)!)) return false;
    estado.set(p.item.chave, "feito");
    saida.push(p);
    return true;
  };
  for (const p of itens) if (!visitar(p)) return null;
  return saida;
}

async function emLotes<T>(lista: T[], tamanho: number, fn: (parte: T[]) => Promise<void>) {
  for (let i = 0; i < lista.length; i += tamanho) await fn(lista.slice(i, i + tamanho));
}

/** Busca registros por origem_ref. */
async function existentesPorRef(svc: SupabaseClient, tabela: string, refs: string[], colunas = "*") {
  const mapa = new Map<string, Record<string, unknown>>();
  await emLotes([...new Set(refs)], 100, async (parte) => {
    const { data, error } = await svc.from(tabela).select(colunas).in("origem_ref", parte);
    if (error) throw new Error(`Falha ao ler ${tabela}: ${error.message}`);
    for (const r of (data ?? []) as unknown as Record<string, unknown>[]) mapa.set(r.origem_ref as string, r);
  });
  return mapa;
}

/** O Postgres não aceita o caractere nulo em text; a extração de alguns PDFs o produz. */
function semNulos(dados: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(dados).map(([k, v]) => [k, typeof v === "string" ? v.replaceAll("\u0000", "") : v]),
  );
}

function igual(a: unknown, b: unknown): boolean {
  if ((a ?? null) === null && (b ?? null) === null) return true;
  if (typeof a === "string" && typeof b === "string") {
    if (a === b) return true;
    if (/T\d{2}:\d{2}/.test(a) && /T\d{2}:\d{2}/.test(b)) return Date.parse(a) === Date.parse(b);
    return false;
  }
  return a === b;
}

function novoRelatorio(simular: boolean): Relatorio {
  const zero = (): Contagem => ({ criados: 0, atualizados: 0, inalterados: 0 });
  return {
    simulado: simular,
    erros: [],
    avisos: [],
    ignorados: { pendente: 0, rejeitado: 0 },
    contagem: {
      medicos: zero(), consultas: zero(), exames: zero(), prescricoes: zero(), condicoes: zero(),
      ocorrencias: zero(), anexos: zero(), mensagens_importadas: zero(),
    },
    enviados: 0,
  };
}

// --- Carga -------------------------------------------------------------------------------------------

export async function carregar(svc: SupabaseClient, lotes: LoteLido[], opcoes: Opcoes): Promise<Relatorio> {
  const simular = opcoes.simular ?? false;
  const log = opcoes.log ?? (() => {});
  const rel = novoRelatorio(simular);
  const erro = (m: string) => rel.erros.push(m);

  // 1. Estrutura dos lotes e unicidade das chaves.
  const todos = new Map<string, { item: Item; onde: string }>();
  for (const { arquivo, conteudo } of lotes) {
    const bruto = conteudo as { __erro?: string };
    if (bruto?.__erro) {
      erro(`${arquivo}: ${bruto.__erro}`);
      continue;
    }
    const r = loteSchema.safeParse(conteudo);
    if (!r.success) {
      erro(`${arquivo}: ${mensagemDeErro(r.error)}`);
      continue;
    }
    r.data.itens.forEach((item, i) => {
      const onde = `${arquivo} › ${item.chave} (item ${i + 1})`;
      if (todos.has(item.chave)) erro(`${onde}: chave repetida (também em ${todos.get(item.chave)!.onde})`);
      else todos.set(item.chave, { item, onde });
    });
  }

  // 2. Campos de cada item aprovado.
  const preparados: Preparado[] = [];
  for (const { item, onde } of todos.values()) {
    if (item.status !== "aprovado") {
      rel.ignorados[item.status]++;
      continue;
    }
    const tabela = item.entidade;
    if (item.chave.split(":")[0] !== PREFIXO[tabela]) {
      erro(`${onde}: a chave de ${tabela} deve começar com "${PREFIXO[tabela]}:"`);
      continue;
    }
    for (const nome of Object.keys(item.referencias ?? {})) {
      if (!(nome in REFERENCIAS[tabela])) erro(`${onde}: ${tabela} não aceita a referência "${nome}"`);
    }

    if (tabela === "anexos") {
      const r = anexoCamposSchema.safeParse(item.campos);
      if (!r.success) {
        erro(`${onde}: ${mensagemDeErro(r.error)}`);
        continue;
      }
      if (!item.arquivo || !item.referencias?.entidade) {
        erro(`${onde}: anexo precisa de "arquivo" e de referencias.entidade`);
        continue;
      }
      const caminho = path.resolve(opcoes.raiz, item.arquivo);
      let tamanho: number;
      try {
        const s = await stat(caminho);
        if (!s.isFile()) throw new Error();
        tamanho = s.size;
      } catch {
        erro(`${onde}: arquivo não encontrado: ${item.arquivo}`);
        continue;
      }
      if (tamanho > LIMITE_ANEXO) {
        erro(`${onde}: ${item.arquivo} tem ${(tamanho / 1048576).toFixed(1)} MB (máximo 25 MB)`);
        continue;
      }
      const dados = { ...r.data } as Record<string, unknown>;
      dados.nome_arquivo ??= path.basename(item.arquivo);
      dados.mime ??= MIME[path.extname(item.arquivo).toLowerCase()] ?? "application/octet-stream";
      preparados.push({ item, tabela, dados, arquivo: { caminho, tamanho, sha256: await hashArquivo(caminho) } });
      continue;
    }

    if (item.arquivo) erro(`${onde}: só anexos têm "arquivo"`);
    const permitidos = camposPermitidos(tabela);
    const desconhecidos = Object.keys(item.campos).filter((c) => !permitidos.has(c));
    if (desconhecidos.length) {
      erro(`${onde}: campos desconhecidos em ${tabela}: ${desconhecidos.join(", ")}`);
      continue;
    }
    // Campos ausentes valem null, como um campo vazio do formulário.
    const entrada = Object.fromEntries([...permitidos].map((n) => [n, item.campos[n] ?? null]));
    const r = SCHEMAS[tabela].safeParse(entrada);
    if (!r.success) {
      erro(`${onde}: ${mensagemDeErro(r.error)}`);
      continue;
    }
    // Os schemas do app incluem as colunas de referência (que vêm em "referencias", não em "campos").
    const dados = { ...r.data };
    for (const ref of Object.keys(REFERENCIAS[tabela])) delete dados[ref];
    preparados.push({ item, tabela, dados });
  }

  // 3. Referências: chave de item aprovado, chave já carregada antes ou uuid de um registro do app.
  const tabelaDoUuid = new Map<string, Tabela>();
  const idDaChave = new Map<string, string>();
  const aprovadas = new Set(preparados.map((p) => p.item.chave));
  const refsNoBanco = new Map<Tabela, Set<string>>();
  const uuids = new Map<string, Set<Tabela>>();
  for (const p of preparados) {
    for (const [nome, alvo] of Object.entries(p.item.referencias ?? {})) {
      if (!alvo || !(nome in REFERENCIAS[p.tabela])) continue;
      const permitidas = REFERENCIAS[p.tabela][nome];
      const onde = `${todos.get(p.item.chave)!.onde}: referencias.${nome}`;
      if (UUID.test(alvo)) {
        const s = uuids.get(alvo) ?? new Set<Tabela>();
        permitidas.forEach((t) => s.add(t));
        uuids.set(alvo, s);
        continue;
      }
      const t = TABELA_DO_PREFIXO[alvo.split(":")[0]];
      if (!t || !permitidas.includes(t)) {
        erro(`${onde} aponta para ${alvo}, mas deve apontar para ${permitidas.join(" ou ")}`);
      } else if (todos.has(alvo) && !aprovadas.has(alvo)) {
        const status = todos.get(alvo)!.item.status;
        erro(`${onde} aponta para ${alvo}, que ${status === "aprovado" ? "tem erros" : `está ${status}`}`);
      } else if (!todos.has(alvo)) {
        const s = refsNoBanco.get(t) ?? new Set<string>();
        s.add(alvo);
        refsNoBanco.set(t, s);
      }
    }
  }
  for (const [t, refs] of refsNoBanco) {
    const achados = await existentesPorRef(svc, t, [...refs], "id, origem_ref");
    for (const ref of refs) {
      const r = achados.get(ref);
      if (r) idDaChave.set(ref, r.id as string);
      else erro(`referência a ${ref}, que não está nos lotes nem no banco`);
    }
  }
  for (const [id, tabelas] of uuids) {
    for (const t of tabelas) {
      const { data, error } = await svc.from(t).select("id").eq("id", id).maybeSingle();
      if (error) throw new Error(`Falha ao ler ${t}: ${error.message}`);
      if (data) {
        tabelaDoUuid.set(id, t);
        break;
      }
    }
    if (!tabelaDoUuid.has(id)) erro(`referência ao uuid ${id}, que não existe em ${[...tabelas].join(" ou ")}`);
  }

  const prescricoes = ordenarPrescricoes(preparados.filter((p) => p.tabela === "prescricoes"));
  if (!prescricoes) erro("as prescrições têm um ciclo em substitui_id");

  // Mensagens: fontes do WhatsApp que não estão no arquivo de mensagens viram aviso.
  const refsMensagens = new Set(opcoes.mensagens?.map((m) => m.ref));
  if (opcoes.mensagens) {
    for (const p of preparados) {
      for (const f of p.item.fontes) {
        if (f.tipo === "whatsapp" && !refsMensagens.has(f.ref)) {
          rel.avisos.push(`${p.item.chave}: a mensagem ${f.ref} não está no arquivo de mensagens`);
        }
      }
    }
  }

  if (rel.erros.length) return rel; // nada é gravado se houver qualquer erro

  // 4. Gravação, na ordem das dependências.
  const porTabela = new Map<Tabela, Preparado[]>(ORDEM.map((t) => [t, []]));
  for (const p of preparados) porTabela.get(p.tabela)!.push(p);
  porTabela.set("prescricoes", prescricoes!);

  const alvo = (ref: string) => (UUID.test(ref) ? ref : idDaChave.get(ref)!);
  const vinculos = new Map<string, { entidade_tipo: NomeEntidade; entidade_id: string }>();

  for (const tabela of ORDEM) {
    const itens = porTabela.get(tabela)!;
    if (!itens.length) continue;
    const existentes = await existentesPorRef(svc, tabela, itens.map((p) => p.item.chave));
    log(`${tabela}: ${itens.length} itens aprovados`);

    for (const p of itens) {
      const linha: Record<string, unknown> = { ...semNulos(p.dados), origem: "importacao", origem_ref: p.item.chave };
      let entidadeDoVinculo: { entidade_tipo: NomeEntidade; entidade_id: string } | null = null;

      for (const [nome, ref] of Object.entries(p.item.referencias ?? {})) {
        if (!ref || nome === "entidade") continue;
        linha[nome] = alvo(ref);
      }
      const atual = existentes.get(p.item.chave);

      if (tabela === "anexos") {
        const ref = p.item.referencias!.entidade!;
        const tipo = (UUID.test(ref) ? tabelaDoUuid.get(ref) : TABELA_DO_PREFIXO[ref.split(":")[0]]) as NomeEntidade;
        const entidadeId = alvo(ref);
        linha.entidade_tipo = tipo;
        linha.entidade_id = entidadeId;
        const nome = linha.nome_arquivo as string;
        linha.storage_path = caminhoAnexo(tipo, entidadeId, `imp-${p.arquivo!.sha256.slice(0, 16)}`, nome);
        entidadeDoVinculo = { entidade_tipo: tipo, entidade_id: entidadeId };
        if (!simular && atual?.storage_path !== linha.storage_path) {
          const corpo = await readFile(p.arquivo!.caminho);
          const { error } = await svc.storage
            .from("anexos")
            .upload(linha.storage_path as string, corpo, { contentType: linha.mime as string, upsert: false });
          if (error && !/exist|duplicate/i.test(error.message)) {
            throw new Error(`Falha ao enviar ${p.item.arquivo}: ${error.message}`);
          }
          if (!error) rel.enviados++;
        }
      }

      let id: string;
      if (atual) {
        id = atual.id as string;
        const mudou = Object.keys(linha).some((k) => !igual(linha[k], atual[k]));
        if (mudou) {
          if (!simular) {
            const { error } = await svc.from(tabela).update(linha).eq("id", id);
            if (error) throw new Error(`Falha ao atualizar ${p.item.chave}: ${error.message}`);
          }
          rel.contagem[tabela].atualizados++;
        } else {
          rel.contagem[tabela].inalterados++;
        }
      } else if (simular) {
        id = `(novo:${p.item.chave})`;
        rel.contagem[tabela].criados++;
      } else {
        const { data, error } = await svc.from(tabela).insert(linha).select("id").single();
        if (error) throw new Error(`Falha ao gravar ${p.item.chave}: ${error.message}`);
        id = data.id as string;
        rel.contagem[tabela].criados++;
      }
      idDaChave.set(p.item.chave, id);

      // As mensagens citadas como fonte ficam ligadas ao registro (o anexo, à entidade dele).
      const vinculo = entidadeDoVinculo ?? { entidade_tipo: tabela as NomeEntidade, entidade_id: id };
      for (const f of p.item.fontes) {
        if (f.tipo === "whatsapp" && !vinculos.has(f.ref)) vinculos.set(f.ref, vinculo);
      }
    }
  }

  // 5. Mensagens do WhatsApp, para a busca.
  if (opcoes.mensagens?.length) {
    const msgs = opcoes.mensagens.filter((m) => m.texto || m.midia);
    const existentes = await existentesPorRef(svc, "mensagens_importadas", msgs.map((m) => m.ref));
    const novas: Record<string, unknown>[] = [];
    const c = rel.contagem.mensagens_importadas;
    for (const m of msgs) {
      const v = vinculos.get(m.ref);
      const linha: Record<string, unknown> = {
        data_hora: m.data_hora,
        autor: m.autor ?? null,
        texto: m.texto ? m.texto.replaceAll("\u0000", "") : null,
        midia_ref: m.midia ?? null,
        entidade_tipo: v?.entidade_tipo ?? null,
        entidade_id: v?.entidade_id ?? null,
        origem: "importacao",
        origem_ref: m.ref,
      };
      const atual = existentes.get(m.ref);
      if (!atual) {
        novas.push(linha);
        c.criados++;
      } else if (Object.keys(linha).some((k) => !igual(linha[k], atual[k]))) {
        if (!simular) {
          const { error } = await svc.from("mensagens_importadas").update(linha).eq("id", atual.id as string);
          if (error) throw new Error(`Falha ao atualizar a mensagem ${m.ref}: ${error.message}`);
        }
        c.atualizados++;
      } else {
        c.inalterados++;
      }
    }
    if (!simular) {
      await emLotes(novas, 500, async (parte) => {
        const { error } = await svc.from("mensagens_importadas").insert(parte);
        if (error) throw new Error(`Falha ao gravar mensagens: ${error.message}`);
      });
    }
    log(`mensagens_importadas: ${msgs.length} com texto ou mídia`);
  }

  return rel;
}
