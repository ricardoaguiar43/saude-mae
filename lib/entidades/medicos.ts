import { z } from "zod";
import type { DefEntidade } from "./campos";
import { textoObrigatorio, textoOpcional } from "./zod";

export const medicoSchema = z.object({
  nome: textoObrigatorio("Informe o nome do médico.", 200),
  especialidade: textoOpcional(200),
  crm: textoOpcional(50),
  telefone: textoOpcional(50),
  email: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.email("E-mail inválido.").nullable()),
  local: textoOpcional(300),
  observacoes: textoOpcional(),
});

export const medicoDef: DefEntidade = {
  nome: "medicos",
  singular: "Médico",
  plural: "Médicos",
  novo: "Novo médico",
  tipo: "medico",
  temDataAproximada: false,
  campos: [
    { nome: "nome", rotulo: "Nome", tipo: "texto", obrigatorio: true, essencial: true },
    { nome: "especialidade", rotulo: "Especialidade", tipo: "texto", essencial: true },
    { nome: "telefone", rotulo: "Telefone", tipo: "tel", essencial: true },
    { nome: "local", rotulo: "Local de atendimento", tipo: "textoLongo", ajuda: "Um endereço por linha; o principal primeiro.", mapa: true },
    { nome: "crm", rotulo: "CRM", tipo: "texto" },
    { nome: "email", rotulo: "E-mail", tipo: "email" },
    { nome: "observacoes", rotulo: "Observações", tipo: "textoLongo" },
  ],
};
