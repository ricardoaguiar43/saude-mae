import Link from "next/link";
import { Plus, SlidersHorizontal } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaConsultas, type TrechoBusca } from "@/components/ListaConsultas";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { dadosMedicos, listarConsultas } from "@/lib/entidades/dados";
import { buscarTexto } from "@/lib/entidades/linha-do-tempo";
import { compararMedicos } from "@/lib/entidades/ordem-medicos";

const UUID = /^[0-9a-f-]{36}$/i;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const SELECT = "h-11 w-full rounded-lg border bg-background px-3 text-sm";

export default async function ConsultasPage({ searchParams }: PageProps<"/consultas">) {
  const sp = await searchParams;
  const q = um(sp.q)?.trim().slice(0, 200) || null;
  const especialidade = um(sp.especialidade)?.trim() || null;
  const medicoId = um(sp.medico);
  const medico = medicoId && UUID.test(medicoId) ? medicoId : null;
  const favoritas = um(sp.favoritas) === "1";
  const filtroAtivo = !!(q || especialidade || medico || favoritas);

  const consultas = await listarConsultas();

  // Filtro das consultas: texto (inclusive nos anexos das consultas), especialidade e médico.
  const medicosConsultas = await dadosMedicos(consultas.map((c) => c.medico_id));
  const opcoesMedicos = [...medicosConsultas].sort((a, b) => compararMedicos(a[1], b[1]));
  const especialidades = [...new Set(opcoesMedicos.map(([, m]) => m.especialidade).filter((e): e is string => !!e))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  let trechos: Map<string, TrechoBusca> | undefined;
  if (q) {
    const achados = await buscarTexto({ tipos: ["consulta"], de: null, ate: null, q });
    trechos = new Map(achados.map((a) => [a.id, { trecho: a.trecho ?? null, via: a.via ?? null }]));
  }
  const filtradas = consultas.filter(
    (c) =>
      (!favoritas || c.favorito === true) &&
      (!medico || c.medico_id === medico) &&
      (!especialidade || medicosConsultas.get(c.medico_id as string)?.especialidade === especialidade) &&
      (!trechos || trechos.has(c.id)),
  );

  const agendadas = filtradas.filter((c) => c.status === "agendada").reverse(); // a próxima primeiro
  const demais = filtradas.filter((c) => c.status !== "agendada"); // a mais recente primeiro

  return (
    <>
      <Cabecalho
        titulo="Consultas"
        acoes={
          <Link href="/consultas/novo" className={buttonVariants({ className: "h-10" })}>
            <Plus /> Nova
          </Link>
        }
      />
      <div className="space-y-6">
        <div className="space-y-2">
          <details open={filtroAtivo} className="group">
            <summary className="ml-auto flex h-9 w-fit cursor-pointer list-none items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium hover:bg-muted [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-4" aria-hidden />
              Filtro{filtroAtivo ? " (ativo)" : ""}
            </summary>
            <form action="/consultas" method="get" role="search" aria-label="Filtrar consultas" className="mt-2 space-y-3 rounded-xl border bg-background p-4">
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
                <Link href="/consultas" className={buttonVariants({ variant: "ghost", className: "h-10" })}>Limpar</Link>
              </div>
            </form>
          </details>
          {filtroAtivo && (
            <p className="text-sm text-muted-foreground" role="status">
              {filtradas.length === 1 ? "1 consulta" : `${filtradas.length} consultas`}
            </p>
          )}
          {filtroAtivo && (
            <p className="text-sm text-muted-foreground" role="status">
              {filtradas.length === 1 ? "1 consulta" : `${filtradas.length} consultas`}
            </p>
          )}
        </div>
        {filtradas.length === 0 ? (
          <ListaConsultas consultas={[]} vazio={filtroAtivo ? "Nenhuma consulta neste filtro." : "Nenhuma consulta registrada."} />
        ) : (
          // um só contêiner com as duas listas, para "as consultas" terem um nome nos testes
          <div className="space-y-6" data-testid="consultas">
            {agendadas.length > 0 && (
              <section aria-label="Agendadas" className="space-y-2">
                <h2 className="text-sm font-semibold text-muted-foreground">Agendadas</h2>
                <ListaConsultas consultas={agendadas} medicos={medicosConsultas} trechos={trechos} vazio="" />
              </section>
            )}
            {demais.length > 0 && (
              <section aria-label="Realizadas" className="space-y-2">
                {agendadas.length > 0 && <h2 className="text-sm font-semibold text-muted-foreground">Realizadas</h2>}
                <ListaConsultas consultas={demais} medicos={medicosConsultas} trechos={trechos} vazio="" />
              </section>
            )}
          </div>
        )}
      </div>
    </>
  );
}
