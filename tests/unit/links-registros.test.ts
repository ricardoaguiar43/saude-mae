import { describe, expect, it } from "vitest";
import { ligarRegistros, type ConsultaDia, type ExameDia } from "@/lib/entidades/links-registros";

const ligarConsultas = (
  texto: string,
  consultas: ConsultaDia[],
  dataRef: string | null,
  idProprio?: string,
  vacinas: { id: string; data: string }[] = [],
  exames: ExameDia[] = [],
) => {
  const ocorrencias = vacinas.map((v) => ({ ...v, tipo: "vacina", descricao: "" }));
  return ligarRegistros(texto, { consultas, ocorrencias, exames }, dataRef, idProprio);
};

const consultas = [
  { id: "c-2007", data: "2026-07-20" },
  { id: "c-2907", data: "2026-07-29" },
  { id: "c-2907-ant", data: "2025-07-29" },
  { id: "dup-a", data: "2026-03-10" },
  { id: "dup-b", data: "2026-03-10" },
];

const links = (t: ReturnType<typeof ligarConsultas>) => t.filter((x) => x.href).map((x) => [x.texto, x.href]);

describe("ligarConsultas", () => {
  it("liga a consulta com ano e a teleconsulta sem ano (ano mais próximo da data do registro)", () => {
    const texto =
      "Receitado pela Dra. Carol na consulta de 20/07/2026 (uso contínuo). Na teleconsulta de 29/07 ela mandou suspender antes da endoscopia de 04/08.";
    const t = ligarConsultas(texto, consultas, "2026-07-20");
    expect(links(t)).toEqual([
      ["consulta de 20/07/2026", "/consultas/c-2007"],
      ["teleconsulta de 29/07", "/consultas/c-2907"],
    ]);
    expect(t.map((x) => x.texto).join("")).toBe(texto);
  });

  it("sem ano, escolhe o ano mais próximo da data de referência", () => {
    expect(links(ligarConsultas("consulta de 29/07", consultas, "2025-08-01"))).toEqual([["consulta de 29/07", "/consultas/c-2907-ant"]]);
  });

  it("não liga quando há duas consultas no mesmo dia, nem data sem consulta", () => {
    expect(links(ligarConsultas("consulta de 10/03/2026 e consulta de 11/03/2026", consultas, null))).toEqual([]);
  });

  it("não liga datas sem a palavra consulta, nem a própria consulta", () => {
    expect(links(ligarConsultas("endoscopia de 20/07/2026", consultas, null))).toEqual([]);
    expect(links(ligarConsultas("retorno da consulta de 20/07/2026", consultas, null, "c-2007"))).toEqual([]);
    expect(ligarConsultas("texto qualquer", consultas, null)).toEqual([{ texto: "texto qualquer" }]);
  });

  it("com duas consultas no dia, liga a do médico citado", () => {
    const doDia = [
      { id: "ana", data: "2026-03-10", medico: "Dra. Âna Souza" },
      { id: "beto", data: "2026-03-10", medico: "Dr. Beto Lima" },
    ];
    expect(links(ligarConsultas("consulta com a Dra. Ana de 10/03/2026", doDia, null))).toEqual([
      ["consulta com a Dra. Ana de 10/03/2026", "/consultas/ana"],
    ]);
    expect(links(ligarConsultas("consulta de 10/03/2026", doDia, null))).toEqual([]);
  });

  it("liga a vacina do dia à ocorrência, valendo a palavra mais próxima da data", () => {
    const vacinas = [{ id: "v", data: "2025-08-05" }];
    const t = ligarConsultas("A consulta confirmou a vacina de 05/08/2025.", consultas, null, undefined, vacinas);
    expect(links(t)).toEqual([["vacina de 05/08/2025", "/ocorrencias/v"]]);
    expect(links(ligarConsultas("vacina pedida na consulta de 20/07/2026", consultas, null, undefined, vacinas))).toEqual([
      ["consulta de 20/07/2026", "/consultas/c-2007"],
    ]);
  });

  it("sem ano, não liga a uma consulta a mais de um ano do registro", () => {
    expect(links(ligarConsultas("consulta de 20/07", consultas, "2023-04-10"))).toEqual([]);
  });

  describe("com mais de uma consulta no dia", () => {
    const doDia = [
      { id: "pneumo", data: "2026-03-10", medicoId: "m-beto", medico: "Dr. Beto Lima", especialidade: "Pneumologia" },
      { id: "otorrino", data: "2026-03-10", medicoId: "m-caio", medico: "Dr. Caio Marcos Reis", especialidade: "Otorrinolaringologia" },
      { id: "loja", data: "2026-03-10", medicoId: "m-loja", medico: "Sonora (centro auditivo)", especialidade: "Aparelho auditivo" },
      { id: "outra", data: "2026-04-15", medicoId: "m-beto", medico: "Dr. Beto Lima", especialidade: "Pneumologia" },
    ];
    const ids = (t: string, proprio?: string) => links(ligarConsultas(t, doDia, "2026-05-01", proprio)).map((l) => l[1]?.split("/")[2]);

    it.each([
      ["nome antes da menção", "Receitado pelo Dr. Beto na consulta de 10/03/2026 (5 mg).", ["pneumo"]],
      ["nome depois da data", "Na consulta de 10/03 o Dr. Beto mandou parar.", ["pneumo"]],
      ["segundo nome, com título", "Pela consulta de 10/03 com o Dr. Marcos: normal.", ["otorrino"]],
      ["especialidade", "Pela consulta de pneumologia de 10/03: melhora.", ["pneumo"]],
      ["nome sem título", "Na consulta de 10/03 na Sonora, trocou a pilha.", ["loja"]],
      ["os dois médicos na frase", "Na consulta de 10/03 o Dr. Beto falou com o Dr. Caio.", []],
      ["nome em outra frase", "O Dr. Beto ligou. Na consulta de 10/03 ela melhorou.", []],
      ["outro item da lista", "- Dr. Beto ligou\n- Consulta de 10/03", []],
      ["segundo nome sem título", "Marcos foi junto na consulta de 10/03.", []],
      ["nenhuma pista", "Pelas consultas de 10/03: rinite.", []],
    ])("%s", (_, texto, esperado) => expect(ids(texto)).toEqual(esperado));

    it("na ficha do médico, vale a consulta dele, em cada data da lista", () => {
      const t = "Atendeu nas consultas de 10/03/2026 e 15/04/2026.";
      expect(ids(t, "m-beto")).toEqual(["pneumo", "outra"]);
      expect(ligarConsultas(t, doDia, null, "m-beto").map((x) => x.texto).join("")).toBe(t);
    });
  });

  describe("exames", () => {
    const exames = [
      { id: "tc", data: "2026-02-20", nome: "Tomografia computadorizada de tórax", categoria: "imagem" },
      { id: "sangue", data: "2026-02-06", nome: "Hemograma, ureia e creatinina", categoria: "sangue" },
      { id: "sangue2", data: "2026-02-25", nome: "Ureia", categoria: "sangue" },
      { id: "us", data: "2026-02-11", nome: "Ultrassonografia do ombro", categoria: "imagem" },
      { id: "doppler", data: "2026-02-11", nome: "Ecodoppler dos membros superiores", categoria: "imagem" },
      { id: "rm-a", data: "2026-02-13", nome: "Ressonância magnética de órbitas", categoria: "imagem" },
      { id: "rm-b", data: "2026-02-13", nome: "Ressonância magnética da face", categoria: "imagem" },
      { id: "biopsia", data: "2026-02-05", nome: "Histopatológico de biópsia gástrica", categoria: "outro" },
    ];
    const naData = [{ id: "c-2002", data: "2026-02-20" }];
    const ids = (t: string, proprio?: string) =>
      links(ligarConsultas(t, naData, "2026-03-01", proprio, [], exames)).map((l) => l[1]?.slice(1));

    it.each([
      ["tipo e data", "Resultado da tomografia de 20/02.", ["exames/tc"]],
      ["abreviação", "TC de tórax (20/02): normal.", ["exames/tc"]],
      ["sangue pela categoria", "Sangue de 25/02 ótimo.", ["exames/sangue2"]],
      ["data depois de uma explicação", "Exame de sangue antes da próxima sessão (colhido em 06/02).", ["exames/sangue"]],
      ["dois tipos no mesmo dia", "Pediu ultrassom (11/02) e viu o doppler de 11/02.", ["exames/us", "exames/doppler"]],
      ["lista de datas", "Exame de sangue em 06/02 (2º ciclo) e em 25/02 (3º).", ["exames/sangue", "exames/sangue2"]],
      ["exame colado à data", "Alterado no exame de 06/02 e no exame colhido em 25/02.", ["exames/sangue", "exames/sangue2"]],
      ["a palavra mais próxima da data", "Consulta para ver a tomografia de 20/02.", ["exames/tc"]],
      ["consulta no dia do exame", "Trouxe a tomografia na consulta de 20/02.", ["consultas/c-2002"]],
      ["dois exames iguais no dia", "Ressonância de 13/02 melhor.", []],
      ["tipo que não bate", "Endoscopia de 05/02.", []],
      ["exame longe da data", "O remédio, suspenso antes do exame, voltou em 05/02.", []],
      ["posologia", "Sangue bom; tomar de 20/02 h. Tomografia: 20/02 h", []],
    ])("%s", (_, texto, esperado) => expect(ids(texto)).toEqual(esperado));

    it("não liga o exame a ele mesmo", () => expect(ids("Tomografia de 20/02.", "tc")).toEqual([]));
  });

  describe("ocorrências", () => {
    const ocorrencias = [
      { id: "vacina", data: "2026-02-03", tipo: "vacina", descricao: "Vacina da gripe." },
      { id: "operacao", data: "2026-02-10", tipo: "outro", descricao: "Cirurgia de vesícula, sem implantes." },
      { id: "internacao", data: "2026-02-08", fim: "2026-02-14", tipo: "internacao", descricao: "Internação para a cirurgia." },
      { id: "marcapasso", data: "2026-02-20", fim: "2026-02-21", tipo: "internacao", descricao: "Internação para implantar o marcapasso." },
      { id: "tombo", data: "2026-02-25", tipo: "queda", descricao: "Escorregou na sala." },
      { id: "ps", data: "2026-02-26", tipo: "pronto_socorro", descricao: "Febre." },
    ];
    const noPs = [
      { id: "c-ps", data: "2026-02-27", local: "Emergência do Hospital Modelo" },
      { id: "c-perto", data: "2026-02-28", local: "Rua A, 10 (em frente à emergência)" },
    ];
    const ids = (t: string, proprio?: string) =>
      links(ligarRegistros(t, { consultas: noPs, ocorrencias }, "2026-03-01", proprio)).map((l) => l[1]?.slice(1));

    it.each([
      ["vacina", "vacina de 03/02", ["ocorrencias/vacina"]],
      ["cirurgia", "Retirada dos pontos da cirurgia de 10/02/2026.", ["ocorrencias/operacao"]],
      ["operado", "Tumor operado em 10/02.", ["ocorrencias/operacao"]],
      ["cirurgia que não houve no dia", "A cirurgia de 11/02 foi cancelada.", []],
      ["cirurgia no dia da entrada", "Exames antes da cirurgia (08/02).", []],
      ["internação pela entrada", "Internação de 08/02.", ["ocorrencias/internacao"]],
      ["internação pelo período", "Receita de alta da internação de 8 a 14/02/2026.", ["ocorrencias/internacao"]],
      ["alta pela saída", "Desde a alta de 14/02.", ["ocorrencias/internacao"]],
      ["alta no dia da entrada", "Pressão alta em 08/02.", []],
      ["implante", "Marcapasso implantado em 20/02.", ["ocorrencias/marcapasso"]],
      ["queda", "Queda na sala em 25/02.", ["ocorrencias/tombo"]],
      ["pronto-socorro", "Depois da emergência de 26/02.", ["ocorrencias/ps"]],
      ["consulta na emergência", "Receitado na emergência de 27/02.", ["consultas/c-ps"]],
      ["consulta perto da emergência", "Receitado na emergência de 28/02.", []],
      ["cirurgião não é cirurgia", "Voltar ao cirurgião em 10/02.", []],
    ])("%s", (_, texto, esperado) => expect(ids(texto)).toEqual(esperado));

    it("não liga a ocorrência a ela mesma", () => expect(ids("Alta em 14/02.", "internacao")).toEqual([]));
  });

  describe("médicos", () => {
    const medicos = [
      { id: "ana", nome: "Dra. Ana Souza Prado", atendimentos: ["2026-02-10"] },
      { id: "beto", nome: "Dr. Caio Beto Lima", atendimentos: ["2026-02-20"] },
      { id: "dora", nome: "Dra. Dora Reis", atendimentos: ["2024-01-05"] },
      { id: "fabio-a", nome: "Dr. Fábio Alves", atendimentos: ["2026-02-01"] },
      { id: "fabio-b", nome: "Dr. Fábio Brito", atendimentos: ["2026-02-02"] },
      { id: "hugo", nome: "Dr. Hugo Dias", atendimentos: ["2023-01-01"] },
      { id: "nilo-hugo", nome: "Dr. Nilo Hugo Paz", atendimentos: ["2026-02-03"] },
    ];
    const consultas = [{ id: "c1", data: "2026-02-10", medico: "Dra. Ana Souza Prado", medicoId: "ana" }];
    const ids = (t: string, proprios: string[] = []) => {
      const trechos = ligarRegistros(t, { consultas, medicos }, "2026-03-01", undefined, proprios);
      expect(trechos.map((x) => x.texto).join("")).toBe(t);
      return links(trechos).map((l) => l[1]?.slice(1));
    };

    it.each([
      ["primeiro nome", "Pedido da Dra. Ana, que examinou.", ["medicos/ana"]],
      ["segundo nome", "O Dr. Beto concordou.", ["medicos/beto"]],
      ["nome e sobrenome, mesmo longe da data", "Indicada pela Dra. Dora Reis.", ["medicos/dora"]],
      ["só o primeiro nome, longe da data", "Atendida pela Dra. Dora, da emergência.", []],
      ["sobrenome de outra pessoa", "Anestesista: Dra. Ana Figueiredo.", []],
      ["dois médicos com o nome", "O Dr. Fábio ligou.", []],
      ["o sobrenome desempata", "O Dr. Fábio Brito ligou.", ["medicos/fabio-b"]],
      ["xará no segundo nome não toma o lugar", "O Dr. Hugo ligou.", []],
      ["só a primeira menção", "A Dra. Ana pediu; a Dra. Ana Prado viu.", ["medicos/ana"]],
      ["dentro da menção à consulta, vale a consulta", "Na consulta com a Dra. Ana de 10/02/2026.", ["consultas/c1"]],
      ["sem título", "Ana foi junto.", []],
    ])("%s", (_, texto, esperado) => expect(ids(texto)).toEqual(esperado));

    it("não liga o médico do próprio registro", () => expect(ids("A Dra. Ana e o Dr. Beto.", ["ana"])).toEqual(["medicos/beto"]));
  });
});
