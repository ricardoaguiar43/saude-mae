import { describe, expect, it } from "vitest";
import { buscaNoMapa, linksDeMapa } from "@/lib/mapas";

describe("buscaNoMapa", () => {
  it("tira parênteses, sala e o que vem depois do ponto e vírgula", () => {
    expect(buscaNoMapa("Rua das Flores, 100, sala 502, Icaraí, Niterói - RJ (plano X); tel. 0000-0000")).toBe(
      "Rua das Flores, 100, Icaraí, Niterói - RJ",
    );
    expect(buscaNoMapa("Hospital Fictício (HF), 8º andar, Centro")).toBe("Hospital Fictício, Centro");
  });

  it("não oferece rota para atendimento que não é num lugar", () => {
    for (const local of ["Atendimento on-line (Whereby)", "Niterói - RJ, atendimento em casa", "À distância: por telefone", ""]) {
      expect(linksDeMapa(local)).toEqual([]);
    }
  });

  it("monta os dois links com o endereço codificado", () => {
    expect(linksDeMapa("Rua A, 1").map((l) => l.url)).toEqual([
      "https://www.google.com/maps/search/?api=1&query=Rua%20A%2C%201",
      "https://waze.com/ul?q=Rua%20A%2C%201&navigate=yes",
    ]);
  });
});
