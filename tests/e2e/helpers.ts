import { expect, type Page } from "@playwright/test";

export const SENHA = "senha-teste-123";
export type Quem = "admin" | "editor" | "intruso" | "inativo";

export async function entrar(page: Page, quem: Quem, proximo?: string) {
  await page.goto(proximo ? `/login?proximo=${encodeURIComponent(proximo)}` : "/login");
  const form = page.getByRole("form", { name: "Login de teste" });
  await form.getByLabel("E-mail").fill(`${quem}@exemplo.test`);
  await form.getByLabel("Senha").fill(SENHA);
  await form.getByRole("button", { name: /Entrar com senha/ }).click();
}

export async function entrarComo(page: Page, quem: "admin" | "editor", proximo?: string) {
  await entrar(page, quem, proximo);
  // o primeiro login após o servidor subir pode passar de 5 s (carga a frio das rotas)
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });
}

/** Navegação principal visível no viewport atual (há uma para celular e outra para desktop). */
export function nav(page: Page) {
  return page.getByRole("navigation", { name: "Navegação principal" }).locator("visible=true");
}

/** Clica em "Salvar" e espera a Server Action responder. */
export async function salvar(page: Page, nome: string | RegExp = "Salvar") {
  const resposta = page.waitForResponse((r) => r.request().method() === "POST");
  await page.getByRole("button", { name: nome }).click();
  await resposta;
}
