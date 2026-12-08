import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import { formatarData, formatarDataHora } from "@/lib/formato";
import type { NomeEntidade, Opcao } from "./campos";
import { OPCOES_CATEGORIA } from "./exames";
import { OPCOES_OCORRENCIA } from "./ocorrencias";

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
      return { id: r.id, titulo: r.nome as string, subtitulo: [r.especialidade, r.local].filter(Boolean).join(" · ") };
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
        subtitulo: [r.posologia, med("medico_id")].filter(Boolean).join(" · "),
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
  }
}

export async function listar(entidade: NomeEntidade): Promise<LinhaLista[]> {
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
  const linhas = data as unknown as Registro[];
  const medicos = await mapaMedicos(linhas.flatMap((r) => [r.medico_id, r.medico_solicitante_id]));
  return linhas.map((r) => linhaDaLista(entidade, r, medicos));
}

/** Registro (inclusive excluído, para o admin poder restaurar). */
export async function obter(entidade: NomeEntidade, id: string): Promise<Registro | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from(entidade).select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data as unknown as Registro | null;
}

export type OpcaoMedico = { id: string; nome: string; especialidade: string | null };

export async function opcoesMedicos(): Promise<OpcaoMedico[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("medicos")
    .select("id, nome, especialidade")
    .is("excluido_em", null)
    .order("nome");
  if (error) throw error;
  return data;
}

export async function opcoesConsultas(): Promise<Opcao[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("consultas")
    .select("id, data_hora, motivo, medico_id")
    .is("excluido_em", null)
    .order("data_hora", { ascending: false })
    .limit(100);
  if (error) throw error;
  const medicos = await mapaMedicos(data.map((c) => c.medico_id));
  return data.map((c) => ({
    valor: c.id,
    rotulo: [formatarData(c.data_hora.slice(0, 10)), c.medico_id ? medicos.get(c.medico_id) : null, c.motivo]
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
