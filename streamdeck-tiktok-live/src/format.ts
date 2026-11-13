// Zahlen- und Geldformate fuer die Tasten (deutsche Schreibweise, kurz genug fuer 144 px).
const de = (n: number, digits: number) => n.toFixed(digits).replace(".", ",");

/** 987 -> "987", 1234 -> "1,2K", 15400 -> "15K", 2300000 -> "2,3M" */
export function compact(n: number): string {
  n = Math.max(0, Math.round(n || 0));
  if (n < 1000) return String(n);
  if (n < 10_000) return de(n / 1000, 1).replace(/,0$/, "") + "K";
  if (n < 1_000_000) return Math.round(n / 1000) + "K";
  return de(n / 1_000_000, 1).replace(/,0$/, "") + "M";
}

/** 12.345 -> "12,35", 1234 -> "1,2K" (ohne Waehrungszeichen) */
export function moneyValue(v: number): string {
  v = Math.max(0, v || 0);
  if (v < 1000) return de(v, 2);
  return compact(v);
}

export function money(v: number, symbol: string): string {
  return `${moneyValue(v)} ${symbol}`.trim();
}

/** Sekunden -> "1:05:09" oder "5:09" */
export function duration(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? h + ":" : "") + mm + ":" + String(sec).padStart(2, "0");
}
