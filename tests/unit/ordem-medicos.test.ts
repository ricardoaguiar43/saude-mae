import { describe, expect, it } from "vitest";
import { compararMedicos } from "@/lib/entidades/ordem-medicos";

const nomes = (lista: { nome: string; favorito?: boolean }[]) => [...lista].sort(compararMedicos).map((m) => m.nome);

describe("compararMedicos", () => {
  it("põe favoritos primeiro, depois Dr./Dra., depois os demais", () => {
    expect(
      nomes([
        { nome: "Clínica Alfa" },
        { nome: "Dra. Carol" },
        { nome: "Zeca", favorito: true },
        { nome: "Dr. Bruno" },
        { nome: "Ana Souza" },
        { nome: "Dr. Xavier", favorito: true },
      ]),
    ).toEqual(["Dr. Xavier", "Zeca", "Dr. Bruno", "Dra. Carol", "Ana Souza", "Clínica Alfa"]);
  });

  it("reconhece o título sem ponto e em minúsculas, mas não nomes que só começam com Dr", () => {
    expect(nomes([{ nome: "Drummond" }, { nome: "dra Lia" }, { nome: "Dr Ivo" }])).toEqual(["Dr Ivo", "dra Lia", "Drummond"]);
  });

  it("ignora acentos e caixa na ordem alfabética", () => {
    expect(nomes([{ nome: "Érica" }, { nome: "beatriz" }, { nome: "Eduardo" }])).toEqual(["beatriz", "Eduardo", "Érica"]);
  });
});
