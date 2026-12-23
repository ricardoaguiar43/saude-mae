// Liga a menção a uma consulta ou vacina num texto livre ("na consulta de 20/07/2026", "teleconsulta de 29/07",
// "vacina de 05/08/2025") ao registro daquele dia. Só liga quando dá para saber qual é: um único registro na data ou,
// havendo mais de uma consulta, a do médico citado na menção ("consulta com a Dra. Ana de 20/07").

export type ConsultaDia = { id: string; data: string /* "AAAA-MM-DD", dia em São Paulo */; medico?: string | null };
/** Ocorrência de vacina. */
export type VacinaDia = { id: string; data: string };
export type Trecho = { texto: string; href?: string };

// Entre a palavra e a data não pode haver outra "consulta" ou "vacina": vale a palavra mais próxima da data.
const MENCAO =
  /(?<![\p{L}])((?:tele)?consultas?|vacinas?)(?![\p{L}])(?:(?!consulta|vacina)[^;\n]){0,40}?(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/giu;

const pad = (n: string) => n.padStart(2, "0");
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
const palavras = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z]+/);

/** Os registros de dia/mês (e ano, se houver). Sem ano: os do dia/mês mais próximo de dataRef. */
function doDia<T extends { data: string }>(itens: T[], dia: string, mes: string, ano: string | undefined, dataRef: string | null): T[] {
  const mmdd = `${pad(mes)}-${pad(dia)}`;
  const candidatos = itens.filter((c) => c.data.slice(5) === mmdd);
  if (ano) {
    const a = ano.length === 2 ? `20${ano}` : ano;
    return candidatos.filter((c) => c.data.startsWith(`${a}-`));
  }
  if (candidatos.length === 0) return candidatos;
  const ref = dataRef ?? new Date().toISOString().slice(0, 10);
  const melhor = candidatos.reduce((m, c) => (diasEntre(c.data, ref) < diasEntre(m.data, ref) ? c : m));
  return candidatos.filter((c) => c.data === melhor.data);
}

/** O primeiro nome do médico (sem "Dr."/"Dra.") aparece na menção? */
function citaMedico(frase: string, medico: string | null | undefined): boolean {
  const nome = palavras(medico ?? "").find((p) => p && p !== "dr" && p !== "dra");
  return !!nome && palavras(frase).includes(nome);
}

/** Quebra o texto em trechos; as menções a consultas e vacinas conhecidas ganham href. */
export function ligarConsultas(
  texto: string,
  consultas: ConsultaDia[],
  dataRef: string | null,
  idProprio?: string,
  vacinas: VacinaDia[] = [],
): Trecho[] {
  const trechos: Trecho[] = [];
  let pos = 0;
  for (const m of texto.matchAll(MENCAO)) {
    const [frase, palavra, dia, mes, ano] = m;
    const vacina = palavra.toLowerCase().startsWith("vacina");
    let achados: ConsultaDia[] = doDia<ConsultaDia>(vacina ? vacinas : consultas, dia, mes, ano, dataRef);
    if (achados.length > 1) achados = achados.filter((c) => citaMedico(frase, c.medico));
    const alvo = achados.length === 1 ? achados[0] : null;
    if (!alvo || alvo.id === idProprio) continue;
    const ini = m.index;
    if (ini > pos) trechos.push({ texto: texto.slice(pos, ini) });
    trechos.push({ texto: frase, href: `/${vacina ? "ocorrencias" : "consultas"}/${alvo.id}` });
    pos = ini + frase.length;
  }
  if (pos < texto.length) trechos.push({ texto: texto.slice(pos) });
  return trechos;
}
