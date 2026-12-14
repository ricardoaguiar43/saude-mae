// Regras puras da gravação de consultas (sem APIs do navegador), testadas em tests/unit/gravacao.test.ts.

/** A cada quantos ms o MediaRecorder entrega um pedaço (salvo no aparelho). */
export const INTERVALO_PEDACO_MS = 10_000;
/** Uma parte nova a cada 60 min ou perto de 20 MB, para cada arquivo caber no limite de 25 MB. */
export const DURACAO_MAX_PARTE_MS = 60 * 60 * 1000;
export const BYTES_MAX_PARTE = 20 * 1024 * 1024;
export const BITS_POR_SEGUNDO = 32_000;

const PREFERIDOS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/** Primeiro formato que o aparelho grava; "" deixa o navegador escolher. */
export function escolherMime(suporta: (mime: string) => boolean): string {
  return PREFERIDOS.find((m) => suporta(m)) ?? "";
}

export function extensao(mime: string): string {
  const base = mime.split(";")[0];
  if (base === "audio/mp4") return "m4a";
  if (base === "audio/ogg") return "ogg";
  return "webm";
}

/** gravacao-AAAA-MM-DD-HHhMM-parte-N.ext, no horário de São Paulo do início da gravação. */
export function nomeDaParte(inicioMs: number, parte: number, mime: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    })
      .formatToParts(new Date(inicioMs))
      .map((x) => [x.type, x.value]),
  );
  return `gravacao-${p.year}-${p.month}-${p.day}-${p.hour}h${p.minute}-parte-${parte}.${extensao(mime)}`;
}

export function deveTrocarParte(bytes: number, duracaoMs: number): boolean {
  return bytes >= BYTES_MAX_PARTE || duracaoMs >= DURACAO_MAX_PARTE_MS;
}

/**
 * iPhone/iPad: o navegador para o microfone ao bloquear a tela ou trocar de app, então lá a gravação
 * é feita no app Gravador e anexada. O iPad se apresenta como "Macintosh" com tela de toque.
 */
export function ehIOS(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function formatarDuracao(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
