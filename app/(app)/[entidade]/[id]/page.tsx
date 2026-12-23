import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Anexos } from "@/components/Anexos";
import { BotaoExcluir } from "@/components/BotaoExcluir";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { BotaoFavorito } from "@/components/BotaoFavorito";
import { Cabecalho } from "@/components/Cabecalho";
import { DetalheCampos } from "@/components/DetalheCampos";
import { DuranteConsulta } from "@/components/DuranteConsulta";
import { HistoricoAlteracoes } from "@/components/HistoricoAlteracoes";
import { ListaItens } from "@/components/ItemRegistro";
import { ListaConsultas } from "@/components/ListaConsultas";
import { ListaPendencias } from "@/components/ListaPendencias";
import { ListaRegistros } from "@/components/ListaRegistros";
import { Button, buttonVariants } from "@/components/ui/button";
import { obterMembro } from "@/lib/auth/sessao";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { alternarPendencia, excluirEntidade, restaurarEntidade } from "@/lib/entidades/acoes";
import {
  consultasParaDetalhe, itemDaLista, linhaDaLista, listarPendencias, mapaMedicos, obter, type Registro,
} from "@/lib/entidades/dados";
import { dataLocal, formatarData, formatarDataHora, hojeLocal } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

export default async function DetalhePage({ params, searchParams }: PageProps<"/[entidade]/[id]">) {
  const { entidade, id } = await params;
  if (!ehEntidade(entidade)) notFound();
  const [registro, membro] = await Promise.all([obter(entidade, id), obterMembro()]);
  if (!registro) notFound();
  const def = DEFS[entidade];
  const { aviso, gravar } = await searchParams;

  const [medicos, consultas] = await Promise.all([
    mapaMedicos([registro.medico_id, registro.medico_solicitante_id]),
    consultasParaDetalhe(),
  ]);
  // Data do próprio registro: resolve o ano de menções como "consulta de 29/07".
  const dataRef =
    ((registro.data ?? registro.inicio ?? registro.desde) as string | null | undefined)?.slice(0, 10) ??
    (registro.data_hora ? dataLocal(registro.data_hora as string) : null) ??
    (entidade === "pendencias" ? dataLocal(registro.criado_em as string) : null);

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
  let examesDaConsulta: Registro[] = [];
  let doMedico: { consultas: Registro[]; exames: Registro[]; prescricoes: Registro[] } | null = null;
  let cadeia: { anterior: Registro | null; seguinte: Registro | null } | null = null;

  if (entidade === "consultas") {
    [prescricoesDaConsulta, examesDaConsulta] = await Promise.all([
      relacionados("prescricoes", "consulta_id", "criado_em"),
      relacionados("exames", "consulta_id", "data"),
    ]);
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

  // Gravar e fotografar: no topo quando é a consulta de hoje ainda agendada ou logo depois de criada (?gravar=1).
  const durante = entidade === "consultas" && !excluido;
  const duranteNoTopo =
    durante && (gravar === "1" || (registro.status === "agendada" && dataLocal(registro.data_hora as string) === hojeLocal()));
  const blocoDurante = durante && <DuranteConsulta consultaId={id} titulo={titulo} destaque={duranteNoTopo} />;

  // Pendências abertas na consulta (as dela e as do médico) e na ficha do médico. Na consulta agendada ou de hoje,
  // vão para o alto: é o que há para perguntar.
  const medicoDaPendencia = entidade === "medicos" ? id : ((registro.medico_id as string | null) ?? null);
  const pendencias =
    (entidade === "consultas" || entidade === "medicos") && !excluido
      ? await listarPendencias({
          status: "aberta",
          medicoId: medicoDaPendencia,
          consultaId: entidade === "consultas" ? id : null,
        })
      : null;
  const pendenciasNoTopo = entidade === "consultas" && (duranteNoTopo || registro.status === "agendada");
  const prefill = new URLSearchParams({
    ...(entidade === "consultas" && { consulta_id: id }),
    ...(medicoDaPendencia && { medico_id: medicoDaPendencia }),
  });
  const blocoPendencias = pendencias && (
    <section aria-label="Pendências" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Pendências</h2>
        <Link href={`/pendencias/novo?${prefill}`} className={buttonVariants({ variant: "outline", className: "h-10" })}>
          Adicionar pendência
        </Link>
      </div>
      <ListaPendencias pendencias={pendencias} vazio="Nenhuma pendência aberta." />
    </section>
  );

  return (
    <>
      <Cabecalho
        titulo={titulo}
        voltar={`/${entidade}`}
        subtitulo={
          registro.resolvida_em ? `${def.singular} resolvida em ${formatarData(registro.resolvida_em as string)}` : def.singular
        }
        acoes={
          !excluido && (
            <>
              {entidade === "pendencias" && (
                <form action={alternarPendencia.bind(null, id, registro.status === "aberta")}>
                  <BotaoEnviar className="h-10">{registro.status === "aberta" ? "Resolver" : "Reabrir"}</BotaoEnviar>
                </form>
              )}
              {(entidade === "consultas" || entidade === "medicos") && (
                <BotaoFavorito entidade={entidade} id={id} favorito={registro.favorito === true} />
              )}
              <Link href={`/${entidade}/${id}/editar`} className={buttonVariants({ variant: "outline", className: "h-10" })}>
                <Pencil /> Editar
              </Link>
            </>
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

        {duranteNoTopo && blocoDurante}
        {pendenciasNoTopo && blocoPendencias}

        <DetalheCampos campos={def.campos} registro={registro} medicos={medicos} consultas={consultas.rotulos} consultasDia={consultas.dias} vacinasDia={consultas.vacinas} examesDia={consultas.exames} dataRef={dataRef} />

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

        {entidade === "consultas" && examesDaConsulta.length > 0 && (
          <section aria-label="Exames desta consulta" className="space-y-3">
            <h2 className="text-lg font-semibold">Exames desta consulta</h2>
            <ListaItens itens={examesDaConsulta.map((e) => itemDaLista("exames", e, new Map()))} vazio="" testId="exames-da-consulta" />
          </section>
        )}

        {entidade === "consultas" && !pendenciasNoTopo && blocoPendencias}

        {cadeia && (cadeia.anterior || cadeia.seguinte || (!registro.fim && !excluido)) && (
          <section className="space-y-2 rounded-xl border bg-background p-4 text-sm">
            {cadeia.anterior && (
              <p>
                Substituiu{" "}
                <Link href={`/prescricoes/${cadeia.anterior.id}`} className="link">
                  {[cadeia.anterior.medicamento, cadeia.anterior.dose].filter(Boolean).join(" ")}
                </Link>
              </p>
            )}
            {cadeia.seguinte && (
              <p>
                Substituída por{" "}
                <Link href={`/prescricoes/${cadeia.seguinte.id}`} className="link">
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
            {blocoPendencias}
            <section aria-label="Consultas" className="space-y-3">
              <h2 className="text-lg font-semibold">Consultas</h2>
              <ListaConsultas consultas={doMedico.consultas} vazio="Nenhum registro em consultas." />
            </section>
            {([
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

        {!duranteNoTopo && blocoDurante}
        <Anexos entidade={entidade} entidadeId={id} podeEnviar={!excluido} />
        <HistoricoAlteracoes tabela={entidade} registro={registro as never} campos={def.campos} />

        {!excluido && <BotaoExcluir acao={excluirEntidade.bind(null, entidade, id)} />}
      </div>
    </>
  );
}
