import { Star } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { alternarFavorito } from "@/lib/entidades/acoes";
import { cn } from "@/lib/utils";

/** Estrela no cabeçalho do detalhe: marca ou desmarca a consulta/o médico como favorito. */
export function BotaoFavorito({ entidade, id, favorito }: { entidade: "consultas" | "medicos"; id: string; favorito: boolean }) {
  return (
    <form action={alternarFavorito.bind(null, entidade, id, !favorito)}>
      <button
        type="submit"
        aria-pressed={favorito}
        aria-label={favorito ? "Desfavoritar" : "Favoritar"}
        title={favorito ? "Desfavoritar" : "Favoritar"}
        className={buttonVariants({ variant: "outline", className: "h-10 w-10 px-0" })}
      >
        <Star className={cn("size-5", favorito ? "fill-amber-400 text-amber-500" : "text-muted-foreground")} aria-hidden />
      </button>
    </form>
  );
}
