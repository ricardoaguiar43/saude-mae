"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoConvite = { erro?: string; ok?: string };

const conviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  nome: z.string().trim().max(100).optional(),
  papel: z.enum(["admin", "editor"]),
});

export async function convidar(_: EstadoConvite, formData: FormData): Promise<EstadoConvite> {
  await exigirAdmin();
  const dados = conviteSchema.safeParse({
    email: formData.get("email"),
    nome: formData.get("nome") || undefined,
    papel: formData.get("papel") ?? "editor",
  });
  if (!dados.success) return { erro: dados.error.issues[0].message };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("membros").insert({
    email: dados.data.email,
    nome: dados.data.nome ?? null,
    papel: dados.data.papel,
  });
  if (error) {
    return { erro: error.code === "23505" ? "Este e-mail já está na família." : "Não foi possível convidar." };
  }
  revalidatePath("/familia");
  return { ok: `${dados.data.email} convidado. Peça para entrar com esse Google.` };
}

const atualizacaoSchema = z.object({
  id: z.string().uuid(),
  papel: z.enum(["admin", "editor"]),
  ativo: z.boolean(),
  recebe_lembretes: z.boolean(),
});

export async function atualizarMembro(formData: FormData) {
  const admin = await exigirAdmin();
  const dados = atualizacaoSchema.parse({
    id: formData.get("id"),
    papel: formData.get("papel"),
    ativo: formData.get("ativo") === "on",
    recebe_lembretes: formData.get("recebe_lembretes") === "on",
  });

  // O admin não pode tirar o próprio acesso (evita ficar sem nenhum admin).
  const mudancas =
    dados.id === admin.id
      ? { recebe_lembretes: dados.recebe_lembretes }
      : { papel: dados.papel, ativo: dados.ativo, recebe_lembretes: dados.recebe_lembretes };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("membros").update(mudancas).eq("id", dados.id);
  if (error) throw error;
  revalidatePath("/familia");
}
