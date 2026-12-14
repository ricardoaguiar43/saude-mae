import { criarClienteServidor } from "@/lib/supabase/server";
import { formatarDataHora } from "@/lib/formato";
import type { Campo } from "@/lib/entidades/campos";

const IGNORAR = new Set(["atualizado_em", "atualizado_por", "busca", "criado_em", "criado_por"]);
const ROTULOS_EXTRAS: Record<string, string> = {
  data_aproximada: "Data aproximada",
  favorito: "Favorito",
  substitui_id: "Substitui",
  origem: "Origem",
  origem_ref: "Referência de origem",
};

type Json = Record<string, unknown>;

function mostrar(v: unknown): string {
  if (v === null || v === undefined || v === "") return "vazio";
  if (typeof v === "boolean") return v ? "sim" : "não";
  return String(v);
}

export async function HistoricoAlteracoes({
  tabela,
  registro,
  campos,
}: {
  tabela: string;
  registro: { id: string; criado_em: unknown; criado_por: unknown; origem?: unknown };
  campos: Campo[];
}) {
  const supabase = await criarClienteServidor();
  const [{ data: hist, error }, { data: membros, error: e2 }] = await Promise.all([
    supabase
      .from("historico_alteracoes")
      .select("id, operacao, antes, depois, por, em")
      .eq("tabela", tabela)
      .eq("registro_id", registro.id)
      .order("em", { ascending: false }),
    supabase.from("membros").select("id, nome, email"),
  ]);
  if (error) throw error;
  if (e2) throw e2;

  const nomes = new Map(membros.map((m) => [m.id, m.nome ?? m.email]));
  const rotulos = new Map(campos.map((c) => [c.nome, c.rotulo]));
  const quem = (id: unknown) => (typeof id === "string" ? (nomes.get(id) ?? "alguém") : "o sistema");

  const autoria =
    registro.origem === "importacao" && !registro.criado_por
      ? "Importado do acervo"
      : registro.criado_por
        ? `Criado por ${quem(registro.criado_por)}`
        : "Criado pelo sistema";

  return (
    <section aria-labelledby="historico-titulo" className="space-y-3">
      <h2 id="historico-titulo" className="text-lg font-semibold">Histórico</h2>
      <ol className="space-y-3 border-l pl-4 text-sm">
        {hist.map((h) => {
          const antes = h.antes as Json;
          const depois = (h.depois ?? {}) as Json;
          let acao = "editou";
          if (h.operacao === "DELETE") acao = "apagou";
          else if (!antes.excluido_em && depois.excluido_em) acao = "excluiu";
          else if (antes.excluido_em && !depois.excluido_em) acao = "restaurou";

          const mudancas =
            acao === "editou"
              ? Object.keys(depois).filter(
                  (k) => !IGNORAR.has(k) && k !== "excluido_em" && JSON.stringify(antes[k]) !== JSON.stringify(depois[k]),
                )
              : [];

          return (
            <li key={h.id} data-testid="alteracao">
              <p>
                <span className="font-medium">{h.por ? quem(h.por) : "O sistema"}</span> {acao} em {formatarDataHora(h.em)}
              </p>
              {mudancas.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                  {mudancas.map((k) => (
                    <li key={k}>
                      <span className="text-foreground">{rotulos.get(k) ?? ROTULOS_EXTRAS[k] ?? k}:</span>{" "}
                      <del className="decoration-destructive/60">{mostrar(antes[k])}</del> → <ins className="no-underline">{mostrar(depois[k])}</ins>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        <li>
          <p>
            <span className="font-medium">{autoria}</span> em {formatarDataHora(registro.criado_em as string)}
          </p>
        </li>
      </ol>
    </section>
  );
}
