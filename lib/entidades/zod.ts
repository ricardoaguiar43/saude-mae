import { z } from "zod";
import { deInputDataHora } from "@/lib/formato";

// Formulários mandam "" para campos vazios: viram null.
const vazio = (v: unknown) => (typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v ?? null);

export const textoOpcional = (max = 5000) =>
  z.preprocess(vazio, z.string().max(max, `Máximo de ${max} caracteres.`).nullable());

export const textoObrigatorio = (msg: string, max = 500) =>
  z.preprocess(vazio, z.string({ error: msg }).min(1, msg).max(max, `Máximo de ${max} caracteres.`));

const DATA = /^\d{4}-\d{2}-\d{2}$/;
export const dataOpcional = () =>
  z.preprocess(vazio, z.string().regex(DATA, "Data inválida.").nullable());
export const dataObrigatoria = (msg = "Informe a data.") =>
  z.preprocess(vazio, z.string({ error: msg }).regex(DATA, "Data inválida."));

export const dataHoraObrigatoria = (msg = "Informe a data e a hora.") =>
  z.preprocess(
    vazio,
    z
      .string({ error: msg })
      .transform(deInputDataHora)
      .refine((v) => !Number.isNaN(Date.parse(v)), "Data e hora inválidas."),
  );

export const idOpcional = () => z.preprocess(vazio, z.uuid("Seleção inválida.").nullable());

export const booleano = () => z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const enumPadrao = <T extends readonly [string, ...string[]]>(valores: T, padrao: T[number]) =>
  z.preprocess((v) => vazio(v) ?? padrao, z.enum(valores));
