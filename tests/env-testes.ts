// Ambiente dos testes: SEMPRE o Supabase local de testes (scripts/banco-testes.mjs), nunca o principal,
// que guarda a cópia dos dados reais. Carregado pelo vitest.config.mts e pelo playwright.config.ts.
import { existsSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";

const ARQUIVO = path.resolve(process.cwd(), ".env.testes");

export function carregarEnvTestes(): Record<string, string> {
  if (!existsSync(ARQUIVO)) {
    throw new Error("Falta o .env.testes. Suba o banco de testes: npm run testes:banco");
  }
  const vars = config({ path: ARQUIVO, override: true, quiet: true }).parsed ?? {};
  const url = vars.NEXT_PUBLIC_SUPABASE_URL ?? "";
  // Trava: o banco principal (porta 54321) e a nuvem nunca podem receber os testes (o E2E reseta o banco).
  if (!/^http:\/\/(127\.0\.0\.1|localhost):54421\/?$/.test(url)) {
    throw new Error(`Os testes só rodam no banco de testes (porta 54421); .env.testes aponta para ${url || "nada"}.`);
  }
  return vars;
}
