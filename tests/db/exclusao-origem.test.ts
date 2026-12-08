import { describe, expect, it } from "vitest";
import { MEMBRO_ID, clienteLogado, clienteServico, sufixo } from "../helpers";

describe("exclusão lógica e restauração", () => {
  it("editor exclui (lógico) mas não restaura; admin restaura", async () => {
    const editor = await clienteLogado("editor");
    const { data: o } = await editor
      .from("ocorrencias")
      .insert({ data: "2026-05-01", tipo: "sintoma", descricao: `Tontura ${sufixo()}` })
      .select()
      .single();

    const exc = await editor.from("ocorrencias").update({ excluido_em: new Date().toISOString() }).eq("id", o!.id);
    expect(exc.error).toBeNull();

    const { data: naLinha } = await editor.from("linha_do_tempo").select("id").eq("id", o!.id);
    expect(naLinha).toEqual([]);

    const rest = await editor.from("ocorrencias").update({ excluido_em: null }).eq("id", o!.id);
    expect(rest.error).not.toBeNull();
    expect(rest.error!.message).toMatch(/administrador/);

    const admin = await clienteLogado("admin");
    const ok = await admin.from("ocorrencias").update({ excluido_em: null }).eq("id", o!.id);
    expect(ok.error).toBeNull();
  });

  it("não há exclusão física para usuários", async () => {
    const admin = await clienteLogado("admin");
    const { data: m } = await admin.from("medicos").insert({ nome: `Dr. Apagar ${sufixo()}` }).select().single();
    const del = await admin.from("medicos").delete().eq("id", m!.id).select();
    expect(del.data ?? []).toEqual([]);
    const { data: ainda } = await admin.from("medicos").select("id").eq("id", m!.id);
    expect(ainda).toHaveLength(1);
  });
});

describe("membros", () => {
  it("editor altera só o próprio recebe_lembretes", async () => {
    const editor = await clienteLogado("editor");
    const ok = await editor.from("membros").update({ recebe_lembretes: true }).eq("id", MEMBRO_ID.editor).select();
    expect(ok.error).toBeNull();
    expect(ok.data).toHaveLength(1);

    const papel = await editor.from("membros").update({ papel: "admin" }).eq("id", MEMBRO_ID.editor);
    expect(papel.error).not.toBeNull();

    const outro = await editor.from("membros").update({ recebe_lembretes: false }).eq("id", MEMBRO_ID.admin).select();
    expect(outro.data ?? []).toEqual([]);

    const convite = await editor.from("membros").insert({ email: `novo-${sufixo()}@exemplo.test` });
    expect(convite.error).not.toBeNull();

    await editor.from("membros").update({ recebe_lembretes: false }).eq("id", MEMBRO_ID.editor);
  });

  it("admin convida e altera papel", async () => {
    const admin = await clienteLogado("admin");
    const email = `convidado-${sufixo()}@exemplo.test`;
    const { data, error } = await admin.from("membros").insert({ email, papel: "editor" }).select().single();
    expect(error).toBeNull();
    const up = await admin.from("membros").update({ papel: "admin", ativo: false }).eq("id", data!.id);
    expect(up.error).toBeNull();
  });
});

describe("origem_ref", () => {
  it("é única quando presente e livre quando nula", async () => {
    const svc = clienteServico();
    const ref = `teste:${sufixo()}`;
    const a = await svc.from("exames").insert({ data: "2025-03-01", nome: "Hemograma", origem: "importacao", origem_ref: ref });
    expect(a.error).toBeNull();
    const b = await svc.from("exames").insert({ data: "2025-03-01", nome: "Hemograma", origem: "importacao", origem_ref: ref });
    expect(b.error?.code).toBe("23505");

    const c1 = await svc.from("exames").insert({ data: "2025-03-01", nome: "Sem ref" });
    const c2 = await svc.from("exames").insert({ data: "2025-03-01", nome: "Sem ref" });
    expect(c1.error).toBeNull();
    expect(c2.error).toBeNull();
  });
});
