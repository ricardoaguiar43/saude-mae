import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { FormEntidade } from "@/components/FormEntidade";
import { PrescricoesDaConsulta } from "@/components/PrescricoesDaConsulta";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { salvarEntidade } from "@/lib/entidades/acoes";
import { obter, opcoesConsultas, opcoesMedicos, prescricoesEmUso } from "@/lib/entidades/dados";
import { valoresDoRegistro } from "@/lib/entidades/form";

export default async function EditarPage({ params }: PageProps<"/[entidade]/[id]/editar">) {
  const { entidade, id } = await params;
  if (!ehEntidade(entidade)) notFound();
  const registro = await obter(entidade, id);
  if (!registro || registro.excluido_em) notFound();
  const def = DEFS[entidade];

  const [medicos, consultas, emUso] = await Promise.all([
    opcoesMedicos(),
    opcoesConsultas(),
    entidade === "consultas" ? prescricoesEmUso() : Promise.resolve([]),
  ]);

  return (
    <>
      <Cabecalho titulo={`Editar ${def.singular.toLowerCase()}`} voltar={`/${entidade}/${id}`} />
      <FormEntidade
        campos={def.campos}
        valores={valoresDoRegistro(def.campos, registro)}
        acao={salvarEntidade.bind(null, entidade, id)}
        medicos={medicos}
        consultas={consultas.filter((c) => c.valor !== id)}
        temDataAproximada={def.temDataAproximada}
      >
        {entidade === "consultas" && <PrescricoesDaConsulta emUso={emUso} />}
      </FormEntidade>
    </>
  );
}
