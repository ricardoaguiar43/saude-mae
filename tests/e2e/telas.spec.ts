import { expect, test } from "@playwright/test";
import { entrarComo, nav } from "./helpers";

function hojeMenos(dias: number) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });
  const d = new Date(`${fmt.format(new Date())}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - dias);
  return d.toISOString().slice(0, 10);
}
const br = (iso: string) => iso.split("-").reverse().join("/");

test("critério 4 — alterar a dose encerra a anterior e o Histórico mostra as duas", async ({ page }) => {
  const remedio = `Atenolol-${test.info().project.name}-${Date.now().toString(36)}`;
  await entrarComo(page, "editor", "/prescricoes/novo");
  await page.getByLabel(/^Remédio( \*)?$/).fill(remedio);
  await page.getByLabel(/^Dose$/).fill("25 mg");
  await page.getByLabel(/^Como tomar$/).fill("1x ao dia");
  await page.getByLabel(/^Início$/).fill(hojeMenos(60));
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/prescricoes\/[0-9a-f-]{36}$/, { timeout: 15_000 });

  await page.goto("/remedios");
  const cartao = page.getByTestId("em-uso").getByRole("listitem").filter({ hasText: remedio });
  await expect(cartao).toContainText("25 mg");
  await cartao.getByRole("link", { name: "Alterar dose" }).click();
  await expect(page).toHaveURL(/\/alterar-dose$/);

  const data = hojeMenos(5);
  await page.getByLabel(/^Nova dose( \*)?$/).fill("50 mg");
  await page.getByLabel(/^A partir de( \*)?$/).fill(data);
  await page.getByLabel(/^Consulta em que mudou$/).selectOption({ index: 1 });
  await page.getByLabel(/^Motivo$/).fill("Pressão alta persistente");
  await page.getByRole("button", { name: "Alterar dose" }).click();
  await expect(page).toHaveURL(/\/remedios\?aba=historico$/, { timeout: 15_000 });

  const grupo = page.getByRole("region", { name: remedio });
  const itens = grupo.getByTestId("prescricao-historico");
  await expect(itens).toHaveCount(2);
  await expect(itens.nth(0)).toContainText("50 mg");
  await expect(itens.nth(0)).toContainText("atual");
  await expect(itens.nth(0)).toContainText(`${br(data)} → em uso`);
  await expect(itens.nth(0)).toContainText("mudança de dose");
  await expect(itens.nth(1)).toContainText("25 mg");
  await expect(itens.nth(1)).toContainText(`${br(hojeMenos(60))} → ${br(data)}`);

  // Em uso só a nova; o detalhe mostra a cadeia
  await page.getByRole("navigation", { name: "Abas" }).getByRole("link", { name: "Em uso" }).click();
  const emUso = page.getByTestId("em-uso").getByRole("listitem").filter({ hasText: remedio });
  await expect(emUso).toHaveCount(1);
  await expect(emUso).toContainText("50 mg");
  await emUso.getByRole("link", { name: new RegExp(remedio) }).click();
  await expect(page.getByText(/^Substituiu/)).toContainText("25 mg");
});

test("remédio condicional: a caixa abre a condição e a lista põe os condicionais depois", async ({ page }) => {
  const remedio = `Bromo-${test.info().project.name}-${Date.now().toString(36)}`;
  await entrarComo(page, "editor", "/prescricoes/novo");
  await page.getByLabel(/^Remédio( \*)?$/).fill(remedio);
  await page.getByLabel(/^Como tomar$/).fill("1 comprimido de 8 em 8 horas");
  await expect(page.getByLabel(/^Condição para tomar/)).toHaveCount(0);
  await page.getByLabel(/^Condicional/).check();

  // Marcada e vazia: o servidor recusa
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Informe a condição.")).toBeVisible();

  await page.getByLabel(/^Condição para tomar/).fill("Em caso de enjoo");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/prescricoes\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  await expect(page.locator('[data-campo="condicao"]')).toContainText("Em caso de enjoo");

  await page.goto("/remedios");
  await expect(page.getByTestId("em-uso").getByText(remedio)).toHaveCount(0);
  const cond = page.getByRole("region", { name: "Só em certas situações" });
  await expect(cond.getByRole("listitem").filter({ hasText: remedio })).toContainText("Em caso de enjoo");
  // Seção dos condicionais vem depois da de uso contínuo (seed: Losartana, Sinvastatina)
  const continuo = await page.getByTestId("em-uso").boundingBox();
  const condicionais = await cond.boundingBox();
  expect(condicionais!.y).toBeGreaterThan(continuo!.y);

  // Desmarcar apaga a condição
  await cond.getByRole("link", { name: new RegExp(remedio) }).click();
  await page.getByRole("link", { name: /Editar/ }).click();
  await expect(page.getByLabel(/^Condicional/)).toBeChecked();
  await page.getByLabel(/^Condicional/).uncheck();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/prescricoes\/[0-9a-f-]{36}$/, { timeout: 15_000 });
  await expect(page.locator('[data-campo="condicao"]')).toHaveCount(0);
});

test("critério 6 — filtro 'sangue' mostra o mais recente no topo, com a data em destaque", async ({ page }) => {
  await entrarComo(page, "editor", "/exames");
  await page.getByRole("navigation", { name: "Filtrar por categoria" }).getByRole("link", { name: "Sangue" }).click();
  await expect(page).toHaveURL(/categoria=sangue/);

  const realizados = page.getByRole("region", { name: "Realizados" }).getByRole("listitem");
  // seed: glicemia (hoje-20) > perfil lipídico (hoje-100) > hemograma (hoje-200); nada de urina/imagem
  await expect(realizados.first()).toContainText("Glicemia de jejum");
  await expect(realizados.first().getByTestId("data")).toHaveText(br(hojeMenos(20)));
  await expect(realizados.first().getByTestId("data")).toHaveClass(/bg-primary/);
  await expect(page.getByText("Urina tipo 1")).toHaveCount(0);
  await expect(page.getByText("Ecocardiograma")).toHaveCount(0);
  const ordem = await realizados.getByTestId("data").allTextContents();
  const iso = ordem.map((d) => d.split("/").reverse().join("-"));
  expect([...iso].sort().reverse()).toEqual(iso);

  // o agendado (futuro) fica separado, acima
  await expect(page.getByRole("region", { name: "Agendados" })).toContainText("TSH e T4 livre");
});

test("detalhe do médico mostra consultas, exames pedidos e prescrições", async ({ page }) => {
  await entrarComo(page, "editor", "/medicos/00000000-0000-4000-8000-0000000000c1");
  await expect(page.getByRole("heading", { name: "Dra. Helena Prado" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Consultas" })).toContainText("Retorno da pressão");
  await expect(page.getByRole("region", { name: "Exames pedidos" })).toContainText("Perfil lipídico");
  await expect(page.getByRole("region", { name: "Exames pedidos" })).toContainText("Ecocardiograma");
  await expect(page.getByRole("region", { name: "Prescrições" })).toContainText("Losartana 100 mg");
  await expect(page.getByRole("region", { name: "Prescrições" })).toContainText("Losartana 50 mg");
});

test("consulta vem com o endereço principal do médico, troca pelo outro e mostra na lista", async ({ page }) => {
  const motivo = `Endereço-${test.info().project.name}-${Date.now().toString(36)}`;
  await entrarComo(page, "editor", "/consultas/novo");
  const local = page.getByLabel(/^Local$/);
  const medico = page.getByRole("combobox", { name: "Médico" });
  await medico.fill("Marcos");
  await page.getByRole("option", { name: /Marcos Lima/ }).click();
  await expect(local).toHaveValue("Consultório Vila Nova");

  // Trocar de médico troca o endereço que veio do anterior
  await page.getByRole("button", { name: "Trocar médico" }).click();
  await medico.fill("Helena");
  await page.getByRole("option", { name: /Helena Prado/ }).click();
  await expect(local).toHaveValue("Clínica Coração");
  await page.getByRole("button", { name: "Trocar médico" }).click();
  await medico.fill("Marcos");
  await page.getByRole("option", { name: /Marcos Lima/ }).click();

  await page.getByRole("button", { name: "Usar: Unidade Jardim Fictício" }).click();
  await expect(local).toHaveValue("Unidade Jardim Fictício");
  await page.getByLabel(/^Motivo$/).fill(motivo);
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page).toHaveURL(/\/consultas\/[0-9a-f-]{36}/, { timeout: 15_000 });
  await expect(page.locator('[data-campo="local"]')).toContainText("Unidade Jardim Fictício");

  await page.goto("/consultas");
  await expect(page.getByRole("listitem").filter({ hasText: motivo })).toContainText("Unidade Jardim Fictício");
});

test("consulta mostra os exames pedidos nela, e o exame leva de volta à consulta", async ({ page }) => {
  await entrarComo(page, "editor", "/consultas/00000000-0000-4000-8000-0000000000d1");
  const exames = page.getByRole("region", { name: "Exames desta consulta" });
  await expect(exames).toContainText("Perfil lipídico");
  await expect(exames).toContainText("Ecocardiograma");
  await exames.getByRole("link", { name: /Perfil lipídico/ }).click();
  await expect(page).toHaveURL(/\/exames\/00000000-0000-4000-8000-0000000000e2$/);
  await page.locator('[data-campo="consulta_id"]').getByRole("link").click();
  await expect(page).toHaveURL(/\/consultas\/00000000-0000-4000-8000-0000000000d1$/);
});

test("Mais com todas as seções; Exame e Remédio na barra", async ({ page }) => {
  await entrarComo(page, "editor", "/mais");
  const links = page.getByRole("main").getByRole("link");
  await expect(links.filter({ hasText: /^(Consultas|Exames|Remédios|Médicos|Ocorrências|Condições|Pendências)$/ })).toHaveCount(7);
  await links.filter({ hasText: /^Médicos$/ }).click();
  await expect(page).toHaveURL(/\/medicos$/);
  await expect(nav(page).getByRole("link", { name: "Mais" })).toHaveAttribute("aria-current", "page");
  await nav(page).getByRole("link", { name: "Exame" }).click();
  await expect(page).toHaveURL(/\/exames$/);
  await expect(nav(page).getByRole("link", { name: "Exame" })).toHaveAttribute("aria-current", "page");
  await nav(page).getByRole("link", { name: "Remédio" }).click();
  await expect(page).toHaveURL(/\/remedios$/);
  await expect(nav(page).getByRole("link", { name: "Mais" })).not.toHaveAttribute("aria-current", "page");
  await page.goto("/condicoes");
  await expect(page.getByTestId("item-linha").filter({ hasText: "Hipertensão arterial" })).toContainText("Condição");
  await page.goto("/ocorrencias");
  await expect(page.getByTestId("item-linha").first()).toContainText("Escorregou no banheiro");
});

test("Ajuda: abre pelo Mais e o índice abre a seção do assunto", async ({ page }) => {
  await entrarComo(page, "editor", "/mais");
  await page.getByRole("link", { name: "Ajuda" }).click();
  await expect(page).toHaveURL(/\/ajuda$/);
  await expect(page.getByRole("heading", { name: "Ajuda" })).toBeVisible();
  const texto = page.getByText("Os horários e os alertas de tomar o remédio");
  await expect(texto).toBeHidden();
  await page.getByRole("navigation", { name: "Assuntos" }).getByRole("link", { name: "Remédios" }).click();
  await expect(texto).toBeVisible();
});
