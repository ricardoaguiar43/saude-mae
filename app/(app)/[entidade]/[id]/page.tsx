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

  // Prescrições ligadas à consulta (fluxo "registrar consulta").
  let prescricoesDaConsulta: Registro[] = [];
  if (entidade === "consultas") {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("prescricoes")
      .select("*")
      .eq("consulta_id", id)
      .is("excluido_em", null)
      .order("criado_em");
    if (error) throw error;
    prescricoesDaConsulta = data as unknown as Registro[];
  }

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

        <Anexos entidade={entidade} entidadeId={id} podeEnviar={!excluido} />
        <HistoricoAlteracoes tabela={entidade} registro={registro as never} campos={def.campos} />

        {!excluido && <BotaoExcluir acao={excluirEntidade.bind(null, entidade, id)} />}
      </div>
    </>
  );
}
