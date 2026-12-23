import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { DadosItem } from "@/components/ItemRegistro";
import { dataLocal, formatarData, formatarDataHora, hojeLocal } from "@/lib/formato";
import type { NomeEntidade, Opcao } from "./campos";
import type { Citaveis } from "./links-registros";
import { OPCOES_CATEGORIA } from "./exames";
import { OPCOES_OCORRENCIA } from "./ocorrencias";
import { ordenarAbertas } from "./pendencias";
import { compararMedicos } from "./ordem-medicos";
import { enderecos } from "./enderecos";

export type Registro = Record<string, unknown> & { id: string; excluido_em: string | null };

export type LinhaLista = {
  id: string;
  titulo: string;
  subtitulo?: string;
  data?: string;
  selo?: string;
};

const ORDEM: Record<NomeEntidade, { coluna: string; asc?: boolean }> = {
  medicos: { coluna: "nome", asc: true },
  consultas: { coluna: "data_hora" },
  exames: { coluna: "data" },
  prescricoes: { coluna: "inicio" },
  condicoes: { coluna: "desde" },
  ocorrencias: { coluna: "data" },
  pendencias: { coluna: "prazo", asc: true },
};

export function rotuloDe(opcoes: Opcao[], valor: unknown): string {
  return opcoes.find((o) => o.valor === valor)?.rotulo ?? String(valor ?? "");
}

const STATUS: Record<string, string> = {
  agendada: "agendada", agendado: "agendado", cancelada: "cancelada", cancelado: "cancelado",
  ativa: "ativa", resolvida: "resolvida",
};

export async function mapaMedicos(ids: unknown[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((x): x is string => typeof x === "string"))];
  if (unicos.length === 0) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("medicos").select("id, nome").in("id", unicos);
  if (error) throw error;
  return new Map(data.map((m) => [m.id, m.nome]));
}

export function linhaDaLista(entidade: NomeEntidade, r: Registro, medicos: Map<string, string>): LinhaLista {
  const med = (k: string) => (r[k] ? medicos.get(r[k] as string) : undefined);
  switch (entidade) {
    case "medicos":
      return { id: r.id, titulo: r.nome as string, subtitulo: [r.especialidade, enderecos(r.local).join(" / ")].filter(Boolean).join(" · ") };
    case "consultas":
      return {
        id: r.id,
        titulo: (r.motivo as string) || "Consulta",
        subtitulo: med("medico_id"),
        data: formatarDataHora(r.data_hora as string, r.data_aproximada as boolean),
        selo: r.status !== "realizada" ? STATUS[r.status as string] : undefined,
      };
    case "exames":
      return {
        id: r.id,
        titulo: r.nome as string,
        subtitulo: [rotuloDe(OPCOES_CATEGORIA, r.categoria), r.resultado_resumo].filter(Boolean).join(" · "),
        data: formatarData(r.data as string, r.data_aproximada as boolean),
        selo: r.status !== "realizado" ? STATUS[r.status as string] : undefined,
      };
    case "prescricoes":
      return {
        id: r.id,
        titulo: [r.medicamento, r.dose].filter(Boolean).join(" "),
        subtitulo: [r.posologia, r.condicao && `se: ${r.condicao}`, med("medico_id")].filter(Boolean).join(" · "),
        data: r.inicio ? formatarData(r.inicio as string, r.data_aproximada as boolean) : undefined,
        selo: r.fim ? "encerrada" : "em uso",
      };
    case "condicoes":
      return {
        id: r.id,
        titulo: r.nome as string,
        subtitulo: r.tipo === "alergia" ? "Alergia" : "Diagnóstico",
        data: r.desde ? `desde ${formatarData(r.desde as string)}` : undefined,
        selo: STATUS[r.status as string],
      };
    case "ocorrencias":
      return {
        id: r.id,
        titulo: rotuloDe(OPCOES_OCORRENCIA, r.tipo),
        subtitulo: r.descricao as string,
        data: formatarData(r.data as string, r.data_aproximada as boolean),
      };
    case "pendencias":
      return {
        id: r.id,
        titulo: r.titulo as string,
        subtitulo: med("medico_id"),
        data: r.prazo ? formatarData(r.prazo as string) : undefined,
        selo: r.status === "resolvida" ? "resolvida" : undefined,
      };
  }
}

export async function listar(entidade: NomeEntidade): Promise<LinhaLista[]> {
  const linhas = await listarRegistros(entidade);
  // Médicos: favoritos, depois "Dr./Dra.", depois os demais.
  if (entidade === "medicos") {
    const m = (r: Registro) => ({ nome: String(r.nome), favorito: r.favorito === true });
    linhas.sort((a, b) => compararMedicos(m(a), m(b)));
  }
  const medicos = await mapaMedicos(linhas.flatMap((r) => [r.medico_id, r.medico_solicitante_id]));
  return linhas.map((r) => linhaDaLista(entidade, r, medicos));
}

/** Registros não excluídos, na ordem padrão da entidade. */
export async function listarRegistros(entidade: NomeEntidade): Promise<Registro[]> {
  const supabase = await criarClienteServidor();
  const ordem = ORDEM[entidade];
  const { data, error } = await supabase
    .from(entidade)
    .select("*")
    .is("excluido_em", null)
    .order(ordem.coluna, { ascending: !!ordem.asc, nullsFirst: false })
    .order("criado_em", { ascending: false })
    .limit(500);
  if (error) throw error;
  return data as unknown as Registro[];
}

/** Registro (inclusive excluído, para o admin poder restaurar). */
export async function obter(entidade: NomeEntidade, id: string): Promise<Registro | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from(entidade).select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as Registro | null;
}

export type OpcaoMedico = { id: string; nome: string; especialidade: string | null; local: string | null; favorito?: boolean };

export async function opcoesMedicos(): Promise<OpcaoMedico[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("medicos")
    .select("id, nome, especialidade, local, favorito")
    .is("excluido_em", null);
  if (error) throw error;
  return data.sort(compararMedicos);
}

export async function opcoesConsultas(): Promise<Opcao[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("consultas")
    .select("id, data_hora, motivo, medico_id")
    .is("excluido_em", null)
    .order("data_hora", { ascending: false });
  if (error) throw error;
  const medicos = await mapaMedicos(data.map((c) => c.medico_id));
  return data.map((c) => ({
    valor: c.id,
    rotulo: [formatarData(dataLocal(c.data_hora)), c.medico_id ? medicos.get(c.medico_id) : null, c.motivo]
      .filter(Boolean)
      .join(" — "),
  }));
}

export type PrescricaoEmUso = { id: string; medicamento: string; dose: string | null; posologia: string | null };

export async function prescricoesEmUso(): Promise<PrescricaoEmUso[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("prescricoes_em_uso")
    .select("id, medicamento, dose, posologia")
    .order("medicamento");
  if (error) throw error;
  return data.filter((p): p is PrescricaoEmUso => !!p.id && !!p.medicamento);
}

export type DadosMedico = { nome: string; especialidade: string | null; favorito: boolean };

/** Nome e especialidade dos médicos, por id. */
export async function dadosMedicos(ids: unknown[]): Promise<Map<string, DadosMedico>> {
  const unicos = [...new Set(ids.filter((x): x is string => typeof x === "string"))];
  if (unicos.length === 0) return new Map();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("medicos").select("id, nome, especialidade, favorito").in("id", unicos);
  if (error) throw error;
  return new Map(data.map((m) => [m.id, { nome: m.nome, especialidade: m.especialidade, favorito: m.favorito }]));
}

/** Registro -> item no formato da linha do tempo (listas de consultas, exames, condições e ocorrências). */
export function itemDaLista(
  entidade: "consultas" | "exames" | "condicoes" | "ocorrencias",
  r: Registro,
  medicos: Map<string, DadosMedico>,
): DadosItem {
  const href = `/${entidade}/${r.id}`;
  const aproximada = r.data_aproximada === true;
  switch (entidade) {
    case "consultas": {
      const medico = r.medico_id ? medicos.get(r.medico_id as string) : undefined;
      const motivo = (r.motivo as string | null) || null;
      const local = (r.local as string | null) || null;
      return {
        tipo: "consulta",
        rotulo: "Consulta",
        data: formatarData(dataLocal(r.data_hora as string), aproximada),
        titulo: medico?.nome ?? motivo ?? "Consulta",
        status: r.status as string,
        linhas: medico ? [medico.especialidade, local, motivo] : [local],
        href,
        destaque: r.favorito === true,
      };
    }
    case "exames":
      return {
        tipo: "exame",
        rotulo: ["Exame", r.categoria !== "outro" && rotuloDe(OPCOES_CATEGORIA, r.categoria)].filter(Boolean).join(" · "),
        data: formatarData(r.data as string, aproximada),
        titulo: r.nome as string,
        status: r.status as string,
        linhas: [r.resultado_resumo as string | null],
        href,
      };
    case "condicoes":
      return {
        tipo: "condicao",
        rotulo: r.tipo === "alergia" ? "Alergia" : "Condição",
        data: r.desde ? formatarData(r.desde as string, aproximada) : null,
        titulo: r.nome as string,
        status: r.status as string,
        linhas: [r.observacoes as string | null],
        href,
      };
    case "ocorrencias":
      return {
        tipo: "ocorrencia",
        rotulo: "Ocorrência",
        data: formatarData(r.data as string, aproximada),
        titulo: rotuloDe(OPCOES_OCORRENCIA, r.tipo),
        linhas: [r.descricao as string],
        href,
      };
  }
}

/** Lista de consultas (com médico e especialidade), da mais recente para a mais antiga. */
export async function listarConsultas(): Promise<Registro[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("consultas")
    .select("*")
    .is("excluido_em", null)
    .order("data_hora", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data as unknown as Registro[];
}

/** Todas as consultas, leves: rótulo (para o link do campo "Consulta") e dia (para ligar menções nos textos). */
export async function consultasParaDetalhe(): Promise<{ rotulos: Map<string, string>; citaveis: Citaveis }> {
  const supabase = await criarClienteServidor();
  const [consultas, medicos, ocorrencias, exames, prescricoes] = await Promise.all([
    supabase
      .from("consultas")
      .select("id, data_hora, motivo, local, medico_id")
      .is("excluido_em", null)
      .order("data_hora", { ascending: false }),
    supabase.from("medicos").select("id, nome, especialidade, excluido_em"),
    supabase.from("ocorrencias").select("id, data, fim, tipo, descricao").is("excluido_em", null),
    supabase.from("exames").select("id, data, nome, categoria, medico_solicitante_id").neq("status", "cancelado").is("excluido_em", null),
    supabase.from("prescricoes").select("inicio, medico_id").is("excluido_em", null),
  ]);
  for (const r of [consultas, medicos, ocorrencias, exames, prescricoes]) if (r.error) throw r.error;
  const porId = new Map((medicos.data ?? []).map((m) => [m.id, m]));
  const dias = (consultas.data ?? []).map((c) => {
    const medico = c.medico_id ? porId.get(c.medico_id) : undefined;
    return {
      id: c.id,
      data: dataLocal(c.data_hora),
      medicoId: c.medico_id,
      medico: medico?.nome,
      especialidade: medico?.especialidade,
      local: c.local,
      motivo: c.motivo,
    };
  });
  const atendimentos = new Map<string, string[]>();
  const anotar = (medico: string | null, dia: string | null) => {
    if (medico && dia) atendimentos.set(medico, [...(atendimentos.get(medico) ?? []), dia]);
  };
  for (const c of dias) anotar(c.medicoId, c.data);
  for (const e of exames.data ?? []) anotar(e.medico_solicitante_id, e.data);
  for (const p of prescricoes.data ?? []) anotar(p.medico_id, p.inicio);
  return {
    rotulos: new Map(dias.map((c) => [c.id, [formatarData(c.data), c.medico, c.motivo].filter(Boolean).join(" — ")])),
    citaveis: {
      consultas: dias,
      ocorrencias: ocorrencias.data ?? [],
      exames: exames.data ?? [],
      medicos: (medicos.data ?? [])
        .filter((m) => !m.excluido_em)
        .map((m) => ({ id: m.id, nome: m.nome, atendimentos: atendimentos.get(m.id) ?? [] })),
    },
  };
}

export type Pendencia = {
  id: string;
  titulo: string;
  status: "aberta" | "resolvida";
  prazo: string | null;
  resolvida_em: string | null;
  medico: string | null;
};

/**
 * Abertas: ver ordenarAbertas; entre as com prazo, o mais próximo primeiro, e as sem prazo, da mais nova à mais antiga.
 * Resolvidas: da última resolvida à primeira. Com médico e consulta, vale um ou outro.
 */
export async function listarPendencias(filtro: {
  status: "aberta" | "resolvida";
  medicoId?: string | null;
  consultaId?: string | null;
}): Promise<Pendencia[]> {
  const supabase = await criarClienteServidor();
  let consulta = supabase
    .from("pendencias")
    .select("id, titulo, status, prazo, resolvida_em, medico_id")
    .eq("status", filtro.status)
    .is("excluido_em", null);
  const de = [
    filtro.medicoId && `medico_id.eq.${filtro.medicoId}`,
    filtro.consultaId && `consulta_id.eq.${filtro.consultaId}`,
  ].filter(Boolean);
  if (de.length) consulta = consulta.or(de.join(","));
  consulta =
    filtro.status === "aberta"
      ? consulta.order("prazo", { ascending: true, nullsFirst: false }).order("criado_em", { ascending: false })
      : consulta.order("resolvida_em", { ascending: false }).order("atualizado_em", { ascending: false });
  const { data, error } = await consulta.limit(200);
  if (error) throw error;
  const medicos = await mapaMedicos(data.map((p) => p.medico_id));
  const lista = data.map(({ medico_id, ...p }) => ({ ...p, medico: medico_id ? (medicos.get(medico_id) ?? null) : null }));
  return filtro.status === "aberta" ? ordenarAbertas(lista, hojeLocal()) : lista;
}
