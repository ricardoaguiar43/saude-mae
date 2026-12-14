import { expect, test, type Page } from "@playwright/test";
import { entrarComo, salvar } from "./helpers";

// Microfone falso do Chromium (um bipe contínuo) e permissão já concedida.
test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  permissions: ["microphone"],
});

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Cria uma consulta pelo atalho "Consulta agora" e devolve o caminho dela. */
async function consultaAgora(page: Page, motivo: string): Promise<string> {
  await entrarComo(page, "editor", "/novo");
  await page.getByRole("link", { name: /Consulta agora/ }).click();
  await expect(page.getByRole("heading", { name: "Consulta agora" })).toBeVisible();
  await expect(page.getByLabel("Data e hora")).not.toHaveValue("");
  await page.getByLabel("Motivo").fill(motivo);
  await salvar(page);
  await expect(page).toHaveURL(/\/consultas\/[0-9a-f-]{36}\?gravar=1$/);
  return new URL(page.url()).pathname;
}

async function esperarCronometro(page: Page, segundos: number) {
  await expect
    .poll(async () => {
      const [m, s] = ((await page.getByTestId("cronometro").textContent()) ?? "00:00").split(":").map(Number);
      return m * 60 + s;
    }, { timeout: 30_000 })
    .toBeGreaterThanOrEqual(segundos);
}

test("tela preta cobre tudo e dois toques voltam aos controles", async ({ page }, info) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => void d.accept());
  await consultaAgora(page, `Gravação E2E tela ${info.project.name}`);

  const bloco = page.getByTestId("durante-consulta");
  await bloco.getByRole("button", { name: "Gravar a consulta" }).click();
  await esperarCronometro(page, 2);

  await bloco.getByRole("button", { name: "Tela preta" }).click();
  const preta = page.getByTestId("tela-discreta");
  await expect(preta).toBeVisible();
  await preta.dblclick();
  await expect(preta).toBeHidden();
  await expect(bloco.getByTestId("cronometro")).toBeVisible();
});

test("gravação segue ao navegar pelo app e vai para os anexos ao encerrar", async ({ page }, info) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => void d.accept());
  const caminho = await consultaAgora(page, `Gravação E2E nav ${info.project.name}`);
  const bloco = page.getByTestId("durante-consulta");

  await bloco.getByRole("button", { name: "Gravar a consulta" }).click();
  await esperarCronometro(page, 2);

  // Navegação interna (Link do app): o gravador fica no layout e continua.
  await page.getByRole("link", { name: "Saúde da mãe" }).click();
  await expect(page).toHaveURL(/\/inicio/);
  const barra = page.getByTestId("barra-gravando");
  await expect(barra).toContainText("Gravando");
  await barra.click();
  await expect(page).toHaveURL(new RegExp(`${caminho}$`));
  await esperarCronometro(page, 12); // passa de um pedaço de 10 s

  await bloco.getByRole("button", { name: "Encerrar e enviar" }).click();
  const anexo = page.getByTestId("anexo").filter({ hasText: /gravacao-.*-parte-1\.webm/ });
  await expect(anexo).toHaveCount(1, { timeout: 20_000 });
  await expect(anexo.locator("audio")).toHaveCount(1);

  // Fotografar: abre a câmera no celular; aqui, o arquivo é entregue direto.
  await page.getByTestId("fotografar").setInputFiles({ name: "receita.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByTestId("anexo").filter({ hasText: "receita.png" })).toHaveCount(1, { timeout: 15_000 });
});

test("gravação interrompida por recarregar a página fica pendente e pode ser enviada", async ({ page }, info) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => void d.accept());
  await consultaAgora(page, `Gravação E2E pendente ${info.project.name}`);
  const bloco = page.getByTestId("durante-consulta");

  await bloco.getByRole("button", { name: "Gravar a consulta" }).click();
  await esperarCronometro(page, 12); // ao menos um pedaço salvo no aparelho
  await page.reload();

  const pendente = page.getByTestId("gravacao-pendente");
  await expect(pendente).toBeVisible();
  await pendente.getByRole("button", { name: "Enviar agora" }).click();
  await expect(page.getByTestId("anexo").filter({ hasText: /gravacao-.*\.webm/ })).toHaveCount(1, { timeout: 20_000 });
  await expect(pendente).toBeHidden();
});

test.describe("no iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" });

  test("mostra Anexar áudio no lugar do gravador", async ({ page }) => {
    await consultaAgora(page, "Gravação E2E iPhone");
    const bloco = page.getByTestId("durante-consulta");
    await expect(bloco.getByText("Memos de Voz")).toBeVisible();
    await expect(bloco.getByLabel("Anexar áudio")).toHaveAttribute("accept", "audio/*");
    await expect(bloco.getByRole("button", { name: "Gravar a consulta" })).toHaveCount(0);
  });
});
