import Link from "next/link";
import { Activity, CalendarCheck, FlaskConical, Mic, Pill, Stethoscope, UserRound } from "lucide-react";
import { Cabecalho } from "@/components/Cabecalho";

const OPCOES = [
  { href: "/consultas/novo", rotulo: "Consulta", desc: "Realizada ou agendada", icone: CalendarCheck },
  { href: "/consultas/novo?agora=1", rotulo: "Consulta agora", desc: "Começa agora: gravar e fotografar", icone: Mic },
  { href: "/exames/novo", rotulo: "Exame", desc: "Resultado ou agendamento", icone: FlaskConical },
  { href: "/prescricoes/novo", rotulo: "Remédio", desc: "Nova prescrição", icone: Pill },
  { href: "/ocorrencias/novo", rotulo: "Ocorrência", desc: "Queda, sintoma, internação…", icone: Activity },
  { href: "/condicoes/novo", rotulo: "Condição", desc: "Diagnóstico ou alergia", icone: Stethoscope },
  { href: "/medicos/novo", rotulo: "Médico", desc: "Cadastrar profissional", icone: UserRound },
];

export default function NovoPage() {
  return (
    <>
      <Cabecalho titulo="Novo registro" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {OPCOES.map(({ href, rotulo, desc, icone: Icone }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex h-full flex-col gap-2 rounded-xl border bg-background p-4 transition-colors hover:bg-muted"
            >
              <Icone className="size-6 text-primary" aria-hidden />
              <span className="font-medium">{rotulo}</span>
              <span className="text-xs text-muted-foreground">{desc}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
