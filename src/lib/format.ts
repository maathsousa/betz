const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const odd = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const money = (n: number) => brl.format(n);
/** Sem centavos quando o valor é redondo: R$ 200 em vez de R$ 200,00. */
export const moneyShort = (n: number) => (Number.isInteger(n) ? `R$ ${n.toLocaleString("pt-BR")}` : brl.format(n));
export const fmtOdd = (n: number) => odd.format(n);
export const signedMoney = (n: number) => (n > 0 ? "+" : n < 0 ? "−" : "") + brl.format(Math.abs(n));

const TZ = "America/Sao_Paulo";

export function fmtDate(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: TZ }).replace(".", "");
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  return `${day}, ${time}`;
}

export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
}

export function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

/** Converte "2026-11-25T19:30" (horário de Brasília vindo de input datetime-local) para ISO. */
export function brInputToIso(v: string) {
  if (!v) return "";
  return new Date(`${v}:00-03:00`).toISOString();
}

export function isoToBrInput(iso: string) {
  const d = new Date(new Date(iso).getTime() - 3 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}
