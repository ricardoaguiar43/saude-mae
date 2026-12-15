import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";
import { mapaMedicos } from "./dados";

export type ItemHistorico = {
  id: string;
  medicamento: string;
  dose: string | null;
  posologia: string | null;
  /** Condição para tomar (SOS etc.); null = uso contínuo. */
  condicao: string | null;
  inicio: string | null;
  fim: string | null;
  data_aproximada: boolean;
  medico: string | null;
  medico_id: string | null;
  consulta_id: string | null;
  consulta_data: string | null;
  motivo: string | null;
  substitui_id: string | null;
};

export type GrupoMedicamento = { medicamento: string; emUso: boolean; itens: ItemHistorico[] };

const chave = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

/** Todas as prescrições, agrupadas por medicamento, da mais recente para a mais antiga. */
export async function historicoRemedios(): Promise<GrupoMedicamento[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("prescricoes")
    .select("id, medicamento, dose, posologia, condicao, inicio, fim, data_aproximada, medico_id, consulta_id, motivo, substitui_id, criado_em, consulta:consultas(data_hora)")
    .is("excluido_em", null)
    .order("inicio", { ascending: false, nullsFirst: false })
    .order("criado_em", { ascending: false });
  if (error) throw error;

  const medicos = await mapaMedicos(data.map((p) => p.medico_id));
  const grupos = new Map<string, GrupoMedicamento>();
  for (const p of data) {
    const k = chave(p.medicamento);
    if (!grupos.has(k)) grupos.set(k, { medicamento: p.medicamento, emUso: false, itens: [] });
    const g = grupos.get(k)!;
    if (!p.fim) g.emUso = true;
    const consulta = p.consulta as { data_hora: string } | null;
    g.itens.push({
      id: p.id, medicamento: p.medicamento, dose: p.dose, posologia: p.posologia, condicao: p.condicao, inicio: p.inicio, fim: p.fim,
      data_aproximada: p.data_aproximada, medico_id: p.medico_id, medico: p.medico_id ? (medicos.get(p.medico_id) ?? null) : null,
      consulta_id: p.consulta_id, consulta_data: consulta?.data_hora ?? null, motivo: p.motivo, substitui_id: p.substitui_id,
    });
  }
  // Em uso primeiro, depois alfabético.
  return [...grupos.values()].sort((a, b) => Number(b.emUso) - Number(a.emUso) || a.medicamento.localeCompare(b.medicamento));
}
