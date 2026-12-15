import { describe, expect, it } from "vitest";
import { prescricaoSchema } from "@/lib/entidades/prescricoes";

describe("condição do remédio", () => {
  it("condicional marcado exige a condição", () => {
    const r = prescricaoSchema.safeParse({ medicamento: "Dipirona", condicional: "on", condicao: " " });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0]).toMatchObject({ path: ["condicao"], message: "Informe a condição." });
  });

  it("guarda a condição e não leva a caixa para o banco", () => {
    const r = prescricaoSchema.parse({ medicamento: "Dipirona", condicional: "on", condicao: "Se dor" });
    expect(r.condicao).toBe("Se dor");
    expect(r).not.toHaveProperty("condicional");
  });

  it("caixa desmarcada: a condição não vem e fica nula", () => {
    const r = prescricaoSchema.parse({ medicamento: "Dipirona" });
    expect(r.condicao).toBeNull();
    expect(r).not.toHaveProperty("condicional");
  });

  it("na carga dos lotes (sem a caixa) vale a condição do lote", () => {
    const r = prescricaoSchema.parse({ medicamento: "Dipirona", condicao: "Se dor", condicional: null });
    expect(r.condicao).toBe("Se dor");
  });
});
