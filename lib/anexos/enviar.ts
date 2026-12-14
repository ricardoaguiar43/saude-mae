"use client";

import { criarClienteNavegador } from "@/lib/supabase/browser";
import { prepararUpload, registrarAnexo } from "./acoes";
import { LIMITE_ANEXO } from "./caminho";

async function comprimirSeImagem(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.type === "image/gif" || arquivo.size < 500 * 1024) return arquivo;
  const { default: imageCompression } = await import("browser-image-compression");
  const comprimido = await imageCompression(arquivo, { maxSizeMB: 1.5, maxWidthOrHeight: 2400, useWebWorker: true });
  return new File([comprimido], arquivo.name, { type: comprimido.type || arquivo.type });
}

/** Envia um arquivo ao Storage e o registra como anexo do registro. Lança Error com mensagem para o usuário. */
export async function enviarArquivo(entidade: string, entidadeId: string, original: File): Promise<void> {
  const arquivo = await comprimirSeImagem(original);
  if (arquivo.size > LIMITE_ANEXO) throw new Error(`${original.name}: arquivo maior que 25 MB.`);

  const prep = await prepararUpload(entidade, entidadeId, original.name, arquivo.size);
  if ("erro" in prep) throw new Error(prep.erro);

  // Sem parâmetros (";codecs=opus"): o Storage e o player só precisam do tipo.
  const tipo = arquivo.type.split(";")[0] || undefined;
  const { error } = await criarClienteNavegador()
    .storage.from("anexos")
    .uploadToSignedUrl(prep.path, prep.token, arquivo, { contentType: tipo });
  if (error) throw new Error(`${original.name}: falha no envio.`);

  const reg = await registrarAnexo({ entidade, entidadeId, path: prep.path, nome: original.name, mime: tipo ?? "" });
  if (reg.erro) throw new Error(reg.erro);
}
