import Link from "next/link";
import { ArrowRightLeft, Plus } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { historicoRemedios, type ItemHistorico } from "@/lib/entidades/remedios";
import { dataLocal, formatarData } from "@/lib/formato";
import { cn } from "@/lib/utils";

export default async function RemediosPage({ searchParams }: PageProps<"/remedios">) {
  const { aba } = await searchParams;
  const historico = aba === "historico";
  const grupos = await historicoRemedios();
  const emUso = grupos.flatMap((g) => g.itens.filter((i) => !i.fim));
  // Os de uso contínuo primeiro; depois os que só se tomam em certas situações.
  const continuos = emUso.filter((p) => !p.condicao);
  const condicionais = emUso.filter((p) => p.condicao);

  const abas = [
    { href: "/remedios", rotulo: "Em uso", ativa: !historico },
    { href: "/remedios?aba=historico", rotulo: "Histórico", ativa: historico },
  ];

  return (
    <>
      <Cabecalho
        titulo="Remédios"
        voltar="/mais"
        acoes={
          <Link href="/prescricoes/novo" className={buttonVariants({ className: "h-10" })}>
            <Plus /> Novo
          </Link>
        }
      />
      <nav aria-label="Abas" className="mb-4 grid grid-cols-2 rounded-lg bg-muted p-1">
        {abas.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            aria-current={a.ativa ? "page" : undefined}
            className={cn(
              "flex h-10 items-center justify-center rounded-md text-sm font-medium text-muted-foreground",
              a.ativa && "bg-background text-foreground shadow-sm",
            )}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      {!historico && (
        emUso.length === 0 ? (
          <p className="rounded-xl border border-dashed bg-background p-6 text-center text-sm text-muted-foreground">Nenhum remédio em uso.</p>
        ) : (
          <div className="space-y-6">
            {continuos.length > 0 && (
              <ul className="space-y-3" data-testid="em-uso">
                {continuos.map((p) => <CartaoEmUso key={p.id} p={p} />)}
              </ul>
            )}
            {condicionais.length > 0 && (
              <section aria-labelledby="titulo-condicionais" className="space-y-3">
                <h2 id="titulo-condicionais" className="font-semibold">Só em certas situações</h2>
                <ul className="space-y-3" data-testid="em-uso-condicionais">
                  {condicionais.map((p) => <CartaoEmUso key={p.id} p={p} />)}
                </ul>
              </section>
            )}
          </div>
        )
      )}

      {historico && (
        <div className="space-y-5" data-testid="historico">
          {grupos.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma prescrição registrada.</p>}
          {grupos.map((g) => (
            <section key={g.medicamento} aria-label={g.medicamento} className="rounded-xl border bg-background">
              <h2 className="flex items-center gap-2 border-b px-4 py-3 font-semibold">
                {g.medicamento}
                {g.emUso && <Badge variant="secondary">em uso</Badge>}
              </h2>
              <ol className="divide-y">
                {g.itens.map((i) => (
                  <li key={i.id} data-testid="prescricao-historico">
                    <Link href={`/prescricoes/${i.id}`} className="block space-y-0.5 px-4 py-3 hover:bg-muted">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{i.dose ?? "dose não informada"}</span>
                        {i.posologia && <span className="text-sm text-muted-foreground">{i.posologia}</span>}
                        {i.condicao && <span className="text-sm text-muted-foreground">se: {i.condicao}</span>}
                        {!i.fim && <Badge>atual</Badge>}
                      </p>
                      <p className="text-sm">
                        {i.inicio ? formatarData(i.inicio, i.data_aproximada) : "início não informado"}
                        {" → "}
                        {i.fim ? formatarData(i.fim) : "em uso"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {[
                          i.medico && `por ${i.medico}`,
                          i.consulta_data && `na consulta de ${formatarData(dataLocal(i.consulta_data))}`,
                          i.substitui_id && "mudança de dose",
                          i.motivo,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function CartaoEmUso({ p }: { p: ItemHistorico }) {
  return (
    <li className="rounded-xl border bg-background p-4">
      <Link href={`/prescricoes/${p.id}`} className="block space-y-1">
        <p className="text-lg font-semibold">
          {p.medicamento} {p.dose && <span className="font-normal">{p.dose}</span>}
        </p>
        {p.posologia && <p>{p.posologia}</p>}
        {p.condicao && (
          <p className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">se</Badge>
            <span>{p.condicao}</span>
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {[p.inicio && `desde ${formatarData(p.inicio, p.data_aproximada)}`, p.medico].filter(Boolean).join(" · ")}
        </p>
      </Link>
      <Link href={`/prescricoes/${p.id}/alterar-dose`} className={buttonVariants({ variant: "outline", className: "mt-3 h-10" })}>
        <ArrowRightLeft /> Alterar dose
      </Link>
    </li>
  );
}
