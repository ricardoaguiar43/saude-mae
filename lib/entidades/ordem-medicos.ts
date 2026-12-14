/** Ordem das listas de médicos: favoritos, depois os "Dr./Dra.", depois os demais; em cada grupo, alfabética. */

const TITULO = /^dra?\.?\s+/i;

const grupo = (m: { nome: string; favorito?: boolean | null }) => (m.favorito ? 0 : TITULO.test(m.nome.trim()) ? 1 : 2);

/** Nome sem o "Dr./Dra." do começo: "Dra. Ana" e "Dr. Bruno" ficam em ordem pelo nome da pessoa. */
const semTitulo = (nome: string) => nome.trim().replace(TITULO, "");

export function compararMedicos(a: { nome: string; favorito?: boolean | null }, b: { nome: string; favorito?: boolean | null }): number {
  return grupo(a) - grupo(b) || semTitulo(a.nome).localeCompare(semTitulo(b.nome), "pt-BR", { sensitivity: "base" });
}
