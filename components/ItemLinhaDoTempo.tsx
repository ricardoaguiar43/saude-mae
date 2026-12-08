import Link from "next/link";
import { Activity, CalendarCheck, FlaskConical, MessageCircle, Pill, Stethoscope, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ROTA_DO_TIPO } from "@/lib/entidades";
import type { ItemLinha } from "@/lib/entidades/linha-do-tempo";
import { dataLocal, formatarData, formatarDataHora } from "@/lib/formato";

const ICONES = {
  consulta: CalendarCheck, exame: FlaskConical, prescricao: Pill, ocorrencia: Activity,
  condicao: Stethoscope, medico: UserRound, mensagem: MessageCircle,
} as const;

const ROTULOS: Record<string, string> = {
  consulta: "Consulta", exame: "Exame", prescricao: "Remédio", ocorrencia: "Ocorrência",
  condicao: "Condição", medico: "Médico", mensagem: "Mensagem do WhatsApp",
};

const STATUS_VISIVEL = new Set(["agendada", "agendado", "cancelada", "cancelado", "encerrada", "resolvida"]);

export function ItemLinhaDoTempo({ item }: { item: ItemLinha }) {
  const Icone = ICONES[item.tipo as keyof typeof ICONES] ?? Activity;
  const rota = ROTA_DO_TIPO[item.tipo];
  const data = item.data
    ? item.dia_inteiro || item.data_aproximada
      ? formatarData(dataLocal(item.data), item.data_aproximada)
      : formatarDataHora(item.data)
    : null;

  const conteudo = (
    <div className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icone className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-xs text-muted-foreground">{ROTULOS[item.tipo] ?? item.tipo}</span>
          {data && <span className="text-xs text-muted-foreground tabular-nums">{data}</span>}
        </div>
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {item.titulo}
          {item.status && STATUS_VISIVEL.has(item.status) && <Badge variant="secondary">{item.status}</Badge>}
        </p>
        {item.resumo && <p className="line-clamp-2 text-sm text-muted-foreground">{item.resumo}</p>}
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
    <li data-testid="item-linha">
      {rota ? (
        <Link href={`/${rota}/${item.id}`} prefetch={false} className="block hover:bg-muted">
          {conteudo}
        </Link>
      ) : (
        conteudo
      )}
    </li>
  );
}
