import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { obterMembro } from "@/lib/auth/sessao";

function Grupo({ itens }: { itens: { href: string; rotulo: string }[] }) {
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

export default async function MaisPage() {
  const membro = await obterMembro();
  const listas = [
    { href: "/consultas", rotulo: "Consultas" },
    { href: "/exames", rotulo: "Exames" },
    { href: "/remedios", rotulo: "Remédios" },
    { href: "/condicoes", rotulo: "Condições" },
    { href: "/ocorrencias", rotulo: "Ocorrências" },
  ];
  const conta = [
    ...(membro.papel === "admin" ? [{ href: "/familia", rotulo: "Família" }] : []),
    { href: "/preferencias", rotulo: "Preferências" },
    { href: "/ajuda", rotulo: "Ajuda" },
  ];


  return (
    <>
      <Cabecalho titulo="Mais" />
      <div className="space-y-6">
        <Grupo itens={listas} />
        <Grupo itens={conta} />
        <div className="rounded-xl border bg-background px-4 py-3 text-sm">
          <p>Aplicativo para controle da medicação:</p>
          <a href="https://alerta-mae.web.app/" target="_blank" rel="noopener noreferrer" className="link break-all">
            https://alerta-mae.web.app/
          </a>
        </div>
        <form action="/auth/sair" method="post">
          <button type="submit" className="h-12 w-full rounded-xl border bg-background text-destructive hover:bg-muted">
            Sair
          </button>
        </form>
        <p className="text-center text-xs text-muted-foreground">Conectado como {membro.email}</p>
      </div>
    </>
  );
}
