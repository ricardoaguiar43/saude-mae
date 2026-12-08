// Critério 5: toda edição gera uma linha em historico_alteracoes com antes e depois.
import { describe, expect, it } from "vitest";
import { MEMBRO_ID, clienteLogado, sufixo } from "../helpers";

describe("critério 5 — histórico de alterações", () => {
  it("edição gera linha com antes, depois e autor; autoria é preenchida pelo banco", async () => {
    const editor = await clienteLogado("editor");
    const nome = `Dr. Histórico ${sufixo()}`;

    const { data: criado, error: e1 } = await editor
      .from("medicos")
      .insert({ nome, especialidade: "Clínica", criado_por: MEMBRO_ID.admin }) // tentativa de forjar autoria
      .select()
      .single();
    expect(e1).toBeNull();
    expect(criado!.criado_por).toBe(MEMBRO_ID.editor);
    expect(criado!.atualizado_por).toBe(MEMBRO_ID.editor);

    const admin = await clienteLogado("admin");
    const { error: e2 } = await admin.from("medicos").update({ especialidade: "Cardiologia" }).eq("id", criado!.id);
    expect(e2).toBeNull();

    const { data: hist, error: e3 } = await editor
      .from("historico_alteracoes")
      .select("*")
      .eq("tabela", "medicos")
      .eq("registro_id", criado!.id);
    expect(e3).toBeNull();
    expect(hist).toHaveLength(1);
    expect(hist![0].operacao).toBe("UPDATE");
    expect(hist![0].antes.especialidade).toBe("Clínica");
    expect(hist![0].depois.especialidade).toBe("Cardiologia");
    expect(hist![0].por).toBe(MEMBRO_ID.admin);
    expect(hist![0].antes).not.toHaveProperty("busca");

    const { data: depois } = await editor.from("medicos").select("*").eq("id", criado!.id).single();
    expect(depois!.criado_por).toBe(MEMBRO_ID.editor);
    expect(depois!.atualizado_por).toBe(MEMBRO_ID.admin);
  });

  it("histórico é só leitura para membros", async () => {
    const editor = await clienteLogado("editor");
    const ins = await editor.from("historico_alteracoes").insert({
      tabela: "medicos", registro_id: crypto.randomUUID(), operacao: "UPDATE", antes: {},
    });
    expect(ins.error).not.toBeNull();

    const { data: alguma } = await editor.from("historico_alteracoes").select("id").limit(1).single();
    const del = await editor.from("historico_alteracoes").delete().eq("id", alguma!.id).select();
    expect(del.data ?? []).toEqual([]);
  });
});
