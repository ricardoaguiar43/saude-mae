import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import { inicioDoDiaSP, somarDias } from "@/lib/formato";

export const TIPOS_LINHA = [
  { valor: "consulta", rotulo: "Consultas" },
  { valor: "exame", rotulo: "Exames" },
  { valor: "prescricao", rotulo: "Remédios" },
  { valor: "ocorrencia", rotulo: "Ocorrências" },
  { valor: "condicao", rotulo: "Condições" },
] as const;

export type ItemLinha = {
  tipo: string;
  id: string;
  data: string | null;
  dia_inteiro: boolean;
  data_aproximada: boolean;
  titulo: string;
  resumo: string | null;
  status: string | null;
  trecho?: string | null;
  via?: string | null;
};

export type Filtros = { tipos: string[]; de: string | null; ate: string | null; q: string | null };

const POR_PAGINA = 30;
const inicioDoDia = inicioDoDiaSP;
const diaSeguinte = (d: string) => inicioDoDiaSP(somarDias(d, 1));

/** Cursor = "<data ISO>|<id>" do último item da página anterior. */
export async function paginaLinhaDoTempo(f: Filtros, cursor: string | null) {
  const supabase = await criarClienteServidor();
  let q = supabase
    .from("linha_do_tempo")
    .select("tipo, id, data, dia_inteiro, data_aproximada, titulo, resumo, status")
    .order("data", { ascending: false })
    .order("id", { ascending: false })
    .limit(POR_PAGINA + 1);
  if (f.tipos.length) q = q.in("tipo", f.tipos);
  if (f.de) q = q.gte("data", inicioDoDia(f.de));
  if (f.ate) q = q.lt("data", diaSeguinte(f.ate));
  if (cursor) {
    const [data, id] = cursor.split("|");
    if (data && /^[0-9a-f-]{36}$/i.test(id ?? "") && !Number.isNaN(Date.parse(data))) {
      const d = new Date(data).toISOString();
      q = q.or(`data.lt.${d},and(data.eq.${d},id.lt.${id})`);
    }
  }
  const { data, error } = await q;
  if (error) throw error;
  const itens = (data as ItemLinha[]).slice(0, POR_PAGINA);
  const ultimo = itens.at(-1);
  const proximo = data.length > POR_PAGINA && ultimo ? `${ultimo.data}|${ultimo.id}` : null;
  return { itens, proximo };
}

export async function buscarTexto(f: Filtros): Promise<ItemLinha[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("buscar", {
    termo: f.q ?? "",
    tipos: f.tipos.length ? f.tipos : (undefined as unknown as string[]),
    de: f.de ?? (undefined as unknown as string),
    ate: f.ate ?? (undefined as unknown as string),
  });
  if (error) throw error;
  return data.map((r) => ({
    tipo: r.tipo, id: r.id, data: r.data, dia_inteiro: r.tipo !== "consulta" && r.tipo !== "mensagem",
    data_aproximada: false, titulo: r.titulo, resumo: r.resumo, status: null, trecho: r.trecho, via: r.via,
  }));
}
