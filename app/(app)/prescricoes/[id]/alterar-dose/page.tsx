import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Cabecalho } from "@/components/Cabecalho";
import { FormEntidade } from "@/components/FormEntidade";
import type { Campo } from "@/lib/entidades/campos";
import { alterarDose } from "@/lib/entidades/acoes-remedios";
import { obter, opcoesConsultas, opcoesMedicos } from "@/lib/entidades/dados";
import { hojeLocal } from "@/lib/formato";

const CAMPOS: Campo[] = [
  { nome: "nova_dose", rotulo: "Nova dose", tipo: "texto", obrigatorio: true, essencial: true, ajuda: "Ex.: 100 mg." },
  { nome: "posologia", rotulo: "Como tomar", tipo: "texto", essencial: true },
  { nome: "data", rotulo: "A partir de", tipo: "data", obrigatorio: true, essencial: true },
  { nome: "consulta_id", rotulo: "Consulta em que mudou", tipo: "consulta", essencial: true },
  { nome: "medico_id", rotulo: "Médico que mudou", tipo: "medico", essencial: true },
  { nome: "motivo", rotulo: "Motivo", tipo: "texto", essencial: true },
];

export default async function AlterarDosePage({ params }: PageProps<"/prescricoes/[id]/alterar-dose">) {
  const { id } = await params;
  const p = await obter("prescricoes", id);
  if (!p || p.excluido_em) notFound();
  if (p.fim) {
    // Já encerrada (por exemplo, logo depois de alterar a dose): mostra onde ver o resultado.
    return (
      <>
        <Cabecalho titulo="Alterar dose" voltar="/remedios" />
        <div role="status" className="space-y-3 rounded-xl border bg-background p-4">
          <p>Esta prescrição de {p.medicamento as string} já foi encerrada.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/remedios?aba=historico" className={buttonVariants({ className: "h-10" })}>Ver histórico</Link>
            <Link href={`/prescricoes/${id}`} className={buttonVariants({ variant: "outline", className: "h-10" })}>Ver prescrição</Link>
          </div>
        </div>
      </>
    );
  }
  const [medicos, consultas] = await Promise.all([opcoesMedicos(), opcoesConsultas()]);

  return (
    <>
      <Cabecalho
        titulo="Alterar dose"
        voltar="/remedios"
        subtitulo={`${p.medicamento as string}${p.dose ? ` — dose atual: ${p.dose as string}` : ""}`}
      />
      <p className="mb-4 text-sm text-muted-foreground">
        A prescrição atual é encerrada na data informada e uma nova é criada. As duas ficam no histórico.
      </p>
      <FormEntidade
        campos={CAMPOS}
        valores={{
          posologia: (p.posologia as string) ?? "",
          data: hojeLocal(),
          medico_id: (p.medico_id as string) ?? "",
        }}
        acao={alterarDose.bind(null, id)}
        medicos={medicos}
        consultas={consultas}
        temDataAproximada={false}
        rotuloSalvar="Alterar dose"
      />
    </>
  );
}
