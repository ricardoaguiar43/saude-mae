import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";
import { ListaItens } from "@/components/ItemRegistro";
import { ListaRegistros } from "@/components/ListaRegistros";
import { buttonVariants } from "@/components/ui/button";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { itemDaLista, listar, listarRegistros } from "@/lib/entidades/dados";

export default async function ListaPage({ params }: PageProps<"/[entidade]">) {
  const { entidade } = await params;
  if (!ehEntidade(entidade)) notFound();
  const def = DEFS[entidade];
  const vazio = `Nenhum registro em ${def.plural.toLowerCase()}.`;

  // Condições e ocorrências usam o formato da linha do tempo; as demais, a lista simples.
  const conteudo =
    entidade === "condicoes" || entidade === "ocorrencias" ? (
      <ListaItens itens={(await listarRegistros(entidade)).map((r) => itemDaLista(entidade, r, new Map()))} vazio={vazio} />
    ) : (
      <ListaRegistros entidade={entidade} linhas={await listar(entidade)} vazio={vazio} />
    );

  return (
    <>
      <Cabecalho
        titulo={def.plural}
        voltar={entidade === "medicos" ? undefined : "/mais"}
        acoes={
          <Link href={`/${entidade}/novo`} className={buttonVariants({ className: "h-10" })}>
            <Plus /> {def.novo.split(" ")[0]}
          </Link>
        }
      />
      {conteudo}
    </>
  );
}
