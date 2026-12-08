import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { SupabaseIndisponivel, ehErroDeConexao } from "@/lib/supabase/erros";
import type { Tables } from "@/lib/supabase/database.types";

export type Membro = Pick<Tables<"membros">, "id" | "email" | "nome" | "papel" | "recebe_lembretes">;

/** Membro logado e ativo; redireciona para o login se não houver. Lança SupabaseIndisponivel se o banco não responder. */
export const obterMembro = cache(async (): Promise<Membro> => {
  const supabase = await criarClienteServidor();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && ehErroDeConexao(error)) throw new SupabaseIndisponivel();
  if (!user) redirect("/login");

  const { data: membro, error: e2 } = await supabase
    .from("membros")
    .select("id, email, nome, papel, recebe_lembretes, ativo")
    .eq("user_id", user.id)
    .maybeSingle();
  if (e2) {
    if (ehErroDeConexao(e2)) throw new SupabaseIndisponivel();
    throw e2;
  }
  // RLS só devolve a linha se o membro estiver ativo.
  if (!membro || !membro.ativo) redirect("/auth/sair?motivo=restrito");

  return { id: membro.id, email: membro.email, nome: membro.nome, papel: membro.papel, recebe_lembretes: membro.recebe_lembretes };
});

export async function exigirAdmin(): Promise<Membro> {
  const membro = await obterMembro();
  if (membro.papel !== "admin") redirect("/inicio");
  return membro;
}
