import { z } from "zod";
import type { DefEntidade } from "./campos";
import { booleano, dataOpcional, idOpcional, textoObrigatorio, textoOpcional } from "./zod";

export const prescricaoSchema = z
  .object({
    medicamento: textoObrigatorio("Informe o remédio.", 200),
    dose: textoOpcional(100),
    posologia: textoOpcional(300),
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
    { nome: "inicio", rotulo: "Início", tipo: "data", essencial: true },
    { nome: "medico_id", rotulo: "Médico que prescreveu", tipo: "medico", essencial: true },
    { nome: "principio_ativo", rotulo: "Princípio ativo", tipo: "texto" },
    { nome: "consulta_id", rotulo: "Consulta", tipo: "consulta" },
    { nome: "motivo", rotulo: "Motivo", tipo: "texto" },
    { nome: "fim", rotulo: "Fim (parou de tomar)", tipo: "data" },
    { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo" },
  ],
};
