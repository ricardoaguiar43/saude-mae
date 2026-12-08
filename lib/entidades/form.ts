import "server-only";
import { paraInputDataHora } from "@/lib/formato";
import type { Campo } from "./campos";

/** Converte um registro do banco para os valores iniciais do formulário. */
export function valoresDoRegistro(campos: Campo[], r: Record<string, unknown>): Record<string, string | boolean> {
  const v: Record<string, string | boolean> = { data_aproximada: r.data_aproximada === true };
  for (const c of campos) {
    const x = r[c.nome];
    if (x === null || x === undefined) v[c.nome] = "";
    else if (c.tipo === "dataHora") v[c.nome] = paraInputDataHora(x as string);
    else v[c.nome] = String(x);
  }
  return v;
}
