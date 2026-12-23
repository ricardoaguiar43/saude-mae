import { describe, expect, it } from "vitest";
import { ligarConsultas } from "@/lib/entidades/links-consulta";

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
});
