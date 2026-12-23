// Liga a menção a uma consulta, um exame ou uma ocorrência num texto livre ("na consulta de 20/07/2026", "tomografia de
// 10/03", "cirurgia de 12/05", "alta de 15/05") ao registro daquele dia. Só liga quando dá para saber qual é: um único
// registro na data ou, havendo mais de uma consulta, a do médico ou da especialidade citados junto ("a Dra. Ana, na consulta de 20/07").

export type ConsultaDia = {
  id: string;
  data: string; // "AAAA-MM-DD", dia em São Paulo
  medicoId?: string | null;
  medico?: string | null;
  especialidade?: string | null;
  local?: string | null;
};
export type OcorrenciaDia = { id: string; data: string; fim?: string | null; tipo: string; descricao: string };
export type ExameDia = { id: string; data: string; nome: string; categoria?: string | null };
/** "atendimentos": dias de consulta, exame pedido ou receita. */
export type MedicoCitavel = { id: string; nome: string; atendimentos: string[] };
/** O que os textos podem citar. */
export type Citaveis = { consultas: ConsultaDia[]; ocorrencias?: OcorrenciaDia[]; exames?: ExameDia[]; medicos?: MedicoCitavel[] };
export type Trecho = { texto: string; href?: string };

// Tipos de exame: como aparecem no texto e o que o exame precisa ter no nome (já sem acento). O de sangue vale pela
// categoria também, porque o nome costuma ser a lista do que foi medido.
const TIPOS_EXAME: { texto: string; nome: RegExp; categoria?: string }[] = [
  { texto: "tomografias?|tcs?", nome: /tomografia|\btc\b/ },
  { texto: "resson[âa]ncias?|rms?", nome: /ressonancia|\brm\b/ },
  { texto: "raios?[- ]?x|rx|radiografias?", nome: /raios?[- ]?x|\brx\b|radiografia/ },
  { texto: "ultrass(?:om|ons|onografias?)", nome: /ultrass/ },
  { texto: "(?:eco|ecocolor)?doppler", nome: /doppler/ },
  { texto: "endoscopias?", nome: /endoscopia/ },
  { texto: "colonoscopias?", nome: /colonoscopia/ },
  { texto: "bi[óo]psias?", nome: /biopsia/ },
  { texto: "densitometrias?", nome: /densitometria/ },
  { texto: "mamografias?", nome: /mamografia/ },
  { texto: "audiometrias?", nome: /audiometria/ },
  { texto: "ecocardiogramas?", nome: /ecocardiograma/ },
  { texto: "eletrocardiogramas?|ecg", nome: /eletrocardiograma|\becg\b/ },
  { texto: "pcr", nome: /\bpcr\b/ },
  { texto: "fezes", nome: /fezes/ },
  { texto: "sangue|hemogramas?", nome: /sangue|hemograma/, categoria: "sangue" },
];
// Ocorrências: como aparecem no texto e quais servem. Na alta, a data é a do fim da internação.
const TIPOS_OCORRENCIA_CITADA: { texto: string; serve: (o: OcorrenciaDia) => boolean; peloFim?: boolean }[] = [
  { texto: "vacinas?", serve: (o) => o.tipo === "vacina" },
  { texto: "cirurgias?|operad[oa]s?", serve: (o) => /^cirurgia/.test(semAcento(o.descricao)) },
  { texto: "implantes?|implantad[oa]s?|implantou", serve: (o) => /implantar|implante d/.test(semAcento(o.descricao.split("\n")[0])) },
  { texto: "interna(?:ção|ções|d[oa])", serve: (o) => o.tipo === "internacao" },
  { texto: "alta", serve: (o) => o.tipo === "internacao", peloFim: true },
  { texto: "queda|caiu", serve: (o) => o.tipo === "queda" },
  { texto: "emergências?|pronto[- ]socorro", serve: (o) => o.tipo === "pronto_socorro" },
];
const OCORRENCIA = TIPOS_OCORRENCIA_CITADA.map((t) => t.texto).join("|");
const EXAME = TIPOS_EXAME.map((t) => t.texto).join("|");
const DATA = String.raw`(?<!\d)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/]| ?h(?!\p{L}))`;
// Entre a palavra e a data não pode haver outra das palavras: vale a mais próxima da data. "Exame" sozinho só vale
// colado à data ("exame de 06/02", "exame colhido em 14/01").
const PROXIMA = String.raw`(?!consulta|(?<!\p{L})(?:${OCORRENCIA}|${EXAME})(?!\p{L}))`;
const MENCAO = new RegExp(
  String.raw`(?<!\p{L})(?:((?:tele)?consultas?)(?!\p{L})(?:${PROXIMA}[^;\n]){0,40}?` +
    String.raw`|(${OCORRENCIA})(?!\p{L})(?:${PROXIMA}(?!\d{1,2}\/\d|\.\s)[^;\n]){0,60}?(?:(\d{1,2}) a )?` +
    String.raw`|(${EXAME})(?!\p{L})(?:${PROXIMA}(?!\d{1,2}\/\d|\.\s)[^;\n]){0,60}?` +
    String.raw`|(exames?) (?:\(?(?:colhido|feito|realizado)s? em|de|do dia) )${DATA}`,
  "giu",
);

const pad = (n: string) => n.padStart(2, "0");
const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000;
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const palavras = (t: string) => semAcento(t).split(/[^a-z]+/);

/** Os registros de dia/mês (e ano, se houver). Sem ano: os do dia/mês mais próximo de dataRef, a até um ano dela. */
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
  if (dataRef && diasEntre(melhor.data, dataRef) > 366) return [];
  return candidatos.filter((c) => c.data === melhor.data);
}

// "nas consultas de 16/12/2025 e 10/02/2026", "sangue em 11/03 (2º ciclo) e em 25/03": as outras datas da lista.
const OUTRA_DATA = new RegExp(String.raw`^(?: \([^()\n]{1,30}\))?(?:,| e)(?: em| de)? ${DATA}`, "iu");
const TITULOS = new Set(["dr", "dra"]);
const GENERICAS = new Set(["clinica", "clinico", "medica", "medico", "aparelho"]);

/** A frase em volta da menção: vai até a quebra de linha, o ponto e vírgula ou o ponto final (o de "Dra." não conta). */
function fraseEmVolta(texto: string, ini: number, fim: number): string {
  const limite = /[;\n]|(?<!(?<!\p{L})dra?)\.(?=\s|$)/giu;
  const antes = texto.slice(0, ini).split(limite).pop() ?? "";
  const depois = texto.slice(fim).split(limite)[0];
  return antes + texto.slice(ini, fim) + depois;
}

/** Os nomes do médico, sem título, partículas, iniciais nem o que está entre parênteses. */
const nomesDe = (medico: string) => palavras(medico.replace(/\(.*?\)/g, "")).filter((p) => p.length > 2 && !TITULOS.has(p));

/** O trecho cita o médico? Com título, vale qualquer nome dele ("Dr. Augusto"); sem título, só o primeiro ("Telex"). */
function citaMedico(trecho: string, medico: string | null | undefined): boolean {
  const nomes = nomesDe(medico ?? "");
  const ps = palavras(trecho).filter(Boolean);
  return ps.some((p, i) => p === nomes[0] || (TITULOS.has(ps[i - 1]) && nomes.includes(p)));
}

/** A menção traz a especialidade ("consulta de pneumologia", "consulta geriátrica")? Compara o começo da palavra. */
function citaEspecialidade(mencao: string, especialidade: string | null | undefined): boolean {
  const raizes = palavras(especialidade ?? "").filter((p) => p.length > 6 && !GENERICAS.has(p)).map((p) => p.slice(0, 6));
  return palavras(mencao).some((p) => raizes.some((r) => p.startsWith(r)));
}

/** Entre várias consultas do dia, a que o texto deixa clara; null se nenhuma ou mais de uma servir. */
function escolher(doDia: ConsultaDia[], mencao: string, frase: string, idProprio: string | undefined): ConsultaDia | null {
  if (doDia.length < 2) return doDia[0] ?? null;
  const pistas: ((c: ConsultaDia) => boolean)[] = [
    (c) => citaMedico(mencao, c.medico),
    (c) => citaEspecialidade(mencao, c.especialidade),
    (c) => citaMedico(frase, c.medico),
    (c) => !!idProprio && c.medicoId === idProprio, // texto da ficha do próprio médico
  ];
  for (const pista of pistas) {
    const achados = doDia.filter(pista);
    if (achados.length > 0) return achados.length === 1 ? achados[0] : null;
  }
  return null;
}

/** O exame é do tipo citado? "Exame", sem o tipo, aceita qualquer um. */
function ehDoTipo(exame: ExameDia, citado: string): boolean {
  if (/^exames?$/i.test(citado)) return true;
  const tipo = TIPOS_EXAME.find((t) => new RegExp(`^(?:${t.texto})$`, "iu").test(citado));
  return !!tipo && (tipo.nome.test(semAcento(exame.nome)) || (!!tipo.categoria && tipo.categoria === exame.categoria));
}

/** A ocorrência citada; "emergência" vale também para a consulta feita na emergência naquele dia. */
function citadaNoDia(citada: string, r: Citaveis, dia: string, mes: string, ano: string | undefined, dataRef: string | null): string | null {
  const tipo = TIPOS_OCORRENCIA_CITADA.find((t) => new RegExp(`^(?:${t.texto})$`, "iu").test(citada));
  if (!tipo) return null;
  const servem = (r.ocorrencias ?? [])
    .filter(tipo.serve)
    .map((o) => ({ rota: `/ocorrencias/${o.id}`, data: tipo.peloFim ? (o.fim ?? "") : o.data }));
  if (/^(?:emerg|pronto)/i.test(citada)) {
    const naEmergencia = r.consultas.filter((c) => /^emerg/i.test(c.local ?? "") || /^emerg/i.test(c.especialidade ?? ""));
    servem.push(...naEmergencia.map((c) => ({ rota: `/consultas/${c.id}`, data: c.data })));
  }
  const achadas = doDia(servem, dia, mes, ano, dataRef);
  return achadas.length === 1 ? achadas[0].rota : null;
}

// "Dra. Ana", "Dr. Beto M. de Souza Lima".
const MEDICO_CITADO = /(?<!\p{L})D[Rr][Aa]?\. \p{Lu}(?:\.|\p{L}*)(?: (?:(?:de|da|do|dos|das) )?\p{Lu}(?:\.|\p{L}*))*/gu;
const DIAS_SO_COM_UM_NOME = 90;

/**
 * O médico citado, se só um servir. Um nome só pode ser de outra pessoa (a plantonista xará): vale apenas se o médico
 * atendeu perto da data do registro. Quem tem aquele primeiro nome passa na frente de quem o tem no meio.
 */
function medicoCitado(citado: string, medicos: MedicoCitavel[], dataRef: string | null): MedicoCitavel | null {
  const nomes = nomesDe(citado);
  if (nomes.length === 0) return null;
  const servem = medicos.filter((m) => nomes.every((n) => nomesDe(m.nome).includes(n)));
  const peloPrimeiro = servem.filter((m) => nomesDe(m.nome)[0] === nomes[0]);
  let achados = peloPrimeiro.length > 0 ? peloPrimeiro : servem;
  if (nomes.length === 1 && dataRef) {
    achados = achados.filter((m) => m.atendimentos.some((d) => diasEntre(d, dataRef) <= DIAS_SO_COM_UM_NOME));
  }
  return achados.length === 1 ? achados[0] : null;
}

/** Nos trechos ainda sem link, liga a primeira menção a cada médico, menos os do próprio registro. */
function ligarMedicos(trechos: Trecho[], medicos: MedicoCitavel[], dataRef: string | null, proprios: Set<unknown>): Trecho[] {
  const vistos = new Set(proprios);
  return trechos.flatMap((t) => {
    if (t.href) return [t];
    const partes: Trecho[] = [];
    let pos = 0;
    for (const m of t.texto.matchAll(MEDICO_CITADO)) {
      const medico = medicoCitado(m[0], medicos, dataRef);
      if (!medico || vistos.has(medico.id)) continue;
      vistos.add(medico.id);
      if (m.index > pos) partes.push({ texto: t.texto.slice(pos, m.index) });
      partes.push({ texto: m[0], href: `/medicos/${medico.id}` });
      pos = m.index + m[0].length;
    }
    if (pos < t.texto.length) partes.push({ texto: t.texto.slice(pos) });
    return partes;
  });
}

/**
 * Quebra o texto em trechos; as menções a registros conhecidos ganham href.
 * "medicosProprios": os médicos do registro, que já aparecem com link nos campos dele.
 */
export function ligarRegistros(
  texto: string,
  citaveis: Citaveis,
  dataRef: string | null,
  idProprio?: string,
  medicosProprios: unknown[] = [],
): Trecho[] {
  const trechos: Trecho[] = [];
  let pos = 0;
  for (const m of texto.matchAll(MENCAO)) {
    const [mencao, consulta, ocorrencia, diaInicial, tipoExame, exame, dia, mes, ano] = m;
    const ligar = (ini: number, trecho: string, d: string, me: string, a: string | undefined) => {
      const fim = ini + trecho.length;
      let href: string | null = null;
      if (consulta) {
        const c = escolher(doDia(citaveis.consultas, d, me, a, dataRef), trecho, fraseEmVolta(texto, ini, fim), idProprio);
        href = c && `/consultas/${c.id}`;
      } else if (ocorrencia) {
        href = citadaNoDia(ocorrencia, citaveis, d, me, a, dataRef);
      } else {
        const achados = doDia(citaveis.exames ?? [], d, me, a, dataRef).filter((e) => ehDoTipo(e, tipoExame ?? exame));
        href = achados.length === 1 ? `/exames/${achados[0].id}` : null;
      }
      if (!href || (idProprio && href.endsWith(`/${idProprio}`))) return;
      if (ini > pos) trechos.push({ texto: texto.slice(pos, ini) });
      trechos.push({ texto: trecho, href });
      pos = fim;
    };
    ligar(m.index, mencao, diaInicial ?? dia, mes, ano); // "internação de 24 a 29/12": pelo dia da entrada
    if (consulta && !/s$/i.test(consulta)) continue;
    let fim = m.index + mencao.length;
    for (let o = OUTRA_DATA.exec(texto.slice(fim)); o; o = OUTRA_DATA.exec(texto.slice(fim))) {
      const data = o[0].slice(o[0].search(/\d{1,2}\/\d{1,2}(?:\/\d+)?$/));
      fim += o[0].length;
      ligar(fim - data.length, data, o[1], o[2], o[3]);
    }
  }
  if (pos < texto.length) trechos.push({ texto: texto.slice(pos) });
  return ligarMedicos(trechos, citaveis.medicos ?? [], dataRef, new Set([idProprio, ...medicosProprios]));
}
