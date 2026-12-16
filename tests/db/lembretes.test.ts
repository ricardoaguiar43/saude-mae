// Critério 8: o cron, chamado com CRON_SECRET, envia um e-mail por membro optante para eventos de amanhã
// e não reenvia numa segunda execução (enviador de e-mail falso).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EnviadorFake } from "@/lib/email/fake";
import { criarHandlerLembretes } from "@/lib/lembretes/handler";
import { processarLembretes } from "@/lib/lembretes/processar";
import { dataLocal, isoDeHorarioSP, somarDias } from "@/lib/formato";
import { clienteServico, sufixo } from "../helpers";

const svc = clienteServico();
const chamar = (fake: EnviadorFake, token = process.env.CRON_SECRET) =>
  criarHandlerLembretes(() => fake)(
    new Request("http://localhost/api/cron/lembretes", { headers: token ? { authorization: `Bearer ${token}` } : {} }),
  );

async function optantes(): Promise<string[]> {
  const { data } = await svc.from("membros").select("email").eq("ativo", true).eq("recebe_lembretes", true);
  return data!.map((m) => m.email).sort();
}

describe("critério 8 — lembretes", () => {
  const marca = `LEMB-${sufixo()}`;
  const amanha = somarDias(dataLocal(new Date()), 1);

  beforeAll(async () => {
    // editor passa a optar; o membro desativado (que também optou) não pode receber
    await svc.from("membros").update({ recebe_lembretes: true }).eq("email", "editor@exemplo.test");
    await svc.from("consultas").insert([
      { data_hora: isoDeHorarioSP(`${amanha}T15:00`), status: "agendada", motivo: `${marca} consulta` },
      { data_hora: isoDeHorarioSP(`${amanha}T16:00`), status: "realizada", motivo: `${marca} não agendada` },
      { data_hora: isoDeHorarioSP(`${somarDias(amanha, 1)}T09:00`), status: "agendada", motivo: `${marca} depois de amanhã` },
    ]);
    await svc.from("exames").insert({ data: amanha, nome: `${marca} exame`, status: "agendado" });
  });

  afterAll(async () => {
    await svc.from("membros").update({ recebe_lembretes: false }).eq("email", "editor@exemplo.test");
  });

  it("recusa chamada sem o CRON_SECRET", async () => {
    const fake = new EnviadorFake();
    expect((await chamar(fake, "")).status).toBe(401);
    expect((await chamar(fake, "segredo-errado")).status).toBe(401);
    expect(fake.enviados).toHaveLength(0);
  });

  it("envia um por membro optante na primeira execução e nenhum na segunda", async () => {
    const membros = await optantes();
    expect(membros).toContain("admin@exemplo.test");
    expect(membros).toContain("editor@exemplo.test");
    expect(membros).not.toContain("inativo@exemplo.test");

    const fake1 = new EnviadorFake();
    const r1 = await chamar(fake1);
    expect(r1.status).toBe(200);
    const meus1 = fake1.enviados.filter((e) => e.assunto.includes(marca) || e.texto.includes(marca));
    // 2 eventos de amanhã (consulta agendada e exame) x membros optantes
    expect(meus1).toHaveLength(2 * membros.length);
    for (const email of membros) {
      expect(meus1.filter((e) => e.para === email)).toHaveLength(2);
    }
    expect(meus1.some((e) => e.texto.includes("não agendada") || e.texto.includes("depois de amanhã"))).toBe(false);

    const fake2 = new EnviadorFake();
    const r2 = await chamar(fake2);
    expect(r2.status).toBe(200);
    expect(fake2.enviados.filter((e) => e.assunto.includes(marca) || e.texto.includes(marca))).toHaveLength(0);
  });

  it("falha fica registrada sem enviado_em e é tentada de novo, só para quem falhou", async () => {
    const m2 = `LEMB-${sufixo()}`;
    const { data: ev } = await svc
      .from("exames")
      .insert({ data: amanha, nome: `${m2} exame`, status: "agendado" })
      .select("id")
      .single();
    const membros = await optantes();

    const falho = new EnviadorFake();
    falho.falharPara.add("admin@exemplo.test");
    await chamar(falho);
    expect(falho.enviados.filter((e) => e.assunto.includes(m2)).map((e) => e.para)).not.toContain("admin@exemplo.test");

    const { data: reg } = await svc.from("lembretes_enviados").select("*").eq("entidade_id", ev!.id);
    const doAdmin = reg!.filter((r) => r.erro);
    expect(doAdmin).toHaveLength(1);
    expect(doAdmin[0].enviado_em).toBeNull();
    expect(reg!.filter((r) => r.enviado_em)).toHaveLength(membros.length - 1);

    const ok = new EnviadorFake();
    await chamar(ok);
    expect(ok.enviados.filter((e) => e.assunto.includes(m2)).map((e) => e.para)).toEqual(["admin@exemplo.test"]);

    const de3 = new EnviadorFake();
    await chamar(de3);
    expect(de3.enviados.filter((e) => e.assunto.includes(m2))).toHaveLength(0);
  });

  it("pendência aberta que vence amanhã gera um aviso por optante, uma vez; a resolvida não", async () => {
    const m4 = `LEMB-${sufixo()}`;
    const { error } = await svc.from("pendencias").insert([
      { titulo: `${m4} aberta`, prazo: amanha, status: "aberta" },
      { titulo: `${m4} resolvida`, prazo: amanha, status: "resolvida" },
      { titulo: `${m4} mais tarde`, prazo: somarDias(amanha, 3), status: "aberta" },
    ]);
    expect(error).toBeNull();
    const membros = await optantes();

    const fake = new EnviadorFake();
    await chamar(fake);
    const meus = fake.enviados.filter((e) => e.assunto.includes(m4));
    expect(meus.map((e) => e.para).sort()).toEqual(membros);
    expect(meus.every((e) => e.assunto.includes(`Pendência: ${m4} aberta`) && e.assunto.includes("prazo "))).toBe(true);

    const outra = new EnviadorFake();
    await chamar(outra);
    expect(outra.enviados.filter((e) => e.assunto.includes(m4))).toHaveLength(0);
  });

  it("o lembrete da consulta lista as pendências abertas com o médico dela", async () => {
    const m5 = `LEMB-${sufixo()}`;
    const { data: medico } = await svc.from("medicos").insert({ nome: `${m5} médico` }).select("id").single();
    await svc.from("consultas").insert({
      data_hora: isoDeHorarioSP(`${amanha}T17:00`), status: "agendada", motivo: `${m5} consulta`, medico_id: medico!.id,
    });
    const { error } = await svc.from("pendencias").insert([
      { titulo: `${m5} perguntar`, medico_id: medico!.id, status: "aberta" },
      { titulo: `${m5} já resolvida`, medico_id: medico!.id, status: "resolvida" },
      { titulo: `${m5} sem médico`, medico_id: null, status: "aberta" },
    ]);
    expect(error).toBeNull();

    const fake = new EnviadorFake();
    await chamar(fake);
    const texto = fake.enviados.find((e) => e.texto.includes(`${m5} consulta`))!.texto;
    expect(texto).toContain(`- ${m5} perguntar`);
    expect(texto).not.toContain(`${m5} já resolvida`);
    expect(texto).not.toContain(`${m5} sem médico`);
  });

  it("o lembrete da consulta com endereço leva os links de rota, curtos na versão formatada", async () => {
    const m6 = `LEMB-${sufixo()}`;
    await svc.from("consultas").insert({
      data_hora: isoDeHorarioSP(`${amanha}T18:00`), status: "agendada", motivo: m6, local: "Rua <Fictícia>, 10",
    });

    const fake = new EnviadorFake();
    await chamar(fake);
    const email = fake.enviados.find((e) => e.texto.includes(m6))!;
    expect(email.texto).toContain("Waze: https://waze.com/ul?q=");
    expect(email.html).toContain(">Abrir no Google Maps</a>");
    expect(email.html).toContain(">Abrir no Waze</a>");
    expect(email.html).toContain("Local: Rua &lt;Fictícia&gt;, 10");
  });

  it("no dia do evento, ainda futuro, só tenta de novo quem falhou", async () => {
    const m3 = `LEMB-${sufixo()}`;
    const dia = somarDias(dataLocal(new Date()), 5);
    const { data: c } = await svc
      .from("consultas")
      .insert({ data_hora: isoDeHorarioSP(`${dia}T18:00`), status: "agendada", motivo: m3 })
      .select("id")
      .single();
    const { data: admin } = await svc.from("membros").select("id").eq("email", "admin@exemplo.test").single();
    await svc.from("lembretes_enviados").insert({ entidade_tipo: "consultas", entidade_id: c!.id, membro_id: admin!.id, erro: "falha anterior" });

    // "agora" = manhã do dia da consulta
    const fake = new EnviadorFake();
    await processarLembretes(svc, fake, { agora: new Date(isoDeHorarioSP(`${dia}T07:00`)) });
    expect(fake.enviados.filter((e) => e.texto.includes(m3)).map((e) => e.para)).toEqual(["admin@exemplo.test"]);

    // depois da consulta, não tenta mais
    const tarde = new EnviadorFake();
    await svc.from("lembretes_enviados").delete().eq("entidade_id", c!.id);
    await svc.from("lembretes_enviados").insert({ entidade_tipo: "consultas", entidade_id: c!.id, membro_id: admin!.id, erro: "falha anterior" });
    await processarLembretes(svc, tarde, { agora: new Date(isoDeHorarioSP(`${dia}T19:00`)) });
    expect(tarde.enviados.filter((e) => e.texto.includes(m3))).toHaveLength(0);
  });
});
