import { z } from "zod";
import type { DefEntidade, Opcao } from "./campos";
import { booleano, dataObrigatoria, dataOpcional, enumPadrao, textoObrigatorio } from "./zod";

export const TIPOS_OCORRENCIA = ["internacao", "queda", "sintoma", "pronto_socorro", "vacina", "outro"] as const;

export const OPCOES_OCORRENCIA: Opcao[] = [
  { valor: "sintoma", rotulo: "Sintoma" },
  { valor: "queda", rotulo: "Queda" },
  { valor: "pronto_socorro", rotulo: "Pronto-socorro" },
  { valor: "internacao", rotulo: "Internação" },
  { valor: "vacina", rotulo: "Vacina" },
  { valor: "outro", rotulo: "Outro" },
];

export const ocorrenciaSchema = z.object({
  data: dataObrigatoria(),
  fim: dataOpcional(),
  data_aproximada: booleano(),
  tipo: enumPadrao(TIPOS_OCORRENCIA, "outro"),
  descricao: textoObrigatorio("Descreva o que aconteceu.", 5000),
}).refine((o) => !o.fim || o.fim >= o.data, {
  path: ["fim"],
  message: "O fim não pode ser antes do início.",
});

export const ocorrenciaDef: DefEntidade = {
  nome: "ocorrencias",
  singular: "Ocorrência",
  plural: "Ocorrências",
  novo: "Nova ocorrência",
  tipo: "ocorrencia",
  temDataAproximada: true,
  campos: [
    { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true, essencial: true },
    { nome: "tipo", rotulo: "Tipo", tipo: "select", essencial: true, padrao: "sintoma", opcoes: OPCOES_OCORRENCIA },
    { nome: "descricao", rotulo: "O que aconteceu", tipo: "textoLongo", obrigatorio: true, essencial: true },
    { nome: "fim", rotulo: "Até", tipo: "data", ajuda: "Se durou mais de um dia. Na internação, a data da alta." },
  ],
};
