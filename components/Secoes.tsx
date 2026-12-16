import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** As seções do app, na ordem em que aparecem no Início e no Mais. */
export const SECOES = [
  { href: "/consultas", rotulo: "Consultas" },
  { href: "/exames", rotulo: "Exames" },
  { href: "/remedios", rotulo: "Remédios" },
  { href: "/medicos", rotulo: "Médicos" },
  { href: "/ocorrencias", rotulo: "Ocorrências" },
  { href: "/condicoes", rotulo: "Condições" },
  { href: "/pendencias", rotulo: "Pendências" },
];

/** Lista de atalhos: só os títulos, cada um levando à sua tela. */
export function Grupo({ itens }: { itens: { href: string; rotulo: string }[] }) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-background">
      {itens.map((i) => (
        <li key={i.href}>
          <Link href={i.href} className="flex h-14 items-center justify-between px-4 hover:bg-muted">
            {i.rotulo}
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
