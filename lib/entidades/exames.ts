import { z } from "zod";
import type { DefEntidade, Opcao } from "./campos";
import { booleano, dataObrigatoria, enumPadrao, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

export const CATEGORIAS_EXAME = ["sangue", "urina", "imagem", "cardiologico", "outro"] as const;
export const STATUS_EXAME = ["agendado", "realizado", "cancelado"] as const;

export const OPCOES_CATEGORIA: Opcao[] = [
  { valor: "sangue", rotulo: "Sangue" },
  { valor: "urina", rotulo: "Urina" },
  { valor: "imagem", rotulo: "Imagem" },
  { valor: "cardiologico", rotulo: "Cardiológico" },
  { valor: "outro", rotulo: "Outro" },
];

export const exameSchema = z.object({
  data: dataObrigatoria("Informe a data do exame."),
  data_aproximada: booleano(),
  nome: textoObrigatorio("Informe o nome do exame.", 300),
  categoria: enumPadrao(CATEGORIAS_EXAME, "outro"),
  status: enumPadrao(STATUS_EXAME, "realizado"),
  resultado_resumo: textoOpcional(),
  medico_solicitante_id: idOpcional(),
  consulta_id: idOpcional(),
  laboratorio_local: textoOpcional(300),
});

export const exameDef: DefEntidade = {
  nome: "exames",
  singular: "Exame",
  plural: "Exames",
  novo: "Novo exame",
  tipo: "exame",
  temDataAproximada: true,
  campos: [
    { nome: "data", rotulo: "Data", tipo: "data", obrigatorio: true, essencial: true },
    { nome: "nome", rotulo: "Exame", tipo: "texto", obrigatorio: true, essencial: true, ajuda: "Ex.: hemograma, ecocardiograma." },
    { nome: "categoria", rotulo: "Categoria", tipo: "select", essencial: true, padrao: "sangue", opcoes: OPCOES_CATEGORIA },
    {
      nome: "status", rotulo: "Situação", tipo: "select", essencial: true, padrao: "realizado",
      opcoes: [
        { valor: "realizado", rotulo: "Realizado" },
        { valor: "agendado", rotulo: "Agendado" },
        { valor: "cancelado", rotulo: "Cancelado" },
      ],
    },
    { nome: "resultado_resumo", rotulo: "Resultado", tipo: "textoLongo", essencial: true },
    { nome: "medico_solicitante_id", rotulo: "Médico que pediu", tipo: "medico" },
    { nome: "consulta_id", rotulo: "Consulta em que foi pedido", tipo: "consulta" },
    { nome: "laboratorio_local", rotulo: "Laboratório ou local", tipo: "texto" },
  ],
};
