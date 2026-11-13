// Globale Einstellungen (gelten fuer alle Tasten), werden in der Einstellungsseite gepflegt.
export interface Config {
  username: string;       // TikTok-Name ohne @
  perDiamond: number;     // Auszahlungswert pro Diamant in Zielwaehrung
  currency: string;       // Symbol, z. B. "€"
  signApiKey?: string;    // optional: Euler-Stream API-Key (macht die Verbindung stabiler)
}

export const DEFAULTS: Config = { username: "", perDiamond: 0.005, currency: "€" };

export function normalize(raw: Record<string, unknown> | undefined): Config {
  const r = raw || {};
  const user = String(r.username ?? "").trim().replace(/^@+/, "");
  const rate = Number(String(r.perDiamond ?? "").replace(",", "."));
  const cur = String(r.currency ?? "").trim().slice(0, 4);
  const key = String(r.signApiKey ?? "").trim();
  return {
    username: user,
    perDiamond: Number.isFinite(rate) && rate >= 0 && String(r.perDiamond ?? "") !== "" ? rate : DEFAULTS.perDiamond,
    currency: cur || DEFAULTS.currency,
    ...(key ? { signApiKey: key } : {}),
  };
}
