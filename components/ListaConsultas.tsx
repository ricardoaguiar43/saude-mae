import { ListaItens } from "@/components/ItemRegistro";
import { dadosMedicos, itemDaLista, type Registro } from "@/lib/entidades/dados";

/** Consultas no formato da linha do tempo: data sem hora, médico em destaque, especialidade e motivo. */
export async function ListaConsultas({ consultas, vazio, testId }: { consultas: Registro[]; vazio: string; testId?: string }) {
  const medicos = await dadosMedicos(consultas.map((c) => c.medico_id));
  return <ListaItens itens={consultas.map((c) => itemDaLista("consultas", c, medicos))} vazio={vazio} testId={testId} />;
}
