import Link from "next/link";
import { CalendarCheck, FlaskConical, Mic } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { ListaConsultas } from "@/components/ListaConsultas";
import { ListaPendencias } from "@/components/ListaPendencias";
import { Grupo, SECOES } from "@/components/Secoes";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { obterMembro } from "@/lib/auth/sessao";
import { criarPendenciaRapida } from "@/lib/entidades/acoes";
import { listarConsultas, listarPendencias, mapaMedicos } from "@/lib/entidades/dados";
import { TITULO_PENDENCIA } from "@/lib/entidades/pendencias";
import { dataLocal, formatarData, formatarDataHora, hojeLocal, inicioDoDiaSP } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

type Proximo = { tipo: "consulta" | "exame"; id: string; quando: string; ordem: string; titulo: string; detalhe: string | null };

/** Pendências no Início; as demais ficam em /pendencias, para o resto da tela não ir parar longe. */
const PENDENCIAS_NO_INICIO = 5;

export default async function InicioPage() {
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
  const ultima = todas.find((c) => c.status === "realizada"); // vêm da mais recente para a mais antiga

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
          <h2 id="proximos" className="text-lg font-semibold">Próximos (consultas e exames)</h2>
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

        <section aria-labelledby="ultima" className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ultima" className="text-lg font-semibold">Última consulta</h2>
            <Link href="/consultas" className="link text-sm">Ver todas</Link>
          </div>
          <ListaConsultas consultas={ultima ? [ultima] : []} vazio="Nenhuma consulta registrada." testId="ultima-consulta" />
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

        <nav aria-label="Seções">
          <Grupo itens={SECOES} />
        </nav>
      </div>
    </>
  );
}
