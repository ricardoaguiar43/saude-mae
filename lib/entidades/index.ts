import type { z } from "zod";
import type { DefEntidade, NomeEntidade } from "./campos";
import { condicaoDef, condicaoSchema } from "./condicoes";
import { consultaDef, consultaSchema } from "./consultas";
import { exameDef, exameSchema } from "./exames";
import { medicoDef, medicoSchema } from "./medicos";
import { ocorrenciaDef, ocorrenciaSchema } from "./ocorrencias";
import { pendenciaDef, pendenciaSchema } from "./pendencias";
import { prescricaoDef, prescricaoSchema } from "./prescricoes";

export * from "./campos";

export const DEFS: Record<NomeEntidade, DefEntidade> = {
  medicos: medicoDef,
  consultas: consultaDef,
  exames: exameDef,
  prescricoes: prescricaoDef,
  condicoes: condicaoDef,
  ocorrencias: ocorrenciaDef,
  pendencias: pendenciaDef,
};

export const SCHEMAS: Record<NomeEntidade, z.ZodType<Record<string, unknown>>> = {
  medicos: medicoSchema,
  consultas: consultaSchema,
  exames: exameSchema,
  prescricoes: prescricaoSchema,
  condicoes: condicaoSchema,
  ocorrencias: ocorrenciaSchema,
  pendencias: pendenciaSchema,
};

/** Rota do app para um tipo da linha do tempo/busca. */
export const ROTA_DO_TIPO: Record<string, NomeEntidade> = {
  medico: "medicos",
  consulta: "consultas",
  exame: "exames",
  prescricao: "prescricoes",
  condicao: "condicoes",
  ocorrencia: "ocorrencias",
  pendencia: "pendencias",
};
