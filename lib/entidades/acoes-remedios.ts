"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterMembro } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { EstadoForm } from "./acoes";
import { dataObrigatoria, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

const alterarDoseSchema = z.object({
  nova_dose: textoObrigatorio("Informe a nova dose.", 100),
  posologia: textoOpcional(300),
  data: dataObrigatoria("Informe a data da mudança."),
  consulta_id: idOpcional(),
  medico_id: idOpcional(),
  motivo: textoOpcional(500),
});

export async function alterarDose(prescricaoId: string, _: EstadoForm, formData: FormData): Promise<EstadoForm> {
  await obterMembro();
  if (!z.uuid().safeParse(prescricaoId).success) return { erro: "Prescrição inválida." };
  const r = alterarDoseSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { erros };
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("alterar_dose", {
    prescricao_id: prescricaoId,
    nova_dose: r.data.nova_dose,
    posologia: r.data.posologia as string,
    data: r.data.data,
    consulta_id: r.data.consulta_id as string,
    medico_id: r.data.medico_id as string,
    motivo: r.data.motivo as string,
  });
  if (error) {
    // Mensagens da função no banco já estão em português (ex.: data anterior ao início).
    return { erro: error.code === "22023" || error.code === "P0002" ? error.message : "Não foi possível alterar a dose." };
  }
  revalidatePath("/", "layout");
  return { destino: "/remedios?aba=historico" };
}
