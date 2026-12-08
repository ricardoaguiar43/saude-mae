// Critério 2: sem sessão, ou com usuário não membro (ou desativado), a API devolve zero linhas em todas as tabelas.
import { describe, expect, it, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TABELAS, VIEWS, clienteAnon, clienteLogado, clienteServico } from "../helpers";

const ALVOS = [...TABELAS, ...VIEWS];

describe("critério 2 — RLS", () => {
  const clientes: Record<string, SupabaseClient> = {};

  beforeAll(async () => {
    // garante que há ao menos uma linha em cada tabela antes de testar
    const svc = clienteServico();
    const { data: c } = await svc.from("consultas").select("id").limit(1).single();
    const { data: membro } = await svc.from("membros").select("id").limit(1).single();
    await svc.from("anexos").insert({
      entidade_tipo: "consultas", entidade_id: c!.id, storage_path: `teste-rls/${crypto.randomUUID()}.txt`,
      nome_arquivo: "rls.txt", texto_extraido: "texto de teste",
    });
    await svc.from("mensagens_importadas").insert({ data_hora: new Date().toISOString(), autor: "Teste", texto: "mensagem rls" });
    await svc.from("lembretes_enviados").insert({ entidade_tipo: "consultas", entidade_id: c!.id, membro_id: membro!.id, erro: "teste rls" });
    await svc.from("medicos").update({ observacoes: `rls ${Date.now()}` }).eq("id", "00000000-0000-4000-8000-0000000000c1");

    clientes.anon = clienteAnon();
    clientes.intruso = await clienteLogado("intruso");
    clientes.inativo = await clienteLogado("inativo");
  });

  it("o service role vê linhas em todas as tabelas (sanidade do teste)", async () => {
    const svc = clienteServico();
    for (const t of ALVOS) {
      const { count, error } = await svc.from(t).select("*", { count: "exact", head: true });
      expect(error, t).toBeNull();
      expect(count, t).toBeGreaterThan(0);
    }
  });

  for (const quem of ["anon", "intruso", "inativo"]) {
    it(`${quem}: zero linhas em todas as tabelas e views`, async () => {
      const c = clientes[quem];
      for (const t of ALVOS) {
        const { data, error } = await c.from(t).select("*");
        // RLS devolve lista vazia; um erro de permissão também não expõe nada
        if (error) {
          expect(data, t).toBeNull();
        } else {
          expect(data, t).toEqual([]);
        }
      }
    });

    it(`${quem}: não consegue inserir conteúdo nem buscar`, async () => {
      const c = clientes[quem];
      const ins = await c.from("medicos").insert({ nome: "Invasor" }).select();
      expect(ins.error).not.toBeNull();
      const busca = await c.rpc("buscar", { termo: "losartana" });
      expect(busca.data ?? []).toEqual([]);
    });

    it(`${quem}: não lista arquivos do bucket`, async () => {
      const c = clientes[quem];
      const { data } = await c.storage.from("anexos").list("consultas");
      expect(data ?? []).toEqual([]);
    });
  }
});
