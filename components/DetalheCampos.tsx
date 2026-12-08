import Link from "next/link";
import type { Campo } from "@/lib/entidades/campos";
import { formatarData, formatarDataHora } from "@/lib/formato";

export function DetalheCampos({
  campos,
  registro,
  medicos,
  consultas,
}: {
  campos: Campo[];
  registro: Record<string, unknown>;
  medicos: Map<string, string>;
  consultas: Map<string, string>;
}) {
  const aproximada = registro.data_aproximada === true;
  const itens = campos
    .map((c) => {
      const v = registro[c.nome];
      if (v === null || v === undefined || v === "") return null;
      let valor: React.ReactNode = String(v);
      switch (c.tipo) {
        case "data":
          valor = formatarData(v as string, aproximada && (c.nome === "data" || c.nome === "inicio"));
          break;
        case "dataHora":
          valor = formatarDataHora(v as string, aproximada);
          break;
        case "select":
          valor = c.opcoes?.find((o) => o.valor === v)?.rotulo ?? String(v);
          break;
        case "medico":
          valor = (
            <Link href={`/medicos/${v}`} className="text-primary underline-offset-4 hover:underline">
              {medicos.get(v as string) ?? "médico"}
            </Link>
          );
          break;
        case "consulta":
          valor = (
            <Link href={`/consultas/${v}`} className="text-primary underline-offset-4 hover:underline">
              {consultas.get(v as string) ?? "consulta"}
            </Link>
          );
          break;
        case "textoLongo":
          valor = <span className="whitespace-pre-wrap">{String(v)}</span>;
          break;
      }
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
