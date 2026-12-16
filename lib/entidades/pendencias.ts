import { z } from "zod";
import type { DefEntidade, Opcao } from "./campos";
import { dataOpcional, enumPadrao, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

export const STATUS_PENDENCIA = ["aberta", "resolvida"] as const;

export const OPCOES_STATUS_PENDENCIA: Opcao[] = [
  { valor: "aberta", rotulo: "Aberta" },
  { valor: "resolvida", rotulo: "Resolvida" },
];

export const TITULO_PENDENCIA = 200;

export const pendenciaSchema = z.object({
  titulo: textoObrigatorio("Escreva o que há a resolver.", TITULO_PENDENCIA),
  medico_id: idOpcional(),
  prazo: dataOpcional(),
  detalhes: textoOpcional(),
  consulta_id: idOpcional(),
  status: enumPadrao(STATUS_PENDENCIA, "aberta"),
});

export const pendenciaDef: DefEntidade = {
  nome: "pendencias",
  singular: "Pendência",
  plural: "Pendências",
  novo: "Nova pendência",
  tipo: "pendencia",
  temDataAproximada: false,
  campos: [
    { nome: "titulo", rotulo: "O que há a resolver", tipo: "texto", obrigatorio: true, essencial: true },
    { nome: "medico_id", rotulo: "Médico (se for com um)", tipo: "medico", essencial: true },
    { nome: "prazo", rotulo: "Prazo", tipo: "data", essencial: true },
    { nome: "detalhes", rotulo: "Detalhes", tipo: "textoLongo", essencial: true },
    { nome: "consulta_id", rotulo: "Consulta em que surgiu", tipo: "consulta" },
    { nome: "status", rotulo: "Situação", tipo: "select", padrao: "aberta", opcoes: OPCOES_STATUS_PENDENCIA },
  ],
};
