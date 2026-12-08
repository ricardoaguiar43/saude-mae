"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip } from "lucide-react";
import { criarClienteNavegador } from "@/lib/supabase/browser";
import { prepararUpload, registrarAnexo } from "@/lib/anexos/acoes";
import { LIMITE_ANEXO } from "@/lib/anexos/caminho";

async function comprimirSeImagem(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.type === "image/gif" || arquivo.size < 500 * 1024) return arquivo;
  const { default: imageCompression } = await import("browser-image-compression");
  const comprimido = await imageCompression(arquivo, { maxSizeMB: 1.5, maxWidthOrHeight: 2400, useWebWorker: true });
  return new File([comprimido], arquivo.name, { type: comprimido.type || arquivo.type });
}

export function EnviarAnexo({ entidade, entidadeId }: { entidade: string; entidadeId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string>();
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function enviar(arquivos: FileList) {
    setErro(undefined);
    setEnviando(true);
    const supabase = criarClienteNavegador();
    try {
      for (const [i, original] of [...arquivos].entries()) {
        setStatus(`Enviando ${i + 1} de ${arquivos.length}: ${original.name}`);
        const arquivo = await comprimirSeImagem(original);
        if (arquivo.size > LIMITE_ANEXO) throw new Error(`${original.name}: arquivo maior que 25 MB.`);

        const prep = await prepararUpload(entidade, entidadeId, original.name, arquivo.size);
        if ("erro" in prep) throw new Error(prep.erro);

        const { error } = await supabase.storage
          .from("anexos")
          .uploadToSignedUrl(prep.path, prep.token, arquivo, { contentType: arquivo.type || undefined });
        if (error) throw new Error(`${original.name}: falha no envio.`);

        const reg = await registrarAnexo({ entidade, entidadeId, path: prep.path, nome: original.name, mime: arquivo.type });
        if (reg.erro) throw new Error(reg.erro);
      }
      setStatus(undefined);
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha no envio.");
      setStatus(undefined);
    } finally {
      setEnviando(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium hover:bg-muted has-[:disabled]:opacity-50">
        <Paperclip className="size-4" aria-hidden />
        Anexar foto, PDF ou áudio
        <input
          ref={input}
          type="file"
          multiple
          accept="image/*,application/pdf,audio/*"
          className="sr-only"
          disabled={enviando}
          onChange={(e) => e.target.files?.length && enviar(e.target.files)}
        />
      </label>
      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}
