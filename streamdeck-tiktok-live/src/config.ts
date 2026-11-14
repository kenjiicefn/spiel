// Globale Einstellungen (gelten fuer alle Tasten), werden in der Einstellungsseite gepflegt.
export interface Config {
  username: string;       // TikTok-Name ohne @
  perDiamond: number;     // Auszahlungswert pro Diamant in Zielwaehrung
  currency: string;       // Symbol, z. B. "€"
  signApiKey?: string;    // optional: Euler-Stream API-Key (macht die Verbindung stabiler)
  soundPort: number;      // Port der Soundquelle (Standard 3010), fuer die Stumm-Taste
}

export const DEFAULTS: Config = { username: "", perDiamond: 0.005, currency: "€", soundPort: 3010 };

export function normalize(raw: Record<string, unknown> | undefined): Config {
  const r = raw || {};
  const user = String(r.username ?? "").trim().replace(/^@+/, "");
  const rate = Number(String(r.perDiamond ?? "").replace(",", "."));
  const cur = String(r.currency ?? "").trim().slice(0, 4);
  const key = String(r.signApiKey ?? "").trim();
  const port = Math.round(Number(r.soundPort));
  return {
    username: user,
    perDiamond: Number.isFinite(rate) && rate >= 0 && String(r.perDiamond ?? "") !== "" ? rate : DEFAULTS.perDiamond,
    currency: cur || DEFAULTS.currency,
    soundPort: Number.isFinite(port) && port >= 1024 && port <= 65535 ? port : DEFAULTS.soundPort,
    ...(key ? { signApiKey: key } : {}),
  };
}
