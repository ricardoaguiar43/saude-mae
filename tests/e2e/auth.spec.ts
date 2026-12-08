// Critério 1 (parte automatizável): convidado entra; não convidado e desativado são barrados.
import { expect, test } from "@playwright/test";
import { entrar, entrarComo, nav, salvar } from "./helpers";

const RESTRITO = "Acesso restrito. Peça um convite ao administrador.";

test("sem sessão, qualquer tela leva ao login", async ({ page }) => {
  await page.goto("/linha-do-tempo");
  await expect(page).toHaveURL(/\/login\?proximo=%2Flinha-do-tempo/);
  await expect(page.getByRole("button", { name: "Entrar com Google" })).toBeVisible();
});

test("convidado entra e volta para a tela pedida", async ({ page }) => {
  await entrarComo(page, "editor", "/preferencias");
  await expect(page).toHaveURL(/\/preferencias$/);
  await expect(page.getByRole("heading", { name: "Preferências" })).toBeVisible();
  await expect(nav(page).getByRole("link", { name: "Início" })).toBeVisible();
});

test("não convidado é barrado com a mensagem e sem sessão", async ({ page }) => {
  await entrar(page, "intruso");
  await expect(page).toHaveURL(/\/login\?erro=restrito/);
  await expect(page.getByText(RESTRITO)).toBeVisible();
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/login/);
});

test("membro desativado é barrado", async ({ page }) => {
  await entrar(page, "inativo");
  await expect(page).toHaveURL(/\/login\?erro=restrito/);
  await expect(page.getByText(RESTRITO)).toBeVisible();
});

test("membro desativado com sessão aberta perde o acesso", async ({ browser }) => {
  const ctxAdmin = await browser.newContext();
  const admin = await ctxAdmin.newPage();
  const ctxEditor = await browser.newContext();
  const editor = await ctxEditor.newPage();

  await entrarComo(editor, "editor");
  await entrarComo(admin, "admin", "/familia");

  const cartao = admin.getByTestId("membro-editor@exemplo.test");
  await cartao.getByLabel("Ativo").uncheck();
  await cartao.getByRole("button", { name: "Salvar" }).click();
  await expect(cartao.getByText("desativado")).toBeVisible();

  await editor.goto("/inicio");
  await expect(editor).toHaveURL(/\/login\?erro=restrito/);

  await cartao.getByLabel("Ativo").check();
  await cartao.getByRole("button", { name: "Salvar" }).click();
  await expect(cartao.getByText("desativado")).toHaveCount(0);
  await ctxAdmin.close();
  await ctxEditor.close();
});

test("Família só para o admin; admin convida", async ({ page }) => {
  await entrarComo(page, "editor");
  await page.goto("/mais");
  await expect(page.getByRole("link", { name: "Família" })).toHaveCount(0);
  await page.goto("/familia");
  await expect(page).toHaveURL(/\/inicio$/);

  await page.goto("/mais");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await entrarComo(page, "admin", "/familia");
  const email = `novo-${Date.now()}-${test.info().project.name}@exemplo.test`;
  await page.getByLabel("E-mail Google").fill(email);
  await page.getByLabel("Nome").fill("Prima Teste");
  await page.getByRole("button", { name: "Convidar" }).click();
  await expect(page.getByRole("status")).toContainText(email);
  await expect(page.getByTestId(`membro-${email}`)).toContainText("ainda não entrou");
});

test("preferências: ligar e desligar lembrete", async ({ page }) => {
  await entrarComo(page, "editor", "/preferencias");
  const caixa = page.getByLabel("Receber lembretes por e-mail");
  await caixa.check();
  await salvar(page);
  await page.reload();
  await expect(caixa).toBeChecked();
  await caixa.uncheck();
  await salvar(page);
  await page.reload();
  await expect(caixa).not.toBeChecked();
});
