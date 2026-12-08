import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const MENSAGEM_RESTRITO = "Acesso restrito. Peça um convite ao administrador.";

/**
 * Confere, logo após o login, se o e-mail está convidado e ativo em `membros`.
 * No primeiro acesso, grava o user_id. Se não puder entrar, encerra a sessão.
 */
export async function concluirLogin(supabase: SupabaseClient<Database>): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) {
    await supabase.auth.signOut();
    return false;
  }

  const admin = criarClienteAdmin();
  const { data: membro, error } = await admin
    .from("membros")
    .select("id, user_id, ativo")
    .eq("email", user.email.toLowerCase())
    .maybeSingle();
  if (error) throw error;

  const permitido = !!membro && membro.ativo && (membro.user_id === null || membro.user_id === user.id);
  if (!permitido) {
    await supabase.auth.signOut();
    return false;
  }

  if (membro.user_id === null) {
    const { error: e2 } = await admin.from("membros").update({ user_id: user.id }).eq("id", membro.id);
    if (e2) throw e2;
  }
  return true;
}

/** Login por senha: só no Supabase local, para os testes E2E com os usuários do seed. */
export function loginPorSenhaHabilitado(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const local = url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost");
  return process.env.HABILITAR_LOGIN_SENHA === "1" && local;
}

/** Caminho interno seguro para onde voltar após o login. */
export function destinoSeguro(proximo: string | null | undefined): string {
  if (proximo && proximo.startsWith("/") && !proximo.startsWith("//") && !proximo.startsWith("/auth/")) {
    return proximo;
  }
  return "/inicio";
}
