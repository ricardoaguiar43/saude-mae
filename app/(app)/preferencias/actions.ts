"use server";

import { revalidatePath } from "next/cache";
import { obterMembro } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export async function definirLembretes(formData: FormData) {
  const membro = await obterMembro();
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("membros")
    .update({ recebe_lembretes: formData.get("recebe_lembretes") === "on" })
    .eq("id", membro.id);
  if (error) throw error;
  revalidatePath("/preferencias");
}
