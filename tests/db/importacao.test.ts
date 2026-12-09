// Critério 10: a carga da importação, rodada duas vezes sobre o mesmo lote aprovado, não duplica registros.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { carregar, lerMensagens, type LoteLido } from "@/importacao/carga";
import { clienteServico, sufixo } from "../helpers";

const PASTA = path.resolve(__dirname, "../fixtures/importacao");
const TABELAS = ["medicos", "consultas", "exames", "prescricoes", "condicoes", "ocorrencias", "anexos"] as const;

/** Lote e mensagens do fixture com chaves únicas nesta execução (o banco de teste não é recriado a cada run). */
function fixture() {
  const s = sufixo();
  const unico = (texto: string) =>
    texto.replace(/"((?:medico|consulta|exame|prescricao|condicao|ocorrencia|anexo|whatsapp):[a-z0-9._-]+)"/g, `"$1-${s}"`);
  const lote = JSON.parse(unico(readFileSync(path.join(PASTA, "lote-exemplo.json"), "utf8")));
  const { mensagens, erros } = lerMensagens(unico(readFileSync(path.join(PASTA, "mensagens.jsonl"), "utf8")));
  expect(erros).toEqual([]);
  const k = (chave: string) => `${chave}-${s}`;
  return { lote, mensagens, k };
}

const lotes = (lote: unknown): LoteLido[] => [{ arquivo: "lote-exemplo.json", conteudo: lote }];

async function porRef(tabela: string, ref: string) {
  const { data, error } = await clienteServico().from(tabela).select("*").eq("origem_ref", ref);
  expect(error).toBeNull();
  return data ?? [];
}

describe("critério 10 — carga da importação", () => {
  it("simulação valida e conta, mas não grava nada", async () => {
    const { lote, mensagens, k } = fixture();
    const rel = await carregar(clienteServico(), lotes(lote), { simular: true, raiz: PASTA, mensagens });
    expect(rel.erros).toEqual([]);
    expect(rel.contagem.prescricoes.criados).toBe(2);
    expect(rel.contagem.mensagens_importadas.criados).toBe(3);
    expect(await porRef("medicos", k("medico:dra-exemplo"))).toHaveLength(0);
    expect(await porRef("mensagens_importadas", k("whatsapp:teste001"))).toHaveLength(0);
  });

  it("grava os aprovados uma vez só, mesmo rodando duas vezes", async () => {
    const svc = clienteServico();
    const { lote, mensagens, k } = fixture();

    const r1 = await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });
    expect(r1.erros).toEqual([]);
    expect(r1.ignorados).toEqual({ pendente: 1, rejeitado: 1 });
    expect(r1.enviados).toBe(1);
    const criados = Object.fromEntries(Object.entries(r1.contagem).map(([t, c]) => [t, c.criados]));
    expect(criados).toEqual({
      medicos: 1, consultas: 1, exames: 1, prescricoes: 2, condicoes: 1, ocorrencias: 1, anexos: 1,
      mensagens_importadas: 3,
    });

    const r2 = await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });
    expect(r2.erros).toEqual([]);
    expect(r2.enviados).toBe(0);
    for (const c of Object.values(r2.contagem)) {
      expect(c.criados).toBe(0);
      expect(c.atualizados).toBe(0);
    }
    expect(r2.contagem.mensagens_importadas.inalterados).toBe(3);

    // uma linha por chave, todas com origem = importacao
    for (const item of lote.itens.filter((i: { status: string }) => i.status === "aprovado")) {
      const linhas = await porRef(item.entidade, item.chave);
      expect(linhas, item.chave).toHaveLength(1);
      expect(linhas[0].origem).toBe("importacao");
    }
    expect(await porRef("ocorrencias", k("ocorrencia:2025-02-21-tontura"))).toHaveLength(0);
    expect(await porRef("medicos", k("medico:duplicado"))).toHaveLength(0);
    expect(await porRef("mensagens_importadas", k("whatsapp:teste004"))).toHaveLength(0);

    // vínculos
    const [medico] = await porRef("medicos", k("medico:dra-exemplo"));
    const [consulta] = await porRef("consultas", k("consulta:2025-03-10-cardiologia"));
    const [p50] = await porRef("prescricoes", k("prescricao:losartana-50"));
    const [p100] = await porRef("prescricoes", k("prescricao:losartana-100"));
    const [exame] = await porRef("exames", k("exame:2025-03-12-hemograma"));
    expect(consulta.medico_id).toBe(medico.id);
    expect(new Date(consulta.data_hora).toISOString()).toBe("2025-03-10T17:30:00.000Z");
    expect(p100.substitui_id).toBe(p50.id);
    expect(p100.consulta_id).toBe(consulta.id);
    expect(p50.data_aproximada).toBe(true);
    expect(exame.consulta_id).toBe(consulta.id);

    // anexo: um objeto só no Storage, ligado ao exame
    const [anexo] = await porRef("anexos", k("anexo:laudo-hemograma"));
    expect(anexo.entidade_tipo).toBe("exames");
    expect(anexo.entidade_id).toBe(exame.id);
    expect(anexo.mime).toBe("text/plain");
    const { data: objetos } = await svc.storage.from("anexos").list(`exames/${exame.id}`);
    expect(objetos).toHaveLength(1);
    const { data: arquivo } = await svc.storage.from("anexos").download(anexo.storage_path);
    expect(await arquivo!.text()).toBe(readFileSync(path.join(PASTA, "laudo-hemograma.txt"), "utf8"));

    // mensagens citadas como fonte ficam ligadas ao registro (a do anexo, ao exame)
    const [m1] = await porRef("mensagens_importadas", k("whatsapp:teste001"));
    const [m2] = await porRef("mensagens_importadas", k("whatsapp:teste002"));
    expect(m1).toMatchObject({ entidade_tipo: "consultas", entidade_id: consulta.id, autor: "Ana" });
    expect(m2).toMatchObject({ entidade_tipo: "exames", entidade_id: exame.id, midia_ref: "IMG-20250312-WA0001.jpg" });

    // a segunda execução não gerou histórico (nada foi regravado)
    const ids = [medico.id, consulta.id, p50.id, p100.id, exame.id, anexo.id];
    const { data: hist } = await svc.from("historico_alteracoes").select("id").in("registro_id", ids);
    expect(hist).toEqual([]);
  });

  it("uma mudança aprovada no lote atualiza só aquele registro, com histórico", async () => {
    const svc = clienteServico();
    const { lote, mensagens, k } = fixture();
    await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });

    const consulta = lote.itens.find((i: { chave: string }) => i.chave === k("consulta:2025-03-10-cardiologia"));
    consulta.campos.resumo = "Pressão alta nas medições de casa; edema leve.";
    const rel = await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });
    expect(rel.erros).toEqual([]);
    expect(rel.contagem.consultas).toEqual({ criados: 0, atualizados: 1, inalterados: 0 });
    for (const t of TABELAS.filter((t) => t !== "consultas")) expect(rel.contagem[t].atualizados).toBe(0);

    const [linha] = await porRef("consultas", consulta.chave);
    expect(linha.resumo).toContain("edema leve");
    const { data: hist } = await svc.from("historico_alteracoes").select("id").eq("registro_id", linha.id);
    expect(hist).toHaveLength(1);
  });

  it("com qualquer erro de validação, nada é gravado", async () => {
    const { lote, mensagens, k } = fixture();
    const itens = lote.itens as Array<Record<string, unknown> & { chave: string; campos: Record<string, unknown> }>;
    // exame aponta para uma ocorrência pendente
    itens.find((i) => i.chave === k("exame:2025-03-12-hemograma"))!.referencias = {
      consulta_id: k("ocorrencia:2025-02-21-tontura"),
    };
    // campo que não existe e data inválida
    itens.find((i) => i.chave === k("condicao:hipertensao"))!.campos.gravidade = "alta";
    itens.find((i) => i.chave === k("ocorrencia:2025-02-20-queda"))!.campos.data = "20/02/2025";
    // referência a uma chave inexistente e chave repetida
    itens.find((i) => i.chave === k("prescricao:losartana-50"))!.referencias = { medico_id: "medico:nao-existe" };
    itens.push({ ...itens.find((i) => i.chave === k("medico:dra-exemplo"))! });

    const rel = await carregar(clienteServico(), lotes(lote), { raiz: PASTA, mensagens });
    const erros = rel.erros.join("\n");
    expect(erros).toMatch(/deve apontar para consultas/);
    expect(erros).toMatch(/campos desconhecidos em condicoes: gravidade/);
    expect(erros).toMatch(/data: Data inválida/);
    expect(erros).toMatch(/medico:nao-existe, que não está nos lotes nem no banco/);
    expect(erros).toMatch(/chave repetida/);
    expect(await porRef("medicos", k("medico:dra-exemplo"))).toHaveLength(0);
    expect(await porRef("mensagens_importadas", k("whatsapp:teste001"))).toHaveLength(0);
  });

  it("remove o caractere nulo de textos extraídos (o Postgres não o aceita)", async () => {
    const svc = clienteServico();
    const { lote, mensagens, k } = fixture();
    const anexo = lote.itens.find((i: { chave: string }) => i.chave === k("anexo:laudo-hemograma"));
    anexo.campos.texto_extraido = "Relatório\u0000 médico";
    mensagens[0].texto = "texto\u0000 com nulo";
    const rel = await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });
    expect(rel.erros).toEqual([]);
    const [linha] = await porRef("anexos", k("anexo:laudo-hemograma"));
    expect(linha.texto_extraido).toBe("Relatório médico");
    const [m] = await porRef("mensagens_importadas", mensagens[0].ref);
    expect(m.texto).toBe("texto com nulo");
  });

  it("aceita referência a item de lote anterior já carregado e a uuid de registro do app", async () => {
    const svc = clienteServico();
    const { lote, mensagens, k } = fixture();
    await carregar(svc, lotes(lote), { raiz: PASTA, mensagens });
    const { data: doApp } = await svc.from("medicos").insert({ nome: `Dr. App ${sufixo()}` }).select().single();

    const s2 = sufixo();
    const novo = {
      lote: "lote-segundo",
      itens: [
        {
          chave: `exame:2025-04-01-urina-${s2}`, entidade: "exames",
          campos: { data: "2025-04-01", nome: "Urina tipo 1", categoria: "urina" },
          referencias: { consulta_id: k("consulta:2025-03-10-cardiologia"), medico_solicitante_id: doApp!.id },
          fontes: [{ tipo: "arquivo", ref: "acervo/fotos/urina.jpg" }], confianca: "alta", conflitos: [], status: "aprovado",
        },
        {
          chave: `anexo:urina-${s2}`, entidade: "anexos", arquivo: "laudo-hemograma.txt", campos: {},
          referencias: { entidade: doApp!.id },
          fontes: [{ tipo: "arquivo", ref: "laudo-hemograma.txt" }], confianca: "alta", conflitos: [], status: "aprovado",
        },
      ],
    };
    const rel = await carregar(svc, [{ arquivo: "lote-segundo.json", conteudo: novo }], { raiz: PASTA });
    expect(rel.erros).toEqual([]);
    const [exame] = await porRef("exames", `exame:2025-04-01-urina-${s2}`);
    const [consulta] = await porRef("consultas", k("consulta:2025-03-10-cardiologia"));
    expect(exame.consulta_id).toBe(consulta.id);
    expect(exame.medico_solicitante_id).toBe(doApp!.id);
    const [anexo] = await porRef("anexos", `anexo:urina-${s2}`);
    expect(anexo).toMatchObject({ entidade_tipo: "medicos", entidade_id: doApp!.id, nome_arquivo: "laudo-hemograma.txt" });
  });
});
