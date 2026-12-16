import { describe, expect, it } from "vitest";
import { enderecos } from "@/lib/entidades/enderecos";

describe("enderecos", () => {
  it("separa um endereço por linha, inclusive com a quebra do app", () => {
    expect(enderecos("Unidade A\r\n\r\n  Unidade B \n")).toEqual(["Unidade A", "Unidade B"]);
  });
  it("devolve lista vazia sem local", () => {
    expect(enderecos(null)).toEqual([]);
    expect(enderecos("  ")).toEqual([]);
  });
});
