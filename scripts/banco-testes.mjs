#!/usr/bin/env node
// Supabase local SÓ para os testes, separado do banco local principal (que guarda a cópia dos dados reais).
//
//   node scripts/banco-testes.mjs subir     prepara a pasta, sobe o banco e gera o .env.testes
//   node scripts/banco-testes.mjs resetar   recria o banco de testes (migrações + seed fictício)
//   node scripts/banco-testes.mjs parar     desliga o banco de testes
//
// A pasta supabase-testes/ é gerada (fora do git) a partir de supabase/:
// config.jsonc com outro project_id e portas +100, as mesmas migrações e o seed fictício supabase/seed-testes.sql.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEM = path.join(RAIZ, "supabase");
const WORKDIR = path.join(RAIZ, "supabase-testes");
const DESTINO = path.join(WORKDIR, "supabase");
const ENV = path.join(RAIZ, ".env.testes");
export const PORTA_API_TESTES = 54421;

function preparar() {
  let cfg = readFileSync(path.join(ORIGEM, "config.jsonc"), "utf8");
  const trocas = [
    [/"project_id": "saude-mae"/, '"project_id": "saude-mae-testes"'],
    [/\b5432(\d)\b/g, "5442$1"], // todas as portas 54320–54329 -> 54420–54429
    [/"inspector_port": 8083/, '"inspector_port": 8183'],
    [/("studio": \{\s*"enabled": )true/, "$1false"],
    [/("edge_runtime": \{\s*"enabled": )true/, "$1false"],
    [/("analytics": \{\s*"enabled": )true(,\s*"port")/, "$1false$2"],
  ];
  for (const [de, para] of trocas) {
    if (!de.test(cfg)) throw new Error(`config.jsonc: não achei ${de} (a configuração principal mudou?)`);
    de.lastIndex = 0;
    cfg = cfg.replace(de, para);
  }
  rmSync(path.join(DESTINO, "migrations"), { recursive: true, force: true });
  mkdirSync(DESTINO, { recursive: true });
  writeFileSync(path.join(DESTINO, "config.jsonc"), cfg);
  cpSync(path.join(ORIGEM, "migrations"), path.join(DESTINO, "migrations"), { recursive: true });
  cpSync(path.join(ORIGEM, "seed-testes.sql"), path.join(DESTINO, "seed.sql"));
}

function supabase(...args) {
  // Argumentos fixos deste script; workdir relativo (cwd = raiz), porque o caminho absoluto tem espaços.
  return execSync(`npx supabase ${args.join(" ")} --workdir supabase-testes`, {
    cwd: RAIZ,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function gerarEnv() {
  const st = JSON.parse(supabase("status", "-o", "json"));
  if (!st.API_URL?.includes(String(PORTA_API_TESTES))) throw new Error(`API inesperada no banco de testes: ${st.API_URL}`);
  writeFileSync(
    ENV,
    [
      "# Gerado por scripts/banco-testes.mjs (Supabase local SÓ de testes). Não versionar.",
      `NEXT_PUBLIC_SUPABASE_URL=${st.API_URL}`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${st.ANON_KEY}`,
      `SUPABASE_SERVICE_ROLE_KEY=${st.SERVICE_ROLE_KEY}`,
      `SUPABASE_DB_URL=${st.DB_URL}`,
      "APP_URL=http://localhost:3100",
      "CRON_SECRET=segredo-dos-testes",
      "HABILITAR_LOGIN_SENHA=1",
      "",
    ].join("\n"),
  );
}

const comando = process.argv[2];
if (comando === "subir") {
  preparar();
  supabase("start");
  gerarEnv();
  console.log(`Banco de testes no ar (API ${PORTA_API_TESTES}); .env.testes gerado.`);
} else if (comando === "resetar") {
  preparar();
  supabase("db", "reset");
  if (!existsSync(ENV)) gerarEnv();
  console.log("Banco de testes recriado (migrações + seed fictício).");
} else if (comando === "parar") {
  supabase("stop");
  console.log("Banco de testes desligado.");
} else {
  console.error("Uso: node scripts/banco-testes.mjs subir|resetar|parar");
  process.exit(1);
}
