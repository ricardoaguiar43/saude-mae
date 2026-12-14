import { ListaItens } from "@/components/ItemRegistro";
import { dadosMedicos, itemDaLista, type DadosMedico, type Registro } from "@/lib/entidades/dados";

export type TrechoBusca = { trecho: string | null; via: string | null };

/** Consultas no formato da linha do tempo: data sem hora, médico em destaque, especialidade e motivo. */
export async function ListaConsultas({
  consultas,
  vazio,
  testId,
  medicos,
  trechos,
}: {
  consultas: Registro[];
  vazio: string;
  testId?: string;
  /** Médicos já carregados (evita buscar de novo). */
  medicos?: Map<string, DadosMedico>;
  /** Trecho encontrado pela busca, por id da consulta. */
  trechos?: Map<string, TrechoBusca>;
}) {
  const mapa = medicos ?? (await dadosMedicos(consultas.map((c) => c.medico_id)));
  const itens = consultas.map((c) => ({ ...itemDaLista("consultas", c, mapa), ...trechos?.get(c.id) }));
  return <ListaItens itens={itens} vazio={vazio} testId={testId} />;
}
