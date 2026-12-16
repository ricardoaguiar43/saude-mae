import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!URL || !ANON || !SERVICE) {
  throw new Error("Variáveis do Supabase ausentes: rode os testes com o .env.local gerado na fase 0.");
}

export const SENHA_TESTE = "senha-teste-123";

export const USUARIOS = {
  admin: "admin@exemplo.test",
  editor: "editor@exemplo.test",
  intruso: "intruso@exemplo.test",
  inativo: "inativo@exemplo.test",
} as const;

export const MEMBRO_ID = {
  admin: "00000000-0000-4000-8000-0000000000b1",
  editor: "00000000-0000-4000-8000-0000000000b2",
} as const;

const opcoes = { auth: { persistSession: false, autoRefreshToken: false } };

export function clienteAnon(): SupabaseClient {
  return createClient(URL, ANON, opcoes);
}

export function clienteServico(): SupabaseClient {
  return createClient(URL, SERVICE, opcoes);
}

export async function clienteLogado(quem: keyof typeof USUARIOS): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, opcoes);
  const { error } = await c.auth.signInWithPassword({ email: USUARIOS[quem], password: SENHA_TESTE });
  if (error) throw new Error(`Falha no login de teste (${quem}): ${error.message}`);
  return c;
}

export const TABELAS = [
  "membros",
  "medicos",
  "consultas",
  "exames",
  "prescricoes",
  "condicoes",
  "ocorrencias",
  "pendencias",
  "anexos",
  "mensagens_importadas",
  "historico_alteracoes",
  "lembretes_enviados",
] as const;

export const VIEWS = ["linha_do_tempo", "prescricoes_em_uso"] as const;

export function sufixo(): string {
  return Math.random().toString(36).slice(2, 10);
}
