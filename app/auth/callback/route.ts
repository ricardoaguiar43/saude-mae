import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";
import { concluirLogin, destinoSeguro } from "@/lib/auth/acesso";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const destino = destinoSeguro(searchParams.get("proximo"));

  if (!code) {
    return NextResponse.redirect(new URL("/login?erro=falha", origin));
  }

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/login?erro=falha", origin));
  }

  const ok = await concluirLogin(supabase);
  if (!ok) {
    return NextResponse.redirect(new URL("/login?erro=restrito", origin));
  }
  return NextResponse.redirect(new URL(destino, origin));
}
