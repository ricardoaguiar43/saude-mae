import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { entrarComo, nav } from "./helpers";

const svc = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });

test("critério 7 — palavra só na transcrição de um áudio leva ao registro", async ({ page }) => {
  const palavra = `ecocardiodoppler${test.info().project.name}${Date.now().toString(36)}`;
  const s = svc();
  const { data: c, error } = await s
    .from("consultas")
    .insert({ data_hora: "2026-05-12T15:00:00-03:00", motivo: "Consulta com áudio gravado" })
    .select("id")
    .single();
  expect(error).toBeNull();
  await s.from("anexos").insert({
    entidade_tipo: "consultas", entidade_id: c!.id, storage_path: `consultas/${c!.id}/audio-${palavra}.ogg`,
    nome_arquivo: "consulta.ogg", mime: "audio/ogg", texto_extraido: `Ela pediu um ${palavra} para o mês que vem.`,
  });

  await entrarComo(page, "editor", "/linha-do-tempo");
  await page.getByRole("searchbox", { name: "Buscar" }).fill(palavra);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("status")).toHaveText(`1 resultado para “${palavra}”.`);
  const item = page.getByTestId("item-linha");
  await expect(item).toContainText("Consulta com áudio gravado");
  await expect(item).toContainText("No anexo:");
  await item.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/consultas/${c!.id}$`));
  await page.getByText("Transcrição").click();
  await expect(page.getByText(palavra)).toBeVisible();
});

test("busca sem resultado diz que não encontrou", async ({ page }) => {
  await entrarComo(page, "editor", "/linha-do-tempo?q=palavrainexistentexyz");
  await expect(page.getByRole("status")).toHaveText("Nada encontrado para “palavrainexistentexyz”.");
});

test("filtros por tipo e período, e paginação por cursor", async ({ page }) => {
  const s = svc();
  const marca = `Pag-${test.info().project.name}-${Date.now().toString(36)}`;
  // um ano por projeto, para isolar os dados (2016 e 2018 tinham horário de verão em janeiro)
  const ano = test.info().project.name === "celular" ? 2018 : 2016;
  // 35 ocorrências num ano antigo, para paginar (30 por página)
  const linhas = Array.from({ length: 35 }, (_, i) => ({
    data: `${ano}-01-${String((i % 28) + 1).padStart(2, "0")}`, tipo: "outro", descricao: `${marca} ${i}`,
  }));
  expect((await s.from("ocorrencias").insert(linhas)).error).toBeNull();

  await entrarComo(page, "editor", `/linha-do-tempo?tipo=ocorrencia&de=${ano}-01-01&ate=${ano}-12-31`);
  const itens = page.getByTestId("item-linha");
  await expect(itens).toHaveCount(30);
  await expect(page.getByText("Filtros (ativos)")).toBeVisible();
  for (const t of await itens.allTextContents()) expect(t).toContain("Ocorrência");

  await page.getByRole("link", { name: "Ver mais antigos" }).click();
  await expect(page).toHaveURL(/cursor=/);
  await expect(page.getByTestId("item-linha")).toHaveCount(5);
  await expect(page.getByTestId("item-linha").last()).toContainText(`01/01/${ano}`);
  await expect(page.getByRole("link", { name: "Ver mais antigos" })).toHaveCount(0);

  // filtro de tipo: só exames
  await page.goto("/linha-do-tempo?tipo=exame");
  const tipos = await page.getByTestId("item-linha").allTextContents();
  expect(tipos.length).toBeGreaterThan(0);
  for (const t of tipos) expect(t).toMatch(/^Exame/);
});

test("Início mostra os próximos agendados e as consultas", async ({ page }) => {
  await entrarComo(page, "editor", "/inicio");
  const proximos = page.getByTestId("proximos");
  // seed: exame TSH (hoje+3) antes da consulta da tireoide (hoje+7)
  await expect(proximos.getByRole("listitem").first()).toContainText("TSH e T4 livre");
  await expect(proximos).toContainText("Avaliação da tireoide");
  await expect(proximos).toContainText("Dra. Sofia Reis");
  // consultas realizadas: médico em destaque, data sem hora
  const consultas = page.getByTestId("consultas");
  await expect(consultas.getByRole("listitem").first()).toBeVisible();
  await expect(consultas).toContainText("Retorno da pressão");
  await expect(consultas.getByTestId("data").first()).toHaveText(/^\d{2}\/\d{2}\/\d{4}$/);

  // barra: Início, Médico, Exame, Novo, Remédio, Buscar, Mais
  await expect(nav(page).getByRole("link")).toHaveText(["Início", "Médico", "Exame", "Novo", "Remédio", "Buscar", "Mais"]);
  await nav(page).getByRole("link", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/\/linha-do-tempo$/);
  await expect(page.getByRole("heading", { name: "Pesquisa" })).toBeVisible();
});

test("filtro das consultas do Início: texto, especialidade e médico", async ({ page }) => {
  await entrarComo(page, "editor", "/inicio");
  const consultas = page.getByTestId("consultas");
  await page.getByText("Filtro", { exact: true }).click();
  const form = page.getByRole("search", { name: "Filtrar consultas" });

  // texto: busca só nas consultas, sem acento
  await form.getByLabel("Buscar nas consultas").fill("pressao");
  // tela baixa, para que chegar em "Consultas" exija rolar a página
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 420 });
  await form.getByRole("button", { name: "Aplicar" }).click();
  await expect(page).toHaveURL(/q=pressao.*#consultas$/);
  // a página abre no título "Consultas", logo abaixo da barra fixa do topo (sem ficar coberto por ela)
  const titulo = page.getByRole("heading", { name: "Consultas" });
  await expect(titulo).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const barra = (await page.locator("header").first().boundingBox())!;
  expect((await titulo.boundingBox())!.y).toBeGreaterThanOrEqual(barra.y + barra.height);
  await expect(page.getByText("Filtro (ativo)")).toBeVisible();
  await expect(consultas).toContainText("Pressão alta");
  await expect(consultas).toContainText("Retorno da pressão");
  await expect(consultas).not.toContainText("Revisão geral");

  // médico: só as consultas dele
  await page.goto("/inicio");
  await page.getByText("Filtro", { exact: true }).click();
  await form.getByLabel("Médico").selectOption({ label: "Dra. Helena Prado — Cardiologia" });
  await form.getByRole("button", { name: "Aplicar" }).click();
  await expect(consultas.getByRole("listitem")).toHaveCount(2);
  await expect(consultas).not.toContainText("Revisão geral");

  await page.getByRole("link", { name: "Limpar" }).click();
  await expect(page).toHaveURL(/\/inicio$/);
});
