import Link from "next/link";
import { Search } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ItemLinhaDoTempo } from "@/components/ItemLinhaDoTempo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TIPOS_LINHA, buscarTexto, paginaLinhaDoTempo, type Filtros } from "@/lib/entidades/linha-do-tempo";

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function LinhaDoTempoPage({ searchParams }: PageProps<"/linha-do-tempo">) {
  const sp = await searchParams;
  const tiposValidos = TIPOS_LINHA.map((t) => t.valor as string);
  const tipos = [sp.tipo].flat().filter((t): t is string => typeof t === "string" && tiposValidos.includes(t));
  const de = um(sp.de);
  const ate = um(sp.ate);
  const q = um(sp.q)?.trim().slice(0, 200) || null;
  const filtros: Filtros = {
    tipos,
    de: de && DATA.test(de) ? de : null,
    ate: ate && DATA.test(ate) ? ate : null,
    q,
  };
  const cursor = um(sp.cursor) ?? null;

  const { itens, proximo } = q ? { itens: await buscarTexto(filtros), proximo: null } : await paginaLinhaDoTempo(filtros, cursor);

  const filtrosAtivos = tipos.length > 0 || !!filtros.de || !!filtros.ate;
  const urlProxima = (() => {
    const u = new URLSearchParams();
    tipos.forEach((t) => u.append("tipo", t));
    if (filtros.de) u.set("de", filtros.de);
    if (filtros.ate) u.set("ate", filtros.ate);
    if (proximo) u.set("cursor", proximo);
    return `/linha-do-tempo?${u}`;
  })();

  return (
    <>
      <Cabecalho titulo="Linha do tempo" />
      <form action="/linha-do-tempo" method="get" role="search" className="mb-4 space-y-3">
        <div className="flex gap-2">
          <label htmlFor="busca" className="sr-only">Buscar</label>
          <Input id="busca" name="q" type="search" defaultValue={q ?? ""} placeholder="Buscar em tudo (inclui transcrições)" className="h-11 flex-1" />
          <Button type="submit" className="h-11" aria-label="Buscar">
            <Search />
          </Button>
        </div>
        <details open={filtrosAtivos} className="rounded-xl border bg-background">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
            Filtros{filtrosAtivos ? " (ativos)" : ""}
          </summary>
          <div className="space-y-4 border-t px-4 py-4">
            <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
              <legend className="mb-2 text-sm text-muted-foreground">Tipo</legend>
              {TIPOS_LINHA.map((t) => (
                <label key={t.valor} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="tipo" value={t.valor} defaultChecked={tipos.includes(t.valor)} className="size-5" />
                  {t.rotulo}
                </label>
              ))}
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-sm">
                <span className="text-muted-foreground">De</span>
                <Input type="date" name="de" defaultValue={filtros.de ?? ""} className="h-11" />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-muted-foreground">Até</span>
                <Input type="date" name="ate" defaultValue={filtros.ate ?? ""} className="h-11" />
              </label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="h-10">Aplicar</Button>
              <Link href="/linha-do-tempo" className={buttonVariants({ variant: "ghost", className: "h-10" })}>Limpar</Link>
            </div>
          </div>
        </details>
      </form>

      {q && (
        <p className="mb-2 text-sm text-muted-foreground" role="status">
          {itens.length === 0 ? `Nada encontrado para “${q}”.` : `${itens.length} resultado${itens.length > 1 ? "s" : ""} para “${q}”.`}
        </p>
      )}
      {!q && itens.length === 0 && (
        <p className="rounded-xl border border-dashed bg-background p-6 text-center text-sm text-muted-foreground">Nenhum registro neste filtro.</p>
      )}
      {itens.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-xl border bg-background" data-testid="linha-do-tempo">
          {itens.map((i) => (
            <ItemLinhaDoTempo key={`${i.tipo}-${i.id}`} item={i} />
          ))}
        </ul>
      )}
      {proximo && (
        <div className="mt-4 text-center">
          <Link href={urlProxima} className={buttonVariants({ variant: "outline", className: "h-11 px-6" })}>
            Ver mais antigos
          </Link>
        </div>
      )}
    </>
  );
}
