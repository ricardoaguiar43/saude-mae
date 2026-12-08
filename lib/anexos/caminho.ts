export const LIMITE_ANEXO = 25 * 1024 * 1024; // 25 MB, igual ao bucket
export const VALIDADE_URL_ASSINADA = 300; // 5 minutos

/** Nome seguro para chave do Storage (sem acentos, espaços ou símbolos). */
export function nomeSeguro(nome: string): string {
  const limpo = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (limpo || "arquivo").slice(-100);
}

/** {entidade_tipo}/{entidade_id}/{uuid}-{nome} */
export function caminhoAnexo(entidade: string, entidadeId: string, uuid: string, nome: string): string {
  return `${entidade}/${entidadeId}/${uuid}-${nomeSeguro(nome)}`;
}
