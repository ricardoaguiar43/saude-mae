import { describe, expect, it } from "vitest";
import { ordenarAbertas } from "@/lib/entidades/pendencias";

describe("ordem das pendências abertas", () => {
  it("vencidas e próximas, depois sem prazo, depois distantes, sem mexer na ordem dentro do grupo", () => {
    // como vêm do banco: prazo crescente, sem prazo no fim (da mais nova à mais antiga)
    const doBanco = [
      { id: "vencida", prazo: "2026-01-05" },
      { id: "no-limite", prazo: "2026-02-09" },
      { id: "passou-do-limite", prazo: "2026-02-10" },
      { id: "distante", prazo: "2026-06-01" },
      { id: "nova", prazo: null },
      { id: "antiga", prazo: null },
    ];
    expect(ordenarAbertas(doBanco, "2026-01-10").map((p) => p.id)).toEqual([
      "vencida", "no-limite", "nova", "antiga", "passou-do-limite", "distante",
    ]);
  });
});
