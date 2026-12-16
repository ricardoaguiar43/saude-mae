import { Cabecalho } from "@/components/Cabecalho";
import { Grupo, SECOES } from "@/components/Secoes";
import { obterMembro } from "@/lib/auth/sessao";

export default async function MaisPage() {
  const membro = await obterMembro();
  const conta = [
    ...(membro.papel === "admin" ? [{ href: "/familia", rotulo: "Família" }] : []),
    { href: "/preferencias", rotulo: "Preferências" },
    { href: "/ajuda", rotulo: "Ajuda" },
  ];

  return (
    <>
      <Cabecalho titulo="Mais" />
      <div className="space-y-6">
        <Grupo itens={SECOES} />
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
