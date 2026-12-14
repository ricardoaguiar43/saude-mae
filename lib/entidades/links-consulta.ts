// Liga a menção a uma consulta num texto livre ("na consulta de 20/07/2026", "teleconsulta de 29/07")
// à consulta daquele dia. Só liga quando há exatamente uma consulta na data.

export type ConsultaDia = { id: string; data: string /* "AAAA-MM-DD", dia em São Paulo */ };
export type Trecho = { texto: string; href?: string };

const MENCAO = /(?<![\p{L}])(?:tele)?consultas?(?![\p{L}])[^;\n]{0,40}?(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/giu;

const pad = (n: string) => n.padStart(2, "0");
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;

/** Acha a consulta de dia/mês (e ano, se houver). Sem ano: a ocorrência do dia/mês mais próxima de dataRef. */
export function acharConsulta(
  consultas: ConsultaDia[],
  dia: string,
  mes: string,
  ano: string | undefined,
  dataRef: string | null,
): ConsultaDia | null {
  const mmdd = `${pad(mes)}-${pad(dia)}`;
  let candidatas = consultas.filter((c) => c.data.slice(5) === mmdd);
  if (ano) {
    const a = ano.length === 2 ? `20${ano}` : ano;
    candidatas = candidatas.filter((c) => c.data.startsWith(`${a}-`));
  } else if (candidatas.length > 0) {
    const ref = dataRef ?? new Date().toISOString().slice(0, 10);
    const melhor = candidatas.reduce((m, c) => (diasEntre(c.data, ref) < diasEntre(m.data, ref) ? c : m));
    candidatas = candidatas.filter((c) => c.data === melhor.data);
  }
  return candidatas.length === 1 ? candidatas[0] : null;
}

/** Quebra o texto em trechos; as menções a consultas conhecidas ganham href. */
export function ligarConsultas(
  texto: string,
  consultas: ConsultaDia[],
  dataRef: string | null,
  idProprio?: string,
): Trecho[] {
  const trechos: Trecho[] = [];
  let pos = 0;
  for (const m of texto.matchAll(MENCAO)) {
    const [frase, dia, mes, ano] = m;
    const c = acharConsulta(consultas, dia, mes, ano, dataRef);
    if (!c || c.id === idProprio) continue;
    const ini = m.index;
    if (ini > pos) trechos.push({ texto: texto.slice(pos, ini) });
    trechos.push({ texto: frase, href: `/consultas/${c.id}` });
    pos = ini + frase.length;
  }
  if (pos < texto.length) trechos.push({ texto: texto.slice(pos) });
  return trechos;
}
