import { expect, test } from "@playwright/test";
import { entrarComo, salvar } from "./helpers";

// Os dois projetos (celular e desktop) rodam no mesmo banco: cada teste resolve ou exclui o que criou.
const CONSULTA_RETORNO = "/consultas/00000000-0000-4000-8000-0000000000d2"; // Dra. Helena
const CONSULTA_TIREOIDE = "/consultas/00000000-0000-4000-8000-0000000000d4"; // agendada, Dra. Sofia

test("Início: adicionar, resolver e reabrir uma pendência", async ({ page }) => {
  const titulo = `Buscar a receita ${Date.now()}`;
  await entrarComo(page, "editor", "/inicio");
  const secao = page.getByRole("region", { name: /Pendências/ });
  const itens = secao.getByTestId("pendencias").getByRole("listitem");

  // a vencida vem primeiro, com o aviso
  await expect(itens.first()).toContainText("Marcar o dentista");
  await expect(itens.first()).toContainText("venceu em");
  await expect(secao).not.toContainText("Enviar as fotos da pressão");

  await secao.getByRole("textbox", { name: "Nova pendência" }).fill(titulo);
  await secao.getByRole("button", { name: "Adicionar" }).click();
  await expect(secao).toContainText(titulo);
  await expect(secao.getByRole("textbox", { name: "Nova pendência" })).toHaveValue("");

  await secao.getByRole("button", { name: `Resolver: ${titulo}` }).click();
  await expect(secao).not.toContainText(titulo);

  await secao.getByRole("link", { name: "Ver todas" }).click();
  await expect(page).toHaveURL(/\/pendencias$/);
  const resolvidas = page.getByRole("region", { name: "Resolvidas" });
  await expect(resolvidas).toContainText(titulo);
  await resolvidas.getByRole("button", { name: `Reabrir: ${titulo}` }).click();
  await expect(page.getByRole("region", { name: "Abertas" })).toContainText(titulo);

  // limpeza
  await page.getByRole("button", { name: `Resolver: ${titulo}` }).click();
  await expect(resolvidas).toContainText(titulo);
});

test("a consulta mostra as pendências do médico e cria uma já ligada a ela", async ({ page }) => {
  const titulo = `Perguntar do sono ${Date.now()}`;
  await entrarComo(page, "editor", CONSULTA_TIREOIDE);
  const daSofia = page.getByRole("region", { name: "Pendências" });
  await expect(daSofia).toContainText("Levar o resultado do TSH");
  await expect(daSofia).not.toContainText("losartana");

  await page.goto(CONSULTA_RETORNO);
  const secao = page.getByRole("region", { name: "Pendências" });
  await expect(secao).toContainText("Perguntar sobre o horário da losartana");
  await secao.getByRole("link", { name: "Adicionar pendência" }).click();
  await page.getByLabel("O que há a resolver").fill(titulo);
  await salvar(page);
  await expect(page).toHaveURL(/\/pendencias\/[0-9a-f-]{36}$/);
  await expect(page.locator('[data-campo="medico_id"]')).toContainText("Dra. Helena Prado");
  await expect(page.locator('[data-campo="consulta_id"]')).toContainText("Retorno da pressão");

  await page.getByRole("button", { name: "Resolver", exact: true }).click();
  await expect(page.getByText("Pendência resolvida em")).toBeVisible();

  // limpeza
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(page).toHaveURL(/\/pendencias$/);
});
