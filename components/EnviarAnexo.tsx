"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Paperclip, type LucideIcon } from "lucide-react";
import { enviarArquivo } from "@/lib/anexos/enviar";

export function EnviarAnexo({
  entidade,
  entidadeId,
  rotulo = "Anexar foto, PDF ou áudio",
  accept = "image/*,application/pdf,audio/*",
  capture,
  multiplos = true,
  icone: Icone = Paperclip,
  testId,
}: {
  entidade: string;
  entidadeId: string;
  rotulo?: string;
  accept?: string;
  /** "environment" abre direto a câmera traseira no celular. */
  capture?: "environment" | "user";
  multiplos?: boolean;
  icone?: LucideIcon;
  testId?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string>();
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function enviar(arquivos: FileList) {
    setErro(undefined);
    setEnviando(true);
    try {
      for (const [i, original] of [...arquivos].entries()) {
        setStatus(`Enviando ${i + 1} de ${arquivos.length}: ${original.name}`);
        await enviarArquivo(entidade, entidadeId, original);
      }
      setStatus(arquivos.length === 1 ? "Enviado." : `${arquivos.length} arquivos enviados.`);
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
        <Icone className="size-4" aria-hidden />
        {rotulo}
        <input
          ref={input}
          type="file"
          multiple={multiplos}
          accept={accept}
          capture={capture}
          className="sr-only"
          disabled={enviando}
          data-testid={testId}
          onChange={(e) => e.target.files?.length && enviar(e.target.files)}
        />
      </label>
      {status && <p role="status" className="text-sm text-muted-foreground">{status}</p>}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
    </div>
  );
}
