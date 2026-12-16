// Pendências: resolvida_em acompanha a situação, e o membro registra e resolve pelo app.
import { describe, expect, it } from "vitest";
import { dataLocal } from "@/lib/formato";
import { clienteLogado, sufixo } from "../helpers";

describe("pendências", () => {
  it("resolver preenche resolvida_em com o dia de São Paulo; reabrir limpa; o histórico guarda as duas", async () => {
    const editor = await clienteLogado("editor");
    const { data: nova, error } = await editor.from("pendencias").insert({ titulo: `PEND-${sufixo()}` }).select().single();
    expect(error).toBeNull();
    expect(nova).toMatchObject({ status: "aberta", resolvida_em: null });
    expect(nova!.criado_por).not.toBeNull();

    const mudar = async (status: "aberta" | "resolvida") =>
      (await editor.from("pendencias").update({ status }).eq("id", nova!.id).select().single()).data!;

    expect((await mudar("resolvida")).resolvida_em).toBe(dataLocal(new Date()));
    expect((await mudar("aberta")).resolvida_em).toBeNull();

    const { data: historico } = await editor.from("historico_alteracoes").select("id").eq("registro_id", nova!.id);
    expect(historico).toHaveLength(2);
  });

  it("recusa título vazio", async () => {
    const editor = await clienteLogado("editor");
    const { error } = await editor.from("pendencias").insert({ titulo: "   " });
    expect(error).not.toBeNull();
  });
});
