import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { EnviadorEmail } from "@/lib/email";
import { dataLocal, formatarData, formatarDataHora, inicioDoDiaSP, somarDias } from "@/lib/formato";
import { linksDeMapa } from "@/lib/mapas";

/** Linha do e-mail: texto puro ou link, que na versão formatada aparece só com o nome curto. */
type Linha = string | { rotulo: string; url: string };

const emTexto = (l: Linha) => (typeof l === "string" ? l : `${l.rotulo}: ${l.url}`);
const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const emHtml = (l: Linha) => (typeof l === "string" ? escapar(l) : `<a href="${escapar(l.url)}">Abrir no ${l.rotulo}</a>`);

type Evento = {
  entidade_tipo: "consultas" | "exames" | "pendencias";
  id: string;
  quando: string;
  titulo: string;
  detalhes: Linha[];
  amanha: boolean;
};

export type Resumo = { eventos: number; enviados: number; falhas: number; jaEnviados: number };

/**
 * Envia um e-mail por membro optante para cada consulta/exame agendado para amanhã (São Paulo) e para cada pendência
 * aberta que vence amanhã. O lembrete da consulta lista as pendências abertas com o médico dela.
 * Também tenta de novo, para os eventos de hoje que ainda não aconteceram, os envios que falharam.
 * Cada tentativa fica em lembretes_enviados; um envio com sucesso nunca se repete.
 */
export async function processarLembretes(
  supabase: SupabaseClient<Database>,
  enviador: EnviadorEmail,
  opcoes: { agora?: Date; appUrl?: string } = {},
): Promise<Resumo> {
  const agora = opcoes.agora ?? new Date();
  const hoje = dataLocal(agora);
  const amanha = somarDias(hoje, 1);
  const depois = somarDias(hoje, 2);
  const appUrl = (opcoes.appUrl ?? process.env.APP_URL ?? "").replace(/\/$/, "");

  const [consultas, exames, pendencias, membros] = await Promise.all([
    supabase
      .from("consultas")
      .select("id, data_hora, motivo, local, medico_id, medico:medicos(nome)")
      .eq("status", "agendada")
      .is("excluido_em", null)
      .gte("data_hora", agora.toISOString())
      .lt("data_hora", inicioDoDiaSP(depois)),
    supabase
      .from("exames")
      .select("id, data, nome, laboratorio_local")
      .eq("status", "agendado")
      .is("excluido_em", null)
      .gte("data", hoje)
      .lte("data", amanha),
    supabase
      .from("pendencias")
      .select("id, titulo, prazo, medico_id, consulta_id")
      .eq("status", "aberta")
      .is("excluido_em", null),
    supabase.from("membros").select("id, email, nome").eq("ativo", true).eq("recebe_lembretes", true),
  ]);
  for (const r of [consultas, exames, pendencias, membros]) if (r.error) throw r.error;

  /** Pendências a tratar numa consulta: as que surgiram nela e as do mesmo médico. */
  const daConsulta = (c: { id: string; medico_id: string | null }) =>
    pendencias.data!.filter((p) => p.consulta_id === c.id || (c.medico_id !== null && p.medico_id === c.medico_id));

  const eventos: Evento[] = [
    ...consultas.data!.map((c) => {
      const medico = (c.medico as { nome: string } | null)?.nome;
      return {
        entidade_tipo: "consultas" as const, id: c.id, quando: formatarDataHora(c.data_hora),
        titulo: `Consulta${medico ? ` com ${medico}` : ""}`,
        detalhes: [
          c.motivo && `Motivo: ${c.motivo}`,
          c.local && `Local: ${c.local}`,
          ...linksDeMapa(c.local ?? ""),
          ...(daConsulta(c).length ? ["", "Pendências para tratar:", ...daConsulta(c).map((p) => `- ${p.titulo}`)] : []),
        ].filter((l) => l !== null),
        amanha: dataLocal(c.data_hora) === amanha,
      };
    }),
    ...exames.data!.map((e) => ({
      entidade_tipo: "exames" as const, id: e.id, quando: formatarData(e.data),
      titulo: `Exame: ${e.nome}`,
      detalhes: e.laboratorio_local ? [`Local: ${e.laboratorio_local}`] : [],
      amanha: e.data === amanha,
    })),
    ...pendencias.data!
      .filter((p) => p.prazo === hoje || p.prazo === amanha)
      .map((p) => ({
        entidade_tipo: "pendencias" as const, id: p.id, quando: `prazo ${formatarData(p.prazo)}`,
        titulo: `Pendência: ${p.titulo}`,
        detalhes: [],
        amanha: p.prazo === amanha,
      })),
  ];

  const resumo: Resumo = { eventos: eventos.filter((e) => e.amanha).length, enviados: 0, falhas: 0, jaEnviados: 0 };
  if (eventos.length === 0 || membros.data!.length === 0) return resumo;

  const { data: tentativas, error } = await supabase
    .from("lembretes_enviados")
    .select("entidade_tipo, entidade_id, membro_id, enviado_em")
    .in("entidade_id", eventos.map((e) => e.id));
  if (error) throw error;
  const chave = (t: string, e: string, m: string) => `${t}|${e}|${m}`;
  const enviados = new Set(tentativas.filter((t) => t.enviado_em).map((t) => chave(t.entidade_tipo, t.entidade_id, t.membro_id)));
  const falhados = new Set(tentativas.filter((t) => !t.enviado_em).map((t) => chave(t.entidade_tipo, t.entidade_id, t.membro_id)));

  for (const ev of eventos) {
    for (const m of membros.data!) {
      const k = chave(ev.entidade_tipo, ev.id, m.id);
      if (enviados.has(k)) {
        resumo.jaEnviados++;
        continue;
      }
      // Eventos de hoje: só nova tentativa de quem falhou antes.
      if (!ev.amanha && !falhados.has(k)) continue;

      const link = appUrl ? `${appUrl}/${ev.entidade_tipo}/${ev.id}` : null;
      const linhas: Linha[] = [
        `Olá${m.nome ? `, ${m.nome}` : ""}.`,
        "",
        `Lembrete: ${ev.titulo} — ${ev.quando}.`,
        ...ev.detalhes,
        ...(link ? ["", `Ver no app: ${link}`] : []),
        "",
        "Você recebe este e-mail porque ligou os lembretes em Preferências.",
      ];
      const texto = linhas.map(emTexto).join("\n");
      // Só quando há link de rota: o endereço longo fica escondido atrás de "Abrir no …".
      const html = linhas.some((l) => typeof l !== "string") ? linhas.map(emHtml).join("<br>\n") : undefined;

      try {
        await enviador.enviar({ para: m.email, assunto: `Lembrete: ${ev.titulo} — ${ev.quando}`, texto, html });
        const { error: e2 } = await supabase.from("lembretes_enviados").insert({
          entidade_tipo: ev.entidade_tipo, entidade_id: ev.id, membro_id: m.id, enviado_em: new Date().toISOString(),
        });
        // 23505: outra execução simultânea já registrou o envio.
        if (e2 && e2.code !== "23505") throw e2;
        resumo.enviados++;
      } catch (e) {
        resumo.falhas++;
        await supabase.from("lembretes_enviados").insert({
          entidade_tipo: ev.entidade_tipo, entidade_id: ev.id, membro_id: m.id,
          erro: (e instanceof Error ? e.message : String(e)).slice(0, 500),
        });
      }
    }
  }
  return resumo;
}
