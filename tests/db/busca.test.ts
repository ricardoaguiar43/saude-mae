// Critério 7 (nível de banco): palavra só na transcrição de um anexo encontra o registro dono.
import { describe, expect, it } from "vitest";
import { clienteLogado, clienteServico, sufixo } from "../helpers";

describe("buscar()", () => {
  it("acerto na transcrição aponta para a consulta; ignora acentos e maiúsculas", async () => {
    const svc = clienteServico();
    const s = sufixo();
    const { data: c } = await svc
      .from("consultas")
      .insert({ data_hora: "2026-04-10T13:00:00-03:00", motivo: `Rotina ${s}` })
      .select("id")
      .single();
    await svc.from("anexos").insert({
      entidade_tipo: "consultas", entidade_id: c!.id, storage_path: `consultas/${c!.id}/${s}-audio.ogg`,
      nome_arquivo: "audio.ogg", mime: "audio/ogg",
      texto_extraido: `A doutora disse que a palpitação noturna ${s}zz é benigna e pediu Holter.`,
    });

    const editor = await clienteLogado("editor");
    const r1 = await editor.rpc("buscar", { termo: `${s}zz` });
    expect(r1.error).toBeNull();
    expect(r1.data).toHaveLength(1);
    expect(r1.data![0]).toMatchObject({ tipo: "consulta", id: c!.id, via: "anexo" });
    expect(r1.data![0].trecho).toContain(`«${s}zz»`);

    // sem acento e com maiúsculas
    const r2 = await editor.rpc("buscar", { termo: "PALPITACAO NOTURNA" });
    expect((r2.data as { id: string }[]).map((x) => x.id)).toContain(c!.id);

    // filtros de tipo e período
    const r3 = await editor.rpc("buscar", { termo: `${s}zz`, tipos: ["exame"] });
    expect(r3.data).toEqual([]);
    const r4 = await editor.rpc("buscar", { termo: `${s}zz`, de: "2026-04-11" });
    expect(r4.data).toEqual([]);
    const r5 = await editor.rpc("buscar", { termo: `${s}zz`, de: "2026-04-10", ate: "2026-04-10" });
    expect(r5.data).toHaveLength(1);

    // registro excluído some da busca
    await svc.from("consultas").update({ excluido_em: new Date().toISOString() }).eq("id", c!.id);
    const r6 = await editor.rpc("buscar", { termo: `${s}zz` });
    expect(r6.data).toEqual([]);
  });

  it("acha mensagens importadas e campos de texto dos registros", async () => {
    const svc = clienteServico();
    const s = sufixo();
    await svc.from("mensagens_importadas").insert({ data_hora: "2025-02-01T09:00:00-03:00", autor: "Tia", texto: `Ela teve enjoo ${s}ww ontem` });
    const { data: o } = await svc.from("ocorrencias").insert({ data: "2025-02-01", tipo: "sintoma", descricao: `Febre ${s}yy` }).select("id").single();
    const editor = await clienteLogado("editor");
    const m = await editor.rpc("buscar", { termo: `${s}ww` });
    expect(m.data![0]).toMatchObject({ tipo: "mensagem", via: "mensagem" });
    const r = await editor.rpc("buscar", { termo: `${s}yy` });
    expect(r.data![0]).toMatchObject({ tipo: "ocorrencia", id: o!.id, via: "registro" });
  });
});
