"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FlaskConical, Home, Menu, Pill, Plus, Search, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";

const ITENS: { href: string; rotulo: string; icone: typeof Home; destaque?: boolean; tambem?: string[] }[] = [
  { href: "/inicio", rotulo: "Início", icone: Home, tambem: ["/consultas"] },
  { href: "/medicos", rotulo: "Médico", icone: Stethoscope },
  { href: "/exames", rotulo: "Exame", icone: FlaskConical },
  { href: "/novo", rotulo: "Novo", icone: Plus, destaque: true },
  { href: "/remedios", rotulo: "Remédio", icone: Pill, tambem: ["/prescricoes"] },
  { href: "/linha-do-tempo", rotulo: "Buscar", icone: Search },
  { href: "/mais", rotulo: "Mais", icone: Menu, tambem: ["/pendencias", "/condicoes", "/ocorrencias", "/familia", "/preferencias", "/ajuda"] },
];

export function BottomNav() {
  const caminho = usePathname();
  const ativo = (href: string, tambem: string[] = []) => [href, ...tambem].some((p) => caminho.startsWith(p));

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:bg-transparent md:pb-0"
    >
      <ul className="mx-auto flex max-w-3xl items-stretch justify-around md:justify-start md:gap-1 md:px-4">
        {ITENS.map(({ href, rotulo, icone: Icone, destaque, tambem }) => (
          <li key={href} className="flex-1 md:flex-none">
            <Link
              href={href}
              aria-current={ativo(href, tambem) ? "page" : undefined}
              className={cn(
                "flex h-16 flex-col items-center justify-center gap-0.5 text-center text-[11px] leading-tight font-medium text-muted-foreground md:h-12 md:flex-row md:gap-2 md:rounded-md md:px-3 md:text-sm",
                ativo(href, tambem) && "text-primary",
                "hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-9 items-center justify-center md:size-auto",
                  destaque && "rounded-full bg-primary text-primary-foreground md:size-auto md:bg-transparent md:text-inherit",
                )}
              >
                <Icone className="size-5 md:size-4" aria-hidden />
              </span>
              {rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
