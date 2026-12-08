import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Anexos } from "@/components/Anexos";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { Cabecalho } from "@/components/Cabecalho";
import { DetalheCampos } from "@/components/DetalheCampos";
import { HistoricoAlteracoes } from "@/components/HistoricoAlteracoes";
import { ListaRegistros } from "@/components/ListaRegistros";
import { Button, buttonVariants } from "@/components/ui/button";
import { obterMembro } from "@/lib/auth/sessao";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { excluirEntidade, restaurarEntidade } from "@/lib/entidades/acoes";
import { linhaDaLista, mapaMedicos, obter, opcoesConsultas, type Registro } from "@/lib/entidades/dados";
import { formatarDataHora } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function DetalhePage({ params, searchParams }: PageProps<"/[entidade]/[id]">) {
  const { entidade, id } = await params;
  if (!ehEntidade(entidade)) notFound();
  const [registro, membro] = await Promise.all([obter(entidade, id), obterMembro()]);
  if (!registro) notFound();
  const def = DEFS[entidade];
  const { aviso } = await searchParams;

  const [medicos, consultas] = await Promise.all([
    mapaMedicos([registro.medico_id, registro.medico_solicitante_id]),
    opcoesConsultas(),
  ]);
  const mapaConsultas = new Map(consultas.map((c) => [c.valor, c.rotulo]));

  const titulo = linhaDaLista(entidade, registro, medicos).titulo;
  const excluido = !!registro.excluido_em;

  // Registros relacionados, por tipo de entidade.
  const supabase = await criarClienteServidor();
  const relacionados = async (tabela: "consultas" | "exames" | "prescricoes", coluna: string, ordem: string) => {
    const { data, error } = await supabase
      .from(tabela)
      .select("*")
      .eq(coluna, id)
      .is("excluido_em", null)
      .order(ordem, { ascending: false, nullsFirst: false });
    if (error) throw error;
    return data as unknown as Registro[];
  };

  let prescricoesDaConsulta: Registro[] = [];
  let doMedico: { consultas: Registro[]; exames: Registro[]; prescricoes: Registro[] } | null = null;
  let cadeia: { anterior: Registro | null; seguinte: Registro | null } | null = null;

  if (entidade === "consultas") {
    prescricoesDaConsulta = await relacionados("prescricoes", "consulta_id", "criado_em");
  } else if (entidade === "medicos") {
    const [c, e, p] = await Promise.all([
      relacionados("consultas", "medico_id", "data_hora"),
      relacionados("exames", "medico_solicitante_id", "data"),
      relacionados("prescricoes", "medico_id", "inicio"),
    ]);
    doMedico = { consultas: c, exames: e, prescricoes: p };
  } else if (entidade === "prescricoes") {
    const [anterior, seguintes] = await Promise.all([
      registro.substitui_id ? obter("prescricoes", registro.substitui_id as string) : Promise.resolve(null),
      relacionados("prescricoes", "substitui_id", "inicio"),
    ]);
    cadeia = { anterior, seguinte: seguintes[0] ?? null };
  }
  const medicosRel = doMedico ? new Map([[id, String(registro.nome)]]) : medicos;

  return (
    <>
      <Cabecalho
        titulo={titulo}
        voltar={`/${entidade}`}
        subtitulo={def.singular}
        acoes={
          !excluido && (
            <Link href={`/${entidade}/${id}/editar`} className={buttonVariants({ variant: "outline", className: "h-10" })}>
              <Pencil /> Editar
            </Link>
          )
        }
      />
      <div className="space-y-6">
        {aviso === "prescricao" && (
          <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            A consulta foi salva, mas uma das prescrições não pôde ser gravada. Confira os remédios.
          </p>
        )}
        {excluido && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted px-4 py-3 text-sm">
            <span>Excluído em {formatarDataHora(registro.excluido_em)}.</span>
            {membro.papel === "admin" && (
              <form action={restaurarEntidade.bind(null, entidade, id)}>
                <Button type="submit" variant="outline" className="h-10">Restaurar</Button>
              </form>
            )}
          </div>
        )}

        <DetalheCampos campos={def.campos} registro={registro} medicos={medicos} consultas={mapaConsultas} />

        {entidade === "consultas" && prescricoesDaConsulta.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Prescrições desta consulta</h2>
            <ListaRegistros
              entidade="prescricoes"
              linhas={prescricoesDaConsulta.map((p) => linhaDaLista("prescricoes", p, medicos))}
              vazio=""
            />
          </section>
        )}

        {cadeia && (cadeia.anterior || cadeia.seguinte || (!registro.fim && !excluido)) && (
          <section className="space-y-2 rounded-xl border bg-background p-4 text-sm">
            {cadeia.anterior && (
              <p>
                Substituiu{" "}
                <Link href={`/prescricoes/${cadeia.anterior.id}`} className="text-primary underline-offset-4 hover:underline">
                  {[cadeia.anterior.medicamento, cadeia.anterior.dose].filter(Boolean).join(" ")}
                </Link>
              </p>
            )}
            {cadeia.seguinte && (
              <p>
                Substituída por{" "}
                <Link href={`/prescricoes/${cadeia.seguinte.id}`} className="text-primary underline-offset-4 hover:underline">
                  {[cadeia.seguinte.medicamento, cadeia.seguinte.dose].filter(Boolean).join(" ")}
                </Link>
              </p>
            )}
            {!registro.fim && !excluido && (
              <Link href={`/prescricoes/${id}/alterar-dose`} className={buttonVariants({ variant: "outline", className: "h-10" })}>
                Alterar dose
              </Link>
            )}
          </section>
        )}

        {doMedico && (
          <>
            {([
              ["consultas", "Consultas", doMedico.consultas],
              ["exames", "Exames pedidos", doMedico.exames],
              ["prescricoes", "Prescrições", doMedico.prescricoes],
            ] as const).map(([tabela, rotulo, lista]) => (
              <section key={tabela} aria-label={rotulo} className="space-y-3">
                <h2 className="text-lg font-semibold">{rotulo}</h2>
                <ListaRegistros
                  entidade={tabela}
                  linhas={lista.map((r) => linhaDaLista(tabela, r, medicosRel))}
                  vazio={`Nenhum registro em ${rotulo.toLowerCase()}.`}
                />
              </section>
            ))}
          </>
        )}

        <Anexos entidade={entidade} entidadeId={id} podeEnviar={!excluido} />
        <HistoricoAlteracoes tabela={entidade} registro={registro as never} campos={def.campos} />

        {!excluido && <BotaoExcluir acao={excluirEntidade.bind(null, entidade, id)} />}
      </div>
    </>
  );
}
