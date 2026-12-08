import Link from "next/link";
import { Plus } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaRegistros } from "@/components/ListaRegistros";
import { buttonVariants } from "@/components/ui/button";
import { linhaDaLista, mapaMedicos, type Registro } from "@/lib/entidades/dados";
import { CATEGORIAS_EXAME, OPCOES_CATEGORIA } from "@/lib/entidades/exames";
import { criarClienteServidor } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export default async function ExamesPage({ searchParams }: PageProps<"/exames">) {
  const { categoria: cat } = await searchParams;
  const categoria = (CATEGORIAS_EXAME as readonly string[]).includes(cat as string) ? (cat as string) : null;

  const supabase = await criarClienteServidor();
  let q = supabase
    .from("exames")
    .select("*")
    .is("excluido_em", null)
    .order("data", { ascending: false })
    .order("criado_em", { ascending: false })
    .limit(500);
  if (categoria) q = q.eq("categoria", categoria);
  const { data, error } = await q;
  if (error) throw error;

  const registros = data as unknown as Registro[];
  const medicos = await mapaMedicos(registros.map((r) => r.medico_solicitante_id));
  const agendados = registros.filter((r) => r.status === "agendado").reverse(); // o próximo primeiro
  const feitos = registros.filter((r) => r.status !== "agendado"); // o mais recente primeiro
  const rotuloCat = OPCOES_CATEGORIA.find((o) => o.valor === categoria)?.rotulo.toLowerCase();

  const filtros = [{ valor: null, rotulo: "Todos" }, ...OPCOES_CATEGORIA.map((o) => ({ valor: o.valor, rotulo: o.rotulo }))];

  return (
    <>
      <Cabecalho
        titulo="Exames"
        voltar="/mais"
        acoes={
          <Link href={categoria ? `/exames/novo?categoria=${categoria}` : "/exames/novo"} className={buttonVariants({ className: "h-10" })}>
            <Plus /> Novo
          </Link>
        }
      />
      <nav aria-label="Filtrar por categoria" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {filtros.map((f) => {
          const ativo = f.valor === categoria;
          return (
            <Link
              key={f.rotulo}
              href={f.valor ? `/exames?categoria=${f.valor}` : "/exames"}
              aria-current={ativo ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center rounded-full border px-4 text-sm",
                ativo ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
              )}
            >
              {f.rotulo}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-6">
        {agendados.length > 0 && (
          <section aria-label="Agendados" className="space-y-2">
            <h2 className="text-sm font-semibold text-muted-foreground">Agendados</h2>
            <ListaRegistros entidade="exames" linhas={agendados.map((r) => linhaDaLista("exames", r, medicos))} vazio="" />
          </section>
        )}
        <section aria-label="Realizados" className="space-y-2">
          {agendados.length > 0 && <h2 className="text-sm font-semibold text-muted-foreground">Realizados</h2>}
          <ListaRegistros
            entidade="exames"
            linhas={feitos.map((r) => linhaDaLista("exames", r, medicos))}
            vazio={rotuloCat ? `Nenhum exame de ${rotuloCat}.` : "Nenhum exame registrado."}
            destacarPrimeiraData
          />
        </section>
      </div>
    </>
  );
}
