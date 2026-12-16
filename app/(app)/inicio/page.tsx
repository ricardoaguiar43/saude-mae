import Link from "next/link";
import { CalendarCheck, FlaskConical, Mic, SlidersHorizontal } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { ListaConsultas, type TrechoBusca } from "@/components/ListaConsultas";
import { ListaPendencias } from "@/components/ListaPendencias";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { obterMembro } from "@/lib/auth/sessao";
import { criarPendenciaRapida } from "@/lib/entidades/acoes";
import { dadosMedicos, listarConsultas, listarPendencias, mapaMedicos } from "@/lib/entidades/dados";
import { compararMedicos } from "@/lib/entidades/ordem-medicos";
import { TITULO_PENDENCIA } from "@/lib/entidades/pendencias";
import { buscarTexto } from "@/lib/entidades/linha-do-tempo";
import { dataLocal, formatarData, formatarDataHora, hojeLocal, inicioDoDiaSP } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

type Proximo = { tipo: "consulta" | "exame"; id: string; quando: string; ordem: string; titulo: string; detalhe: string | null };

const UUID = /^[0-9a-f-]{36}$/i;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const SELECT = "h-11 w-full rounded-lg border bg-background px-3 text-sm";
/** Pendências no Início; as demais ficam em /pendencias, para as consultas não irem parar longe. */
const PENDENCIAS_NO_INICIO = 5;

export default async function InicioPage({ searchParams }: PageProps<"/inicio">) {
  const sp = await searchParams;
  const q = um(sp.q)?.trim().slice(0, 200) || null;
  const especialidade = um(sp.especialidade)?.trim() || null;
  const medicoId = um(sp.medico);
  const medico = medicoId && UUID.test(medicoId) ? medicoId : null;
  const favoritas = um(sp.favoritas) === "1";
  const filtroAtivo = !!(q || especialidade || medico || favoritas);

  const membro = await obterMembro();
  const supabase = await criarClienteServidor();
  const hoje = hojeLocal();

  const [consultas, exames, todas, pendencias] = await Promise.all([
    supabase
      .from("consultas")
      .select("id, data_hora, motivo, local, medico_id")
      .eq("status", "agendada")
      .is("excluido_em", null)
      .gte("data_hora", inicioDoDiaSP(hoje))
      .order("data_hora")
      .limit(10),
    supabase
      .from("exames")
      .select("id, data, nome, laboratorio_local")
      .eq("status", "agendado")
      .is("excluido_em", null)
      .gte("data", hoje)
      .order("data")
      .limit(10),
    listarConsultas(),
    listarPendencias({ status: "aberta" }),
  ]);
  for (const r of [consultas, exames]) if (r.error) throw r.error;
  const realizadas = todas.filter((c) => c.status !== "agendada");

  // Filtro das consultas: texto (busca só em consultas, inclusive nos anexos delas), especialidade e médico.
  const medicosConsultas = await dadosMedicos(realizadas.map((c) => c.medico_id));
  const opcoesMedicos = [...medicosConsultas].sort((a, b) => compararMedicos(a[1], b[1]));
  const especialidades = [...new Set(opcoesMedicos.map(([, m]) => m.especialidade).filter((e): e is string => !!e))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  let trechos: Map<string, TrechoBusca> | undefined;
  if (q) {
    const achados = await buscarTexto({ tipos: ["consulta"], de: null, ate: null, q });
    trechos = new Map(achados.map((a) => [a.id, { trecho: a.trecho ?? null, via: a.via ?? null }]));
  }
  const filtradas = realizadas.filter(
    (c) =>
      (!favoritas || c.favorito === true) &&
      (!medico || c.medico_id === medico) &&
      (!especialidade || medicosConsultas.get(c.medico_id as string)?.especialidade === especialidade) &&
      (!trechos || trechos.has(c.id)),
  );

  const medicos = await mapaMedicos(consultas.data!.map((c) => c.medico_id));
  const proximos: Proximo[] = [
    ...consultas.data!.map((c) => ({
      tipo: "consulta" as const, id: c.id, quando: formatarDataHora(c.data_hora), ordem: c.data_hora,
      titulo: c.motivo || "Consulta",
      detalhe: [c.medico_id && medicos.get(c.medico_id), c.local].filter(Boolean).join(" · ") || null,
    })),
    ...exames.data!.map((e) => ({
      tipo: "exame" as const, id: e.id, quando: formatarData(e.data), ordem: inicioDoDiaSP(e.data),
      titulo: e.nome, detalhe: e.laboratorio_local,
    })),
  ].sort((a, b) => Date.parse(a.ordem) - Date.parse(b.ordem));

  return (
    <>
      <Cabecalho titulo="Início" subtitulo={`Olá, ${membro.nome ?? membro.email}.`} />
      <div className="space-y-6">
        <section aria-labelledby="proximos" className="space-y-2">
          <h2 id="proximos" className="text-lg font-semibold">Próximos</h2>
          {proximos.length === 0 ? (
            <p className="rounded-xl border border-dashed bg-background p-5 text-sm text-muted-foreground">Nenhuma consulta ou exame agendado.</p>
          ) : (
            <ul className="divide-y overflow-hidden rounded-xl border bg-background" data-testid="proximos">
              {proximos.map((p) => {
                const Icone = p.tipo === "consulta" ? CalendarCheck : FlaskConical;
                return (
                  <li key={p.id} className="flex items-center">
                    <Link href={`/${p.tipo === "consulta" ? "consultas" : "exames"}/${p.id}`} prefetch={false} className="flex flex-1 gap-3 px-4 py-3 hover:bg-muted">
                      <Icone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                      <div className="min-w-0">
                        <p className="font-semibold tabular-nums">{p.quando}</p>
                        <p>{p.titulo}</p>
                        {p.detalhe && <p className="text-sm text-muted-foreground">{p.detalhe}</p>}
                      </div>
                    </Link>
                    {p.tipo === "consulta" && dataLocal(p.ordem) === hoje && (
                      <Link
                        href={`/consultas/${p.id}?gravar=1`}
                        prefetch={false}
                        className={buttonVariants({ variant: "outline", className: "mr-3 h-10 shrink-0" })}
                      >
                        <Mic /> Gravar
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="pendencias" className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="pendencias" className="text-lg font-semibold">
              Pendências{pendencias.length > 0 && ` (${pendencias.length})`}
            </h2>
            <Link href="/pendencias" className="link text-sm">Ver todas</Link>
          </div>
          <form action={criarPendenciaRapida} className="flex gap-2">
            <Input
              name="titulo"
              required
              maxLength={TITULO_PENDENCIA}
              aria-label="Nova pendência"
              placeholder="Nova pendência…"
              autoComplete="off"
              className="h-11 bg-background"
            />
            <BotaoEnviar className="h-11 shrink-0">Adicionar</BotaoEnviar>
          </form>
          <ListaPendencias pendencias={pendencias.slice(0, PENDENCIAS_NO_INICIO)} vazio="Nenhuma pendência aberta." />
          {pendencias.length > PENDENCIAS_NO_INICIO && (
            <p className="text-sm">
              <Link href="/pendencias" className="link">Ver mais {pendencias.length - PENDENCIAS_NO_INICIO}</Link>
            </p>
          )}
        </section>

        <section aria-labelledby="consultas" className="relative space-y-2">
          {/* scroll-mt: o filtro volta para cá (#consultas) sem a barra fixa do topo cobrir o título */}
          <h2 id="consultas" className="scroll-mt-18 text-lg font-semibold md:scroll-mt-30">Consultas</h2>
          <details open={filtroAtivo} className="group">
            {/* o resumo fica à direita do título; o formulário abre abaixo dele */}
            <summary className="absolute top-0 right-0 flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-4" aria-hidden />
              Filtro{filtroAtivo ? " (ativo)" : ""}
            </summary>
            <form action="/inicio#consultas" method="get" role="search" aria-label="Filtrar consultas" className="mb-2 space-y-3 rounded-xl border bg-background p-4">
              <label className="block space-y-1 text-sm">
                <span className="text-muted-foreground">Buscar nas consultas</span>
                <Input name="q" type="search" defaultValue={q ?? ""} placeholder="Ex.: tosse, pressão, gelo" className="h-11" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-sm">
                  <span className="text-muted-foreground">Especialidade</span>
                  <select name="especialidade" defaultValue={especialidade ?? ""} className={SELECT}>
                    <option value="">Todas</option>
                    {especialidades.map((e) => (
                      <option key={e} value={e}>{e}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="text-muted-foreground">Médico</span>
                  <select name="medico" defaultValue={medico ?? ""} className={SELECT}>
                    <option value="">Todos</option>
                    {opcoesMedicos.map(([id, m]) => (
                      <option key={id} value={id}>{m.especialidade ? `${m.nome} — ${m.especialidade}` : m.nome}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="favoritas" value="1" defaultChecked={favoritas} className="size-4 accent-primary" />
                Mostrar apenas favoritos
              </label>
              <div className="flex gap-2">
                <Button type="submit" className="h-10">Aplicar</Button>
                <Link href="/inicio" className={buttonVariants({ variant: "ghost", className: "h-10" })}>Limpar</Link>
              </div>
            </form>
          </details>
          {filtroAtivo && (
            <p className="text-sm text-muted-foreground" role="status">
              {filtradas.length === 1 ? "1 consulta" : `${filtradas.length} consultas`}
            </p>
          )}
          <ListaConsultas
            consultas={filtradas}
            medicos={medicosConsultas}
            trechos={trechos}
            vazio={filtroAtivo ? "Nenhuma consulta neste filtro." : "Nenhuma consulta registrada."}
            testId="consultas"
          />
        </section>
      </div>
    </>
  );
}
