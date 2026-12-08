// Datas sempre no fuso de São Paulo.
export const FUSO = "America/Sao_Paulo";

const fmtData = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const fmtDataLonga = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const fmtMesAno = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const fmtDataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const fmtPartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** "2026-03-05" -> "05/03/2026". Com aproximada, mostra só mês e ano ("março de 2026"). */
export function formatarData(data: string | null | undefined, aproximada = false): string {
  if (!data) return "—";
  const d = new Date(`${data.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return data;
  return aproximada ? `~ ${fmtMesAno.format(d)}` : fmtData.format(d);
}

export function formatarDataLonga(data: string | null | undefined): string {
  if (!data) return "—";
  return fmtDataLonga.format(new Date(`${data.slice(0, 10)}T00:00:00Z`));
}

/** timestamptz -> "05/03/2026 14:30" em São Paulo. */
export function formatarDataHora(ts: string | null | undefined, aproximada = false): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  if (aproximada) return formatarData(dataLocal(ts), true);
  return fmtDataHora.format(d).replace(",", "");
}

function partes(d: Date) {
  const p = Object.fromEntries(fmtPartes.formatToParts(d).map((x) => [x.type, x.value]));
  return p as Record<"year" | "month" | "day" | "hour" | "minute", string>;
}

/** timestamptz -> "YYYY-MM-DD" (data em São Paulo). */
export function dataLocal(ts: string | Date): string {
  const p = partes(new Date(ts));
  return `${p.year}-${p.month}-${p.day}`;
}

/** timestamptz -> valor de <input type="datetime-local"> em São Paulo. */
export function paraInputDataHora(ts: string | null | undefined): string {
  if (!ts) return "";
  const p = partes(new Date(ts));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Valor de <input type="datetime-local"> (horário de São Paulo, sem horário de verão desde 2019) -> ISO. */
export function deInputDataHora(valor: string): string {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor) ? `${valor}:00-03:00` : valor;
}

/** Hoje em São Paulo, "YYYY-MM-DD". */
export function hojeLocal(): string {
  return dataLocal(new Date());
}

export function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
