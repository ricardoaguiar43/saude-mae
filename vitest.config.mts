import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import { carregarEnvTestes } from "./tests/env-testes";

// Banco de testes (porta 54421), nunca o local principal com os dados reais.
carregarEnvTestes();

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // "server-only" lança erro fora do Next; nos testes vira um módulo vazio.
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts", "tests/unit/**/*.test.ts"],
    // os testes de banco compartilham o mesmo Supabase local
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
