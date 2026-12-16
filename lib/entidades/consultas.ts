import { z } from "zod";
import type { DefEntidade } from "./campos";
import { booleano, dataHoraObrigatoria, dataOpcional, enumPadrao, idOpcional, textoOpcional } from "./zod";

export const STATUS_CONSULTA = ["agendada", "realizada", "cancelada"] as const;
export const MODALIDADES = ["presencial", "tele"] as const;

export const consultaSchema = z.object({
  data_hora: dataHoraObrigatoria(),
  data_aproximada: booleano(),
  status: enumPadrao(STATUS_CONSULTA, "realizada"),
  medico_id: idOpcional(),
  motivo: textoOpcional(500),
  resumo: textoOpcional(12000), // resumos por tópicos espelhando a consulta inteira (ex.: 19/11/2026)
  condutas: textoOpcional(),
  local: textoOpcional(300),
  modalidade: enumPadrao(MODALIDADES, "presencial"),
  retorno_previsto: dataOpcional(),
});

export const consultaDef: DefEntidade = {
  nome: "consultas",
  singular: "Consulta",
  plural: "Consultas",
  novo: "Nova consulta",
  tipo: "consulta",
  temDataAproximada: true,
  campos: [
    { nome: "data_hora", rotulo: "Data e hora", tipo: "dataHora", obrigatorio: true, essencial: true },
    {
      nome: "status", rotulo: "Situação", tipo: "select", essencial: true, padrao: "realizada",
      opcoes: [
        { valor: "realizada", rotulo: "Realizada" },
        { valor: "agendada", rotulo: "Agendada" },
        { valor: "cancelada", rotulo: "Cancelada" },
      ],
    },
    { nome: "medico_id", rotulo: "Médico", tipo: "medico", essencial: true },
    { nome: "local", rotulo: "Local", tipo: "texto", essencial: true, mapa: true },
    { nome: "motivo", rotulo: "Motivo", tipo: "texto", essencial: true },
    { nome: "resumo", rotulo: "Resumo", tipo: "textoLongo", essencial: true, ajuda: "O que foi dito e examinado." },
    { nome: "condutas", rotulo: "Condutas", tipo: "textoLongo", essencial: true, ajuda: "Exames pedidos, mudanças de remédio, cuidados." },
    {
      nome: "modalidade", rotulo: "Modalidade", tipo: "select", padrao: "presencial",
      opcoes: [
        { valor: "presencial", rotulo: "Presencial" },
        { valor: "tele", rotulo: "Teleconsulta" },
      ],
    },
    { nome: "retorno_previsto", rotulo: "Retorno previsto", tipo: "data" },
  ],
};
