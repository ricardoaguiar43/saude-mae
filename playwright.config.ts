import { defineConfig, devices } from "@playwright/test";
import { carregarEnvTestes } from "./tests/env-testes";

// Banco de testes (porta 54421), nunca o local principal com os dados reais.
const ENV_TESTES = carregarEnvTestes();

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [
    {
      name: "celular",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/login`,
    // O app do E2E é compilado e servido com as variáveis do banco de testes
    // (variáveis do processo têm prioridade sobre o .env.local).
    env: ENV_TESTES,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
