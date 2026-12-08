"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { concluirLogin, destinoSeguro, loginPorSenhaHabilitado } from "@/lib/auth/acesso";

async function origemDoApp(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

export async function entrarComGoogle(formData: FormData) {
  const proximo = destinoSeguro(formData.get("proximo") as string | null);
  const supabase = await criarClienteServidor();
  const callback = new URL("/auth/callback", await origemDoApp());
  callback.searchParams.set("proximo", proximo);

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.toString() },
  });
  if (error || !data.url) redirect("/login?erro=falha");
  redirect(data.url);
}

export type EstadoLoginSenha = { erro?: string; destino?: string };

export async function entrarComSenha(_: EstadoLoginSenha, formData: FormData): Promise<EstadoLoginSenha> {
  if (!loginPorSenhaHabilitado()) return { erro: "Indisponível." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("senha") ?? ""),
  });
  if (error) return { erro: "E-mail ou senha inválidos." };

  const ok = await concluirLogin(supabase);
  // O cliente navega (ver EstadoForm em lib/entidades/acoes.ts).
  if (!ok) return { destino: "/login?erro=restrito" };
  return { destino: destinoSeguro(formData.get("proximo") as string | null) };
}
