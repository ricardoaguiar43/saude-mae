import Link from "next/link";
import { CalendarCheck, FlaskConical } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaConsultas } from "@/components/ListaConsultas";
import { obterMembro } from "@/lib/auth/sessao";
import { listarConsultas, mapaMedicos } from "@/lib/entidades/dados";
import { formatarData, formatarDataHora, hojeLocal, inicioDoDiaSP } from "@/lib/formato";
import { criarClienteServidor } from "@/lib/supabase/server";

type Proximo = { tipo: "consulta" | "exame"; id: string; quando: string; ordem: string; titulo: string; detalhe: string | null };

export default async function InicioPage() {
  const membro = await obterMembro();
  const supabase = await criarClienteServidor();
  const hoje = hojeLocal();

  const [consultas, exames, todas] = await Promise.all([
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
  ]);
  for (const r of [consultas, exames]) if (r.error) throw r.error;
  const realizadas = todas.filter((c) => c.status !== "agendada");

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
                  <li key={p.id}>
                    <Link href={`/${p.tipo === "consulta" ? "consultas" : "exames"}/${p.id}`} prefetch={false} className="flex gap-3 px-4 py-3 hover:bg-muted">
                      <Icone className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                      <div className="min-w-0">
                        <p className="font-semibold tabular-nums">{p.quando}</p>
                        <p>{p.titulo}</p>
                        {p.detalhe && <p className="text-sm text-muted-foreground">{p.detalhe}</p>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="consultas" className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 id="consultas" className="text-lg font-semibold">Consultas</h2>
            <Link href="/linha-do-tempo" className="text-sm text-primary underline-offset-4 hover:underline">Pesquisar</Link>
          </div>
          <ListaConsultas consultas={realizadas} vazio="Nenhuma consulta registrada." testId="consultas" />
        </section>
      </div>
    </>
  );
}
