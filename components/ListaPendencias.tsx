import Link from "next/link";
import { Circle, CircleCheck } from "lucide-react";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { alternarPendencia } from "@/lib/entidades/acoes";
import type { Pendencia } from "@/lib/entidades/dados";
import { formatarData, hojeLocal } from "@/lib/formato";
import { cn } from "@/lib/utils";

function situacaoDoPrazo(p: Pendencia, hoje: string): { texto: string; alerta: boolean } | null {
  if (p.status === "resolvida") return { texto: `resolvida em ${formatarData(p.resolvida_em)}`, alerta: false };
  if (!p.prazo) return null;
  if (p.prazo < hoje) return { texto: `venceu em ${formatarData(p.prazo)}`, alerta: true };
  if (p.prazo === hoje) return { texto: "vence hoje", alerta: true };
  return { texto: `até ${formatarData(p.prazo)}`, alerta: false };
}

/** Pendências com o círculo que resolve (ou reabre), o médico e o prazo. */
export function ListaPendencias({
  pendencias,
  vazio,
  testId = "pendencias",
}: {
  pendencias: Pendencia[];
  vazio: string;
  testId?: string;
}) {
  if (pendencias.length === 0) {
    return <p className="rounded-xl border border-dashed bg-background p-5 text-sm text-muted-foreground">{vazio}</p>;
  }
  const hoje = hojeLocal();
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-background" data-testid={testId}>
      {pendencias.map((p) => {
        const aberta = p.status === "aberta";
        const Icone = aberta ? Circle : CircleCheck;
        const prazo = situacaoDoPrazo(p, hoje);
        return (
          <li key={p.id} className="flex items-start">
            <form action={alternarPendencia.bind(null, p.id, aberta)}>
              <BotaoEnviar
                variant="ghost"
                aria-label={`${aberta ? "Resolver" : "Reabrir"}: ${p.titulo}`}
                title={aberta ? "Marcar como resolvida" : "Reabrir"}
                className="h-12 w-12 px-0"
              >
                <Icone className={cn("size-5", aberta ? "text-muted-foreground" : "text-primary")} aria-hidden />
              </BotaoEnviar>
            </form>
            <Link href={`/pendencias/${p.id}`} prefetch={false} className="min-w-0 flex-1 py-3 pr-4 hover:bg-muted">
              <p className={cn("font-medium break-words", !aberta && "text-muted-foreground")}>{p.titulo}</p>
              {(p.medico || prazo) && (
                <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                  {p.medico && <span>{p.medico}</span>}
                  {prazo && <span className={cn("tabular-nums", prazo.alerta && "font-semibold text-destructive")}>{prazo.texto}</span>}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
