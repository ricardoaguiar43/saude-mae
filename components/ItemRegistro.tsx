import Link from "next/link";
import { Activity, CalendarCheck, FlaskConical, MessageCircle, Pill, Star, Stethoscope, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const ICONES_TIPO = {
  consulta: CalendarCheck, exame: FlaskConical, prescricao: Pill, ocorrencia: Activity,
  condicao: Stethoscope, medico: UserRound, mensagem: MessageCircle,
} as const;

const STATUS_VISIVEL = new Set(["agendada", "agendado", "cancelada", "cancelado", "encerrada", "resolvida"]);

export type DadosItem = {
  /** Tipo da linha do tempo: escolhe o ícone. */
  tipo: string;
  /** Texto pequeno à esquerda da primeira linha ("Consulta", "Exame"...). */
  rotulo: string;
  data?: string | null;
  titulo: string;
  status?: string | null;
  /** Linhas abaixo do título, em cinza. A última é cortada em duas linhas. */
  linhas?: (string | null | undefined)[];
  trecho?: string | null;
  via?: string | null;
  href?: string | null;
  destacarData?: boolean;
  /** Favorito: fundo cinza leve e estrela ao lado do título. */
  destaque?: boolean;
};

/** Item de lista no formato da linha do tempo: ícone, rótulo e data, título em destaque e linhas de apoio. */
export function ItemRegistro({ item, testId = "item-linha" }: { item: DadosItem; testId?: string }) {
  const Icone = ICONES_TIPO[item.tipo as keyof typeof ICONES_TIPO] ?? Activity;
  const linhas = (item.linhas ?? []).filter((l): l is string => !!l);

  const conteudo = (
    <div className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icone className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-xs text-muted-foreground">{item.rotulo}</span>
          {item.data && (
            <span
              data-testid="data"
              className={
                item.destacarData
                  ? "rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums"
                  : "text-xs text-muted-foreground tabular-nums"
              }
            >
              {item.data}
            </span>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {item.titulo}
          {item.destaque && <Star className="size-3.5 fill-amber-400 text-amber-500" aria-label="Favorita" />}
          {item.status && STATUS_VISIVEL.has(item.status) && <Badge variant="secondary">{item.status}</Badge>}
        </p>
        {linhas.map((l, i) => (
          <p key={i} className={i === linhas.length - 1 ? "line-clamp-2 text-sm text-muted-foreground" : "text-sm text-muted-foreground"}>
            {l}
          </p>
        ))}
        {item.trecho && (
          <p className="text-sm">
            <span className="text-muted-foreground">{item.via === "anexo" ? "No anexo: " : item.via === "mensagem" ? "Na mensagem: " : ""}</span>
            {item.trecho}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <li data-testid={testId} data-favorito={item.destaque || undefined} className={item.destaque ? "bg-muted/60" : undefined}>
      {item.href ? (
        <Link href={item.href} prefetch={false} className="block hover:bg-muted">
          {conteudo}
        </Link>
      ) : (
        conteudo
      )}
    </li>
  );
}

/** Lista de itens no formato da linha do tempo, com mensagem quando vazia. */
export function ListaItens({ itens, vazio, testId = "lista" }: { itens: DadosItem[]; vazio: string; testId?: string }) {
  if (itens.length === 0) {
    return <p className="rounded-xl border border-dashed bg-background p-6 text-center text-sm text-muted-foreground">{vazio}</p>;
  }
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-background" data-testid={testId}>
      {itens.map((i, n) => (
        <ItemRegistro key={`${i.href ?? i.titulo}-${n}`} item={i} />
      ))}
    </ul>
  );
}
