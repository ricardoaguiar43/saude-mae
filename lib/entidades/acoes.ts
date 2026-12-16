"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { exigirAdmin, obterMembro } from "@/lib/auth/sessao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { dataLocal } from "@/lib/formato";
import { SCHEMAS, ehEntidade } from "./index";
import { TITULO_PENDENCIA } from "./pendencias";
import { textoObrigatorio, textoOpcional } from "./zod";

// As actions devolvem o destino e o cliente navega: evita o redirect() dentro da action,
// cuja busca interna do Next falhava de forma intermitente neste ambiente.
export type EstadoForm = { erros?: Record<string, string>; erro?: string; destino?: string };

const idSchema = z.uuid();

function validarAlvo(entidade: string, id?: string | null) {
  if (!ehEntidade(entidade)) throw new Error("Entidade inválida.");
  if (id != null && !idSchema.safeParse(id).success) throw new Error("Registro inválido.");
  return entidade;
}

// Prescrições criadas ou alteradas dentro do formulário da consulta.
const prescricaoNaConsulta = z.discriminatedUnion("acao", [
  z.object({
    acao: z.literal("nova"),
    medicamento: textoObrigatorio("Informe o remédio.", 200),
    dose: textoOpcional(100),
    posologia: textoOpcional(300),
  }),
  z.object({
    acao: z.literal("alterar"),
    prescricao_id: z.uuid("Escolha o remédio."),
    nova_dose: textoObrigatorio("Informe a nova dose.", 100),
    posologia: textoOpcional(300),
  }),
]);

export async function salvarEntidade(
  entidade: string,
  id: string | null,
  _: EstadoForm,
  formData: FormData,
): Promise<EstadoForm> {
  await obterMembro();
  const nome = validarAlvo(entidade, id);
  const bruto = Object.fromEntries(formData.entries());
  const resultado = SCHEMAS[nome].safeParse(bruto);
  if (!resultado.success) {
    const erros: Record<string, string> = {};
    for (const issue of resultado.error.issues) {
      const campo = String(issue.path[0] ?? "_");
      erros[campo] ??= issue.message;
    }
    return { erros };
  }

  let prescricoes: z.infer<typeof prescricaoNaConsulta>[] = [];
  if (nome === "consultas" && typeof bruto.prescricoes_json === "string" && bruto.prescricoes_json) {
    const p = z.array(prescricaoNaConsulta).safeParse(JSON.parse(bruto.prescricoes_json));
    if (!p.success) return { erros: { prescricoes: p.error.issues[0].message } };
    prescricoes = p.data;
  }

  const supabase = await criarClienteServidor();
  let registroId = id;
  if (id) {
    const { error } = await supabase.from(nome).update(resultado.data as never).eq("id", id);
    if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  } else {
    const { data, error } = await supabase.from(nome).insert(resultado.data as never).select("id").single();
    if (error || !data) return { erro: "Não foi possível salvar. Tente de novo." };
    registroId = (data as { id: string }).id;
  }

  let aviso = "";
  if (nome === "consultas" && prescricoes.length > 0) {
    const consulta = resultado.data as { data_hora: string; medico_id: string | null };
    const data = dataLocal(consulta.data_hora);
    for (const p of prescricoes) {
      const { error } =
        p.acao === "nova"
          ? await supabase.from("prescricoes").insert({
              medicamento: p.medicamento, dose: p.dose, posologia: p.posologia, inicio: data,
              medico_id: consulta.medico_id, consulta_id: registroId,
            })
          : await supabase.rpc("alterar_dose", {
              prescricao_id: p.prescricao_id, nova_dose: p.nova_dose, posologia: p.posologia as string,
              data, consulta_id: registroId as string, medico_id: consulta.medico_id as string, motivo: "",
            });
      if (error) aviso = "?aviso=prescricao";
    }
  }

  revalidatePath("/", "layout");
  // Consulta nova: abre com o bloco de gravar e fotografar no topo.
  const gravar = nome === "consultas" && !id && bruto._depois === "gravar" ? `${aviso ? "&" : "?"}gravar=1` : "";
  return { destino: `/${nome}/${registroId}${aviso}${gravar}` };
}

export async function excluirEntidade(entidade: string, id: string): Promise<string> {
  await obterMembro();
  const nome = validarAlvo(entidade, id);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from(nome).update({ excluido_em: new Date().toISOString() }).eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
  return nome === "prescricoes" ? "/remedios" : `/${nome}`;
}

export async function restaurarEntidade(entidade: string, id: string) {
  await exigirAdmin();
  const nome = validarAlvo(entidade, id);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from(nome).update({ excluido_em: null }).eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

/** Marca ou desmarca uma consulta ou um médico como favorito (vale para toda a família). */
export async function alternarFavorito(entidade: "consultas" | "medicos", id: string, favorito: boolean) {
  await obterMembro();
  validarAlvo(entidade, id);
  if (entidade !== "consultas" && entidade !== "medicos") throw new Error("Entidade inválida.");
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from(entidade).update({ favorito }).eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

/** Pendência só com o texto, adicionada direto da lista; o resto se completa editando. */
export async function criarPendenciaRapida(formData: FormData) {
  await obterMembro();
  const titulo = textoObrigatorio("Escreva o que há a resolver.", TITULO_PENDENCIA).safeParse(formData.get("titulo"));
  if (!titulo.success) return; // campo só com espaços: nada a gravar
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("pendencias").insert({ titulo: titulo.data });
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function alternarPendencia(id: string, resolver: boolean) {
  await obterMembro();
  validarAlvo("pendencias", id);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("pendencias").update({ status: resolver ? "resolvida" : "aberta" }).eq("id", id);
  if (error) throw error;
  revalidatePath("/", "layout");
}

export async function criarMedicoRapido(nome: string): Promise<{ id: string; nome: string } | { erro: string }> {
  await obterMembro();
  const parsed = textoObrigatorio("Informe o nome do médico.", 200).safeParse(nome);
  if (!parsed.success) return { erro: parsed.error.issues[0].message };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from("medicos").insert({ nome: parsed.data }).select("id, nome").single();
  if (error) return { erro: "Não foi possível cadastrar o médico." };
  return data;
}
