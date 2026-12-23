import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { Campo } from "@/lib/entidades/campos";
import { enderecos } from "@/lib/entidades/enderecos";
import { ligarConsultas, type ConsultaDia, type ExameDia, type VacinaDia } from "@/lib/entidades/links-consulta";
import { formatarData, formatarDataHora } from "@/lib/formato";
import { linksDeMapa } from "@/lib/mapas";

const DATAS_APROXIMAVEIS = new Set(["data", "inicio", "desde"]);

export function DetalheCampos({
  campos,
  registro,
  medicos,
  consultas,
  consultasDia = [],
  vacinasDia = [],
  examesDia = [],
  dataRef = null,
}: {
  campos: Campo[];
  registro: Record<string, unknown>;
  medicos: Map<string, string>;
  consultas: Map<string, string>;
  /** Consultas por dia, para ligar menções como "consulta de 20/07" nos textos. */
  consultasDia?: ConsultaDia[];
  /** Vacinas por dia, para ligar menções como "vacina de 05/08". */
  vacinasDia?: VacinaDia[];
  /** Exames por dia, para ligar menções como "tomografia de 10/03". */
  examesDia?: ExameDia[];
  /** Data do próprio registro (AAAA-MM-DD): resolve o ano das menções sem ano. */
  dataRef?: string | null;
}) {
  const aproximada = registro.data_aproximada === true;
  const comLinks = (texto: string) =>
    ligarConsultas(texto, consultasDia, dataRef, registro.id as string, vacinasDia, examesDia).map((t, i) =>
      t.href ? (
        <Link key={i} href={t.href} className="link">
          {t.texto}
        </Link>
      ) : (
        t.texto
      ),
    );
  const itens = campos
    .map((c) => {
      const v = registro[c.nome];
      if (v === null || v === undefined || v === "") return null;
      let valor: React.ReactNode = String(v);
      switch (c.tipo) {
        case "data":
          valor = formatarData(v as string, aproximada && DATAS_APROXIMAVEIS.has(c.nome));
          break;
        case "dataHora":
          valor = formatarDataHora(v as string, aproximada);
          break;
        case "select":
          valor = c.opcoes?.find((o) => o.valor === v)?.rotulo ?? String(v);
          break;
        case "medico":
          valor = (
            <Link href={`/medicos/${v}`} className="link">
              {medicos.get(v as string) ?? "médico"}
            </Link>
          );
          break;
        case "consulta":
          valor = (
            <Link href={`/consultas/${v}`} className="link">
              {consultas.get(v as string) ?? "consulta"}
            </Link>
          );
          break;
        case "textoLongo":
          valor = <span className="whitespace-pre-wrap">{comLinks(String(v))}</span>;
          break;
        case "texto":
          if (c.nome === "motivo") valor = comLinks(String(v));
          break;
      }
      if (c.mapa) valor = <Enderecos texto={String(v)} />;
      return { rotulo: c.rotulo, valor, nome: c.nome };
    })
    .filter((x) => x !== null);

  return (
    <dl className="divide-y rounded-xl border bg-background">
      {itens.map((i) => (
        <div key={i.nome} className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr]" data-campo={i.nome}>
          <dt className="text-sm text-muted-foreground">{i.rotulo}</dt>
          <dd>{i.valor}</dd>
        </div>
      ))}
      {aproximada && (
        <div className="px-4 py-3 text-sm text-muted-foreground">Data aproximada.</div>
      )}
    </dl>
  );
}

/** Um endereço por linha, cada um com os links para o app de direção. */
function Enderecos({ texto }: { texto: string }) {
  return (
    <span className="block space-y-3">
      {enderecos(texto).map((endereco) => {
        const links = linksDeMapa(endereco);
        return (
          <span key={endereco} className="block">
            {endereco}
            {links.length > 0 && (
              <span className="mt-2 flex flex-wrap gap-2">
                {links.map((l) => {
                  const Icone = l.rotulo === "Waze" ? Navigation : MapPin;
                  return (
                    <a key={l.rotulo} href={l.url} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "secondary", className: "h-10" })}>
                      <Icone aria-hidden /> {l.rotulo}
                    </a>
                  );
                })}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
