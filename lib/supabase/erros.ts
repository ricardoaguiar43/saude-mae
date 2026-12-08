/** Verdadeiro quando o erro indica que o Supabase não respondeu (pausado, fora do ar, sem rede). */
export function ehErroDeConexao(erro: unknown): boolean {
  if (!erro) return false;
  const e = erro as { name?: string; message?: string; status?: number; code?: string; cause?: unknown };
  const texto = `${e.name ?? ""} ${e.message ?? ""}`.toLowerCase();
  return (
    e.name === "AuthRetryableFetchError" ||
    texto.includes("fetch failed") ||
    texto.includes("failed to fetch") ||
    texto.includes("econnrefused") ||
    texto.includes("network") ||
    texto.includes("timeout") ||
    e.status === 502 ||
    e.status === 503 ||
    e.status === 504 ||
    (e.cause !== undefined && ehErroDeConexao(e.cause))
  );
}

export class SupabaseIndisponivel extends Error {
  constructor() {
    super("SUPABASE_INDISPONIVEL");
    this.name = "SupabaseIndisponivel";
  }
}
