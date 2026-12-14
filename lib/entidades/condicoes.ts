import { z } from "zod";
import type { DefEntidade } from "./campos";
import { booleano, dataObrigatoria, enumPadrao, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

export const TIPOS_CONDICAO = ["diagnostico", "alergia"] as const;
export const STATUS_CONDICAO = ["ativa", "resolvida"] as const;

export const condicaoSchema = z.object({
  nome: textoObrigatorio("Informe a condição.", 300),
  tipo: enumPadrao(TIPOS_CONDICAO, "diagnostico"),
  status: enumPadrao(STATUS_CONDICAO, "ativa"),
  desde: dataObrigatoria("Informe desde quando (pode ser aproximado)."),
  data_aproximada: booleano(),
  medico_id: idOpcional(),
  observacoes: textoOpcional(),
});

export const condicaoDef: DefEntidade = {
  nome: "condicoes",
  singular: "Condição",
  plural: "Condições",
  novo: "Nova condição",
  tipo: "condicao",
  temDataAproximada: true,
  campos: [
    { nome: "nome", rotulo: "Condição", tipo: "texto", obrigatorio: true, essencial: true, ajuda: "Ex.: hipertensão, alergia a dipirona." },
    {
      nome: "tipo", rotulo: "Tipo", tipo: "select", essencial: true, padrao: "diagnostico",
      opcoes: [
        { valor: "diagnostico", rotulo: "Diagnóstico" },
        { valor: "alergia", rotulo: "Alergia" },
      ],
    },
    {
      nome: "status", rotulo: "Situação", tipo: "select", essencial: true, padrao: "ativa",
      opcoes: [
        { valor: "ativa", rotulo: "Ativa" },
        { valor: "resolvida", rotulo: "Resolvida" },
      ],
    },
    {
      nome: "desde", rotulo: "Desde", tipo: "data", obrigatorio: true, essencial: true,
      ajuda: "Se não souber, use a data da primeira consulta que tratou do assunto e marque data aproximada.",
    },
    { nome: "medico_id", rotulo: "Médico que diagnosticou", tipo: "medico" },
    { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo" },
  ],
};
