import { describe, expect, it } from "vitest";
import { clienteLogado, sufixo } from "../helpers";

describe("alterar_dose", () => {
  it("encerra a anterior e cria a nova com substitui_id, numa transação", async () => {
    const editor = await clienteLogado("editor");
    const medicamento = `Remédio ${sufixo()}`;
    const { data: ant } = await editor
      .from("prescricoes")
      .insert({ medicamento, dose: "10 mg", posologia: "1x ao dia", condicao: "Se dor", inicio: "2026-01-10" })
      .select()
      .single();

    const { data: novaId, error } = await editor.rpc("alterar_dose", {
      prescricao_id: ant!.id,
      nova_dose: "20 mg",
      posologia: null,
      data: "2026-06-01",
      consulta_id: "00000000-0000-4000-8000-0000000000d2",
      medico_id: "00000000-0000-4000-8000-0000000000c1",
      motivo: "Ajuste",
    });
    expect(error).toBeNull();

    const { data: velha } = await editor.from("prescricoes").select("*").eq("id", ant!.id).single();
    expect(velha!.fim).toBe("2026-06-01");

    const { data: nova } = await editor.from("prescricoes").select("*").eq("id", novaId).single();
    expect(nova!.substitui_id).toBe(ant!.id);
    expect(nova!.dose).toBe("20 mg");
    expect(nova!.posologia).toBe("1x ao dia");
    expect(nova!.condicao).toBe("Se dor");
    expect(nova!.inicio).toBe("2026-06-01");
    expect(nova!.fim).toBeNull();
    expect(nova!.consulta_id).toBe("00000000-0000-4000-8000-0000000000d2");

    const { data: emUso } = await editor.from("prescricoes_em_uso").select("id").eq("medicamento", medicamento);
    expect(emUso!.map((p) => p.id)).toEqual([novaId]);
  });

  it("recusa alterar uma prescrição já encerrada sem mudar nada", async () => {
    const editor = await clienteLogado("editor");
    const { data: ant } = await editor
      .from("prescricoes")
      .insert({ medicamento: `Encerrado ${sufixo()}`, dose: "5 mg", inicio: "2026-01-01", fim: "2026-02-01" })
      .select()
      .single();
    const { error } = await editor.rpc("alterar_dose", {
      prescricao_id: ant!.id, nova_dose: "10 mg", posologia: null, data: "2026-03-01",
      consulta_id: null, medico_id: null, motivo: null,
    });
    expect(error).not.toBeNull();
    const { count } = await editor
      .from("prescricoes").select("*", { count: "exact", head: true }).eq("substitui_id", ant!.id);
    expect(count).toBe(0);
  });
});
