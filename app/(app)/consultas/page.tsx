import Link from "next/link";
import { Plus } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaConsultas } from "@/components/ListaConsultas";
import { buttonVariants } from "@/components/ui/button";
import { listarConsultas } from "@/lib/entidades/dados";

export default async function ConsultasPage() {
  const consultas = await listarConsultas();
  const agendadas = consultas.filter((c) => c.status === "agendada").reverse(); // a próxima primeiro
  const demais = consultas.filter((c) => c.status !== "agendada"); // a mais recente primeiro

  return (
    <>
      <Cabecalho
        titulo="Consultas"
        voltar="/mais"
        acoes={
          <Link href="/consultas/novo" className={buttonVariants({ className: "h-10" })}>
            <Plus /> Nova
          </Link>
        }
      />
      <div className="space-y-6">
        {agendadas.length > 0 && (
          <section aria-label="Agendadas" className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">Agendadas</h2>
            <ListaConsultas consultas={agendadas} vazio="" />
          </section>
        )}
        <section aria-label="Realizadas" className="space-y-2">
          {agendadas.length > 0 && <h2 className="text-sm font-semibold text-muted-foreground">Realizadas</h2>}
          <ListaConsultas consultas={demais} vazio="Nenhuma consulta registrada." />
        </section>
      </div>
    </>
  );
}
