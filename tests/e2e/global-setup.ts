import { execFileSync } from "node:child_process";

export default function globalSetup() {
  if (process.env.E2E_SEM_RESET === "1") return;
  // Banco de TESTES limpo e previsível: migrações + seed fictício. Nunca toca no banco local principal.
  execFileSync(process.execPath, ["scripts/banco-testes.mjs", "resetar"], { stdio: "ignore", timeout: 240_000 });
}
