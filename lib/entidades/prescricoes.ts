import { z } from "zod";
import type { DefEntidade } from "./campos";
import { booleano, dataOpcional, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

export const prescricaoSchema = z
  .object({
    medicamento: textoObrigatorio("Informe o remédio.", 200),
    dose: textoOpcional(100),
    posologia: textoOpcional(300),
    condicional: booleano(),
    condicao: textoOpcional(300),
    inicio: dataOpcional(),
    data_aproximada: booleano(),
    medico_id: idOpcional(),
    principio_ativo: textoOpcional(200),
    fim: dataOpcional(),
    consulta_id: idOpcional(),
    motivo: textoOpcional(500),
    observacoes: textoOpcional(),
  })
  .refine((p) => !p.inicio || !p.fim || p.fim >= p.inicio, {
    path: ["fim"],
    message: "O fim não pode ser antes do início.",
  })
  .refine((p) => !p.condicional || !!p.condicao, {
    path: ["condicao"],
    message: "Informe a condição.",
  })
  // "Condicional" é só do formulário (não é coluna). Com a caixa desmarcada o formulário não manda a condição,
  // que vira null; na carga dos lotes a caixa não vem e vale a condição do lote.
  .transform((p) => {
    const { condicional, ...colunas } = p;
    void condicional;
    return colunas;
  });

export const prescricaoDef: DefEntidade = {
  nome: "prescricoes",
  singular: "Remédio",
  plural: "Remédios",
  novo: "Novo remédio",
  tipo: "prescricao",
  temDataAproximada: true,
  campos: [
    { nome: "medicamento", rotulo: "Remédio", tipo: "texto", obrigatorio: true, essencial: true },
    { nome: "dose", rotulo: "Dose", tipo: "texto", essencial: true, ajuda: "Ex.: 50 mg." },
    { nome: "posologia", rotulo: "Como tomar", tipo: "texto", essencial: true, ajuda: "Ex.: 1 comprimido de manhã." },
    {
      nome: "condicao",
      rotulo: "Condição para tomar",
      tipo: "condicional",
      essencial: true,
      ajuda: "Ex.: em caso de dor importante; se necessário (SOS).",
    },
    { nome: "inicio", rotulo: "Início", tipo: "data", essencial: true },
    { nome: "medico_id", rotulo: "Médico que prescreveu", tipo: "medico", essencial: true },
    { nome: "principio_ativo", rotulo: "Princípio ativo", tipo: "texto" },
    { nome: "consulta_id", rotulo: "Consulta", tipo: "consulta" },
    { nome: "motivo", rotulo: "Motivo", tipo: "texto" },
    { nome: "fim", rotulo: "Fim (parou de tomar)", tipo: "data" },
    { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo" },
  ],
};
