import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./helpers";

// Os dois projetos (celular e desktop) rodam no mesmo banco: cada teste desfaz o favorito no fim.
const MARCOS = "/medicos/00000000-0000-4000-8000-0000000000c2";
const SOFIA = "/medicos/00000000-0000-4000-8000-0000000000c3";
const CONSULTA_PRESSAO = "/consultas/00000000-0000-4000-8000-0000000000d1";

/** Deixa o registro favorito (ou não), clicando na estrela só se precisar. */
async function definir(page: Page, url: string, favorito: boolean) {
  await page.goto(url);
  const estrela = page.getByRole("button", { name: /^(Favoritar|Desfavoritar)$/ });
  if ((await estrela.getAttribute("aria-pressed")) !== String(favorito)) await estrela.click();
  await expect(estrela).toHaveAttribute("aria-pressed", String(favorito));
}

test("Mais traz o link do aplicativo de medicação", async ({ page }) => {
  await entrarComo(page, "editor", "/mais");
  await expect(page.getByText("Aplicativo para controle da medicação:")).toBeVisible();
  const link = page.getByRole("link", { name: "https://alerta-mae.web.app/" });
  await expect(link).toHaveAttribute("href", "https://alerta-mae.web.app/");
  await expect(link).toHaveAttribute("target", "_blank");
});

test("consulta favorita: destaque na lista e filtro 'Mostrar apenas favoritos'", async ({ page }) => {
  await entrarComo(page, "editor", CONSULTA_PRESSAO);
  try {
    await definir(page, CONSULTA_PRESSAO, true);

    await page.goto("/consultas");
    const consultas = page.getByTestId("consultas");
    const favorita = consultas.locator("[data-favorito]");
    await expect(favorita).toHaveCount(1);
    await expect(favorita).toContainText("Pressão alta");

    await page.getByText("Filtro", { exact: true }).click();
    const form = page.getByRole("search", { name: "Filtrar consultas" });
    await form.getByLabel("Mostrar apenas favoritos").check();
    await form.getByRole("button", { name: "Aplicar" }).click();
    await expect(page).toHaveURL(/favoritas=1/);
    await expect(page.getByText("Filtro (ativo)")).toBeVisible();
    await expect(consultas.getByRole("listitem")).toHaveCount(1);
    await expect(consultas).toContainText("Pressão alta");
  } finally {
    await definir(page, CONSULTA_PRESSAO, false);
  }
});

test("médico favorito vem primeiro na lista e no filtro das consultas", async ({ page }) => {
  await entrarComo(page, "editor", "/medicos");
  // outros testes cadastram médicos: confere só a ordem relativa dos três do seed
  const SEED = new Set(["Dra. Helena Prado", "Dr. Marcos Lima", "Dra. Sofia Reis"]);
  const nomes = async () => (await page.getByTestId("lista").locator("li span.font-medium").allTextContents()).filter((n) => SEED.has(n));
  try {
    // sem favoritos: Dr./Dra. em ordem pelo nome da pessoa
    expect(await nomes()).toEqual(["Dra. Helena Prado", "Dr. Marcos Lima", "Dra. Sofia Reis"]);

    await definir(page, SOFIA, true);
    await definir(page, MARCOS, true);
    await page.goto("/medicos");
    expect(await nomes()).toEqual(["Dr. Marcos Lima", "Dra. Sofia Reis", "Dra. Helena Prado"]);

    // o filtro lista os médicos com consulta, realizada ou agendada
    await page.goto("/consultas");
    await page.getByText("Filtro", { exact: true }).click();
    const opcoes = await page.getByLabel("Médico").locator("option").allTextContents();
    expect(opcoes.map((o) => o.split(" — ")[0]).filter((n) => SEED.has(n))).toEqual(["Dr. Marcos Lima", "Dra. Sofia Reis", "Dra. Helena Prado"]);
  } finally {
    await definir(page, SOFIA, false);
    await definir(page, MARCOS, false);
  }
});
