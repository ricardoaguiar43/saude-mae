"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { obterMembro } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehEntidade } from "@/lib/entidades/campos";
import { LIMITE_ANEXO, caminhoAnexo } from "./caminho";

const alvo = z.object({
  entidade: z.string().refine(ehEntidade, "Entidade inválida."),
  entidadeId: z.uuid(),
});

export async function prepararUpload(
  entidade: string,
  entidadeId: string,
  nome: string,
  tamanho: number,
): Promise<{ path: string; token: string } | { erro: string }> {
  await obterMembro();
  if (!alvo.safeParse({ entidade, entidadeId }).success) return { erro: "Registro inválido." };
  if (tamanho > LIMITE_ANEXO) return { erro: "Arquivo maior que 25 MB." };

  const path = caminhoAnexo(entidade, entidadeId, crypto.randomUUID(), nome);
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.storage.from("anexos").createSignedUploadUrl(path);
  if (error || !data) return { erro: "Não foi possível preparar o envio." };
  return { path: data.path, token: data.token };
}

export async function registrarAnexo(dados: {
  entidade: string;
  entidadeId: string;
  path: string;
  nome: string;
  mime: string;
}): Promise<{ erro?: string }> {
  await obterMembro();
  const ok = alvo.safeParse(dados);
  if (!ok.success || !dados.path.startsWith(`${dados.entidade}/${dados.entidadeId}/`)) return { erro: "Anexo inválido." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("anexos").insert({
    entidade_tipo: dados.entidade,
    entidade_id: dados.entidadeId,
    storage_path: dados.path,
    nome_arquivo: dados.nome.slice(0, 300),
    mime: dados.mime || null,
  });
  if (error) return { erro: "O arquivo subiu, mas não foi possível registrá-lo." };
  revalidatePath(`/${dados.entidade}/${dados.entidadeId}`);
  return {};
}

export async function removerAnexo(id: string, caminhoDaPagina: string) {
  await obterMembro();
  if (!z.uuid().safeParse(id).success) throw new Error("Anexo inválido.");
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("anexos").update({ excluido_em: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  if (caminhoDaPagina.startsWith("/")) revalidatePath(caminhoDaPagina);
}
