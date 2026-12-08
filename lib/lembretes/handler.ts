import { timingSafeEqual } from "node:crypto";
import type { EnviadorEmail } from "@/lib/email";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { processarLembretes } from "./processar";

function autorizado(request: Request): boolean {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return false;
  const recebido = Buffer.from(request.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${segredo}`);
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

/** GET /api/cron/lembretes. A fábrica do enviador é injetada (SMTP no app, fake nos testes). */
export function criarHandlerLembretes(fabricaEnviador: () => EnviadorEmail) {
  return async function GET(request: Request): Promise<Response> {
    if (!autorizado(request)) {
      return Response.json({ erro: "não autorizado" }, { status: 401 });
    }
    const supabase = criarClienteAdmin();

    // Ping diário: mantém o projeto gratuito do Supabase ativo.
    const ping = await supabase.from("membros").select("id", { count: "exact", head: true });
    if (ping.error) return Response.json({ erro: "banco indisponível" }, { status: 503 });

    try {
      const resumo = await processarLembretes(supabase, fabricaEnviador());
      return Response.json({ ok: true, ...resumo });
    } catch (e) {
      console.error("lembretes:", e);
      return Response.json({ erro: "falha ao processar lembretes" }, { status: 500 });
    }
  };
}
