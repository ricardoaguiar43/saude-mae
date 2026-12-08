import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

async function sair(request: NextRequest) {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  const motivo = request.nextUrl.searchParams.get("motivo");
  const destino = new URL(motivo === "restrito" ? "/login?erro=restrito" : "/login", request.nextUrl.origin);
  return NextResponse.redirect(destino, { status: 303 });
}

export const GET = sair;
export const POST = sair;
