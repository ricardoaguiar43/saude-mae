import { FileText, Music } from "lucide-react";
import { criarClienteServidor } from "@/lib/supabase/server";
import { VALIDADE_URL_ASSINADA } from "@/lib/anexos/caminho";
import { removerAnexo } from "@/lib/anexos/acoes";
import { formatarData } from "@/lib/formato";
import { EnviarAnexo } from "./EnviarAnexo";

export async function Anexos({ entidade, entidadeId, podeEnviar = true }: { entidade: string; entidadeId: string; podeEnviar?: boolean }) {
  const supabase = await criarClienteServidor();
  const { data: anexos, error } = await supabase
    .from("anexos")
    .select("id, storage_path, mime, nome_arquivo, data_documento, texto_extraido")
    .eq("entidade_tipo", entidade)
    .eq("entidade_id", entidadeId)
    .is("excluido_em", null)
    .order("criado_em");
  if (error) throw error;

  // Sempre por URL assinada de curta duração (bucket privado).
  const urls = new Map<string, string>();
  if (anexos.length > 0) {
    const { data: assinadas, error: e2 } = await supabase.storage
      .from("anexos")
      .createSignedUrls(anexos.map((a) => a.storage_path), VALIDADE_URL_ASSINADA);
    if (e2) throw e2;
    for (const s of assinadas) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  const caminhoDaPagina = `/${entidade}/${entidadeId}`;

  return (
    <section aria-labelledby="anexos-titulo" className="space-y-3">
      <h2 id="anexos-titulo" className="text-lg font-semibold">Anexos</h2>
      {anexos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum anexo.</p>}
      <ul className="space-y-3">
        {anexos.map((a) => {
          const url = urls.get(a.storage_path);
          const mime = a.mime ?? "";
          return (
            <li key={a.id} className="space-y-2 rounded-xl border bg-background p-3" data-testid="anexo">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.nome_arquivo}</p>
                  {a.data_documento && <p className="text-xs text-muted-foreground">{formatarData(a.data_documento)}</p>}
                </div>
                <form action={removerAnexo.bind(null, a.id, caminhoDaPagina)}>
                  <button type="submit" className="text-xs text-muted-foreground hover:text-destructive">Remover</button>
                </form>
              </div>
              {url && mime.startsWith("image/") && (
                <a href={url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária */}
                  <img src={url} alt={a.nome_arquivo} className="max-h-80 w-auto rounded-lg border object-contain" />
                </a>
              )}
              {url && mime.startsWith("audio/") && (
                <div className="flex items-center gap-2">
                  <Music className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <audio controls preload="none" src={url} className="w-full" />
                </div>
              )}
              {url && mime === "application/pdf" && (
                <>
                  <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline-offset-4 hover:underline">
                    <FileText className="size-4" aria-hidden /> Abrir PDF
                  </a>
                  <iframe src={url} title={a.nome_arquivo} className="hidden h-96 w-full rounded-lg border md:block" />
                </>
              )}
              {url && !mime.startsWith("image/") && !mime.startsWith("audio/") && mime !== "application/pdf" && (
                <a href={url} target="_blank" rel="noreferrer" className="text-sm text-primary underline-offset-4 hover:underline">Abrir arquivo</a>
              )}
              {a.texto_extraido && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted-foreground">{mime.startsWith("audio/") ? "Transcrição" : "Texto extraído"}</summary>
                  <p className="mt-2 whitespace-pre-wrap">{a.texto_extraido}</p>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      {podeEnviar && <EnviarAnexo entidade={entidade} entidadeId={entidadeId} />}
    </section>
  );
}
