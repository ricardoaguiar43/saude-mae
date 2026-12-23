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
});
