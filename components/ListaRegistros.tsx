import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { LinhaLista } from "@/lib/entidades/dados";

export function ListaRegistros({
  entidade,
  linhas,
  vazio,
  destacarPrimeiraData = false,
}: {
  entidade: string;
  linhas: LinhaLista[];
  vazio: string;
  destacarPrimeiraData?: boolean;
}) {
  if (linhas.length === 0) {
    return <p className="rounded-xl border border-dashed bg-background p-6 text-center text-sm text-muted-foreground">{vazio}</p>;
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-background" data-testid="lista">
      {linhas.map((l, i) => (
        <li key={l.id}>
          {/* sem prefetch: listas longas disparariam uma renderização de detalhe por item */}
          <Link href={`/${entidade}/${l.id}`} prefetch={false} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{l.titulo}</span>
                {l.selo && <Badge variant="secondary">{l.selo}</Badge>}
              </div>
              {l.subtitulo && <p className="truncate text-sm text-muted-foreground">{l.subtitulo}</p>}
            </div>
            {l.data && (
              <span
                className={
                  destacarPrimeiraData && i === 0
                    ? "shrink-0 rounded-md bg-primary px-2 py-1 text-sm font-semibold text-primary-foreground"
                    : "shrink-0 text-sm text-muted-foreground tabular-nums"
                }
                data-testid="data"
              >
                {l.data}
              </span>
            )}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
