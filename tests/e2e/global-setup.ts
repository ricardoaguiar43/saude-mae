import { execSync } from "node:child_process";

export default function globalSetup() {
  if (process.env.E2E_SEM_RESET === "1") return;
  // Banco limpo e previsível: migrações + seed.
  execSync("npx supabase db reset", { stdio: "ignore", timeout: 240_000 });
}
