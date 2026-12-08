import { notFound } from "next/navigation";
import { Cabecalho } from "@/components/Cabecalho";
import { FormEntidade } from "@/components/FormEntidade";
import { PrescricoesDaConsulta } from "@/components/PrescricoesDaConsulta";
import { DEFS, ehEntidade } from "@/lib/entidades";
import { salvarEntidade } from "@/lib/entidades/acoes";
import { opcoesConsultas, opcoesMedicos, prescricoesEmUso } from "@/lib/entidades/dados";

export default async function NovoRegistroPage({ params, searchParams }: PageProps<"/[entidade]/novo">) {
  const { entidade } = await params;
  if (!ehEntidade(entidade)) notFound();
  const def = DEFS[entidade];
  const sp = await searchParams;

  const [medicos, consultas, emUso] = await Promise.all([
    opcoesMedicos(),
    opcoesConsultas(),
    entidade === "consultas" ? prescricoesEmUso() : Promise.resolve([]),
  ]);

  // Valores pré-preenchidos pela URL (ex.: /exames/novo?consulta_id=...).
  const valores: Record<string, string | boolean> = {};
  for (const c of def.campos) {
    const v = sp[c.nome];
    if (typeof v === "string") valores[c.nome] = v;
  }

  return (
    <>
      <Cabecalho titulo={def.novo} voltar={`/${entidade}`} />
      <FormEntidade
        campos={def.campos}
        valores={valores}
        acao={salvarEntidade.bind(null, entidade, null)}
        medicos={medicos}
        consultas={consultas}
        temDataAproximada={def.temDataAproximada}
      >
        {entidade === "consultas" && <PrescricoesDaConsulta emUso={emUso} />}
      </FormEntidade>
    </>
  );
}
