import { criarEnviadorSmtp } from "@/lib/email/smtp";
import { criarHandlerLembretes } from "@/lib/lembretes/handler";

export const dynamic = "force-dynamic";

export const GET = criarHandlerLembretes(criarEnviadorSmtp);
