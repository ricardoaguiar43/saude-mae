import { defineConfig } from "vitest/config";
import path from "node:path";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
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
