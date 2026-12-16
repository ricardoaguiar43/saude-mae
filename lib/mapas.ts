// Links de rota a partir do "local" em texto livre de médicos e consultas.

const NAO_E_LUGAR = /on-?line|à distância|teleconsulta|por telefone|em casa/i;
/** Complemento de dentro do prédio: não ajuda a achar o endereço e atrapalha a busca. */
const COMPLEMENTO = /^(salas?|loja|bloco|\d+º andar)\b/i;

/** Só o que serve para buscar no mapa, ou null quando o texto não é um lugar aonde ir. */
export function buscaNoMapa(local: string): string | null {
  const busca = local
    .replace(/\([^)]*\)/g, "")
    .split(";")[0] // depois do ";" vêm telefone, outro endereço e observações
    .split(",")
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p && !COMPLEMENTO.test(p))
    .join(", ");
  return busca && !NAO_E_LUGAR.test(busca) ? busca : null;
}

export function linksDeMapa(local: string): { rotulo: "Google Maps" | "Waze"; url: string }[] {
  const busca = buscaNoMapa(local);
  if (!busca) return [];
  const q = encodeURIComponent(busca);
  return [
    { rotulo: "Google Maps", url: `https://www.google.com/maps/search/?api=1&query=${q}` },
    { rotulo: "Waze", url: `https://waze.com/ul?q=${q}&navigate=yes` },
  ];
}
