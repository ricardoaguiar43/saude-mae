import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function Cabecalho({
  titulo,
  voltar,
  acoes,
  subtitulo,
}: {
  titulo: string;
  voltar?: string;
  acoes?: React.ReactNode;
  subtitulo?: React.ReactNode;
}) {
  return (
    <div className="mb-4 space-y-1">
      {voltar && (
        <Link href={voltar} className="-ml-1 inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden /> Voltar
        </Link>
      )}
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {acoes && <div className="flex shrink-0 gap-2">{acoes}</div>}
      </div>
      {subtitulo && <div className="text-sm text-muted-foreground">{subtitulo}</div>}
    </div>
  );
}
