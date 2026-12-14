// Critério 3: CRUD de cada entidade pelo app, no celular (390 px) e no desktop (projetos do Playwright).
import { expect, test, type Page } from "@playwright/test";
import { entrarComo } from "./helpers";

const UUID = "[0-9a-f-]{36}";

function rotulo(page: Page, texto: string) {
  // rótulos obrigatórios terminam com " *"
  return page.getByLabel(new RegExp(`^${texto}( \\*)?$`));
}

async function salvarForm(page: Page, entidade: string) {
  await page.getByRole("button", { name: "Salvar" }).click();
  // consulta nova abre com ?gravar=1 (bloco "Durante a consulta" no topo)
  await expect(page).toHaveURL(new RegExp(`/${entidade}/${UUID}(\\?gravar=1)?$`), { timeout: 15_000 });
}

async function editarEConferir(page: Page, entidade: string, campo: string, valor: string, rotuloHistorico = campo) {
  await expect(page).toHaveURL(new RegExp(`/${entidade}/${UUID}(\\?gravar=1)?$`));
  const detalhe = page.url().replace("?gravar=1", "");
  await page.getByRole("link", { name: "Editar" }).click();
  await expect(page).toHaveURL(/\/editar$/);
  const c = rotulo(page, campo);
  if (!(await c.isVisible())) await page.getByRole("button", { name: "Mostrar mais" }).click();
  if ((await c.evaluate((el) => el.tagName)) === "SELECT") await c.selectOption({ label: valor });
  else await c.fill(valor);
  await salvarForm(page, entidade);
  expect(page.url()).toBe(detalhe);
  await expect(page.getByRole("definition").filter({ hasText: valor }).first()).toBeVisible();
  const alteracao = page.getByTestId("alteracao").first();
  await expect(alteracao).toContainText("Beto (editor) editou");
  await expect(alteracao).toContainText(`${rotuloHistorico}:`);
  await expect(page.getByText("Criado por Beto (editor)")).toBeVisible();
}

async function excluirEConferir(page: Page, entidade: string, titulo: string) {
  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(page).toHaveURL(new RegExp(`/${entidade === "prescricoes" ? "remedios" : entidade}$`));
  await expect(page.getByText(titulo)).toHaveCount(0);
}

test.describe("CRUD", () => {
  test.beforeEach(async ({ page }) => {
    await entrarComo(page, "editor");
  });

  const s = () => `${test.info().project.name}-${Date.now().toString(36)}`;

  test("médicos", async ({ page }) => {
    const nome = `Dr. Teste ${s()}`;
    await page.goto("/medicos/novo");
    await rotulo(page, "Nome").fill(nome);
    await rotulo(page, "Especialidade").fill("Neurologia");
    await salvarForm(page, "medicos");
    await expect(page.getByRole("heading", { name: nome })).toBeVisible();

    await page.goto("/medicos");
    await expect(page.getByText(nome)).toBeVisible();
    await page.getByText(nome).click();
    await editarEConferir(page, "medicos", "Especialidade", "Neurologia infantil");
    await excluirEConferir(page, "medicos", nome);
  });

  test("consultas, com médico criado no formulário e prescrição ligada", async ({ page }) => {
    const motivo = `Dor de cabeça ${s()}`;
    const medico = `Dra. Nova ${s()}`;
    const remedio = `Paracetamol-${s()}`;
    await page.goto("/novo");
    await page.getByRole("link", { name: /^Consulta Realizada/ }).click();
    await expect(page).toHaveURL(/\/consultas\/novo$/);

    await rotulo(page, "Data e hora").fill("2026-11-20T10:30");
    const picker = page.getByPlaceholder("Buscar ou cadastrar pelo nome");
    await picker.fill(medico);
    await page.getByRole("button", { name: `Cadastrar “${medico}”` }).click();
    await expect(page.getByTestId("medico_id-selecionado")).toHaveText(medico);
    await rotulo(page, "Motivo").fill(motivo);
    await rotulo(page, "Resumo").fill("Exame neurológico normal.");

    await page.getByRole("button", { name: "Novo remédio" }).click();
    await page.getByLabel("Remédio", { exact: true }).fill(remedio);
    await page.getByLabel("Dose", { exact: true }).fill("750 mg");
    await page.getByLabel("Como tomar", { exact: true }).fill("Se dor");
    await salvarForm(page, "consultas");

    await expect(page.getByRole("heading", { name: motivo })).toBeVisible();
    await expect(page.getByText("20/11/2026 10:30")).toBeVisible();
    await expect(page.getByRole("link", { name: medico, exact: true })).toBeVisible();
    const secao = page.getByRole("region", { name: "Prescrições desta consulta" }).or(page.locator("section", { hasText: "Prescrições desta consulta" }));
    await expect(secao.getByText(`${remedio} 750 mg`)).toBeVisible();

    await editarEConferir(page, "consultas", "Resumo", "Exame neurológico normal. Pedir tomografia.");
    await excluirEConferir(page, "consultas", motivo);
  });

  test("exames", async ({ page }) => {
    const nome = `Ferritina ${s()}`;
    await page.goto("/exames/novo");
    await rotulo(page, "Data").fill("2026-10-02");
    await rotulo(page, "Exame").fill(nome);
    await rotulo(page, "Categoria").selectOption("sangue");
    await rotulo(page, "Resultado").fill("Ferritina 80 ng/mL");
    await salvarForm(page, "exames");
    await expect(page.getByRole("heading", { name: nome })).toBeVisible();
    await expect(page.getByText("02/10/2026")).toBeVisible();
    await editarEConferir(page, "exames", "Resultado", "Ferritina 85 ng/mL");
    await excluirEConferir(page, "exames", nome);
  });

  test("prescrições", async ({ page }) => {
    const remedio = `Omeprazol-${s()}`;
    await page.goto("/prescricoes/novo");
    await rotulo(page, "Remédio").fill(remedio);
    await rotulo(page, "Dose").fill("20 mg");
    await rotulo(page, "Como tomar").fill("Em jejum");
    await rotulo(page, "Início").fill("2026-09-01");
    await salvarForm(page, "prescricoes");
    await expect(page.getByRole("heading", { name: `${remedio} 20 mg` })).toBeVisible();
    await editarEConferir(page, "prescricoes", "Como tomar", "Em jejum, 30 min antes do café");
    await excluirEConferir(page, "prescricoes", remedio);
  });

  test("condições", async ({ page }) => {
    const nome = `Alergia a látex ${s()}`;
    await page.goto("/condicoes/novo");
    await rotulo(page, "Condição").fill(nome);
    await rotulo(page, "Tipo").selectOption("alergia");

    // "Desde" é obrigatório (pode ser aproximado)
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Informe desde quando (pode ser aproximado).")).toBeVisible();
    await rotulo(page, "Desde").fill("2020-03-01");
    await page.getByLabel("Data aproximada (só sei o mês ou o ano)").check();
    await salvarForm(page, "condicoes");
    await expect(page.getByRole("heading", { name: nome })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: /^Alergia$/ })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "~ março de 2020" })).toBeVisible();
    await editarEConferir(page, "condicoes", "Situação", "Resolvida");
    await excluirEConferir(page, "condicoes", nome);
  });

  test("ocorrências, com anexo de imagem por URL assinada", async ({ page }) => {
    const descricao = `Tontura ao levantar ${s()}`;
    await page.goto("/ocorrencias/novo");
    await rotulo(page, "Data").fill("2026-08-15");
    await rotulo(page, "Tipo").selectOption("sintoma");
    await rotulo(page, "O que aconteceu").fill(descricao);
    await salvarForm(page, "ocorrencias");
    await expect(page.getByText(descricao)).toBeVisible();

    // PNG 1x1
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    await page.getByLabel("Anexar foto, PDF ou áudio").setInputFiles({ name: "receita foto.png", mimeType: "image/png", buffer: png });
    const anexo = page.getByTestId("anexo");
    await expect(anexo).toContainText("receita foto.png", { timeout: 15_000 });
    const src = await anexo.getByRole("img").getAttribute("src");
    expect(src).toMatch(/\/storage\/v1\/object\/sign\/anexos\/ocorrencias\/.+token=/);

    await editarEConferir(page, "ocorrencias", "O que aconteceu", `${descricao} (melhorou)`);
    await excluirEConferir(page, "ocorrencias", descricao);
  });
});

test("validação mantém o que foi digitado e aponta o campo", async ({ page }) => {
  await entrarComo(page, "editor", "/exames/novo");
  await page.getByLabel(/^Resultado$/).fill("texto que não pode sumir");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe o nome do exame.")).toBeVisible();
  await expect(page.getByText("Informe a data do exame.")).toBeVisible();
  await expect(page.getByLabel(/^Resultado$/)).toHaveValue("texto que não pode sumir");
});

test("admin restaura registro excluído; editor não vê o botão", async ({ browser }) => {
  const ctxE = await browser.newContext();
  const editor = await ctxE.newPage();
  await entrarComo(editor, "editor", "/ocorrencias/novo");
  await editor.getByLabel(/^Data( \*)?$/).fill("2026-07-01");
  const desc = `Para restaurar ${Date.now()}`;
  await editor.getByLabel(/^O que aconteceu( \*)?$/).fill(desc);
  await editor.getByRole("button", { name: "Salvar" }).click();
  await expect(editor).toHaveURL(new RegExp(`/ocorrencias/${UUID}$`));
  const url = editor.url();
  await editor.getByRole("button", { name: "Excluir" }).click();
  await editor.getByRole("button", { name: "Confirmar exclusão" }).click();
  await expect(editor).toHaveURL(/\/ocorrencias$/);
  await editor.goto(url);
  await expect(editor.getByText(/Excluído em/)).toBeVisible();
  await expect(editor.getByRole("button", { name: "Restaurar" })).toHaveCount(0);

  const ctxA = await browser.newContext();
  const admin = await ctxA.newPage();
  await entrarComo(admin, "admin", new URL(url).pathname);
  await admin.getByRole("button", { name: "Restaurar" }).click();
  await expect(admin.getByText(/Excluído em/)).toHaveCount(0);
  await expect(admin.getByTestId("alteracao").first()).toContainText("Ana (admin) restaurou");
  await ctxE.close();
  await ctxA.close();
});
