import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaRegistros } from "@/components/ListaRegistros";
import { buttonVariants } from "@/components/ui/button";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { listar } from "@/lib/entidades/dados";

export default async function ListaPage({ params }: PageProps<"/[entidade]">) {
  const { entidade } = await params;
  if (!ehEntidade(entidade)) notFound();
  const def = DEFS[entidade];
  const linhas = await listar(entidade);

  return (
    <>
      <Cabecalho
        titulo={def.plural}
        voltar="/mais"
        acoes={
          <Link href={`/${entidade}/novo`} className={buttonVariants({ className: "h-10" })}>
            <Plus /> {def.novo.split(" ")[0]}
          </Link>
        }
      />
      <ListaRegistros entidade={entidade} linhas={linhas} vazio={`Nenhum registro em ${def.plural.toLowerCase()}.`} />
    </>
  );
}
