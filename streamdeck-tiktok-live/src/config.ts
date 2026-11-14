// Globale Einstellungen (gelten fuer alle Tasten), werden in der Einstellungsseite gepflegt.
export interface Config {
  username: string;       // TikTok-Name ohne @
  perDiamond: number;     // Auszahlungswert pro Diamant in Zielwaehrung
  currency: string;       // Symbol, z. B. "€"
  signApiKey?: string;    // optional: Euler-Stream API-Key (macht die Verbindung stabiler)
  micId: string;          // Mikrofon fuer die Stumm-Taste ("default" = Windows-Standardmikrofon)
  keepAlive: boolean;     // beim Stummschalten regelmaessig kurz entstummen
  keepAliveMin: number;   // Abstand in Minuten
  pulseSec: number;       // so viele Sekunden bleibt es dann an
}

export const DEFAULTS: Config = { username: "", perDiamond: 0.005, currency: "€", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3 };

export function normalize(raw: Record<string, unknown> | undefined): Config {
  const r = raw || {};
  const user = String(r.username ?? "").trim().replace(/^@+/, "");
  const rate = Number(String(r.perDiamond ?? "").replace(",", "."));
  const cur = String(r.currency ?? "").trim().slice(0, 4);
  const key = String(r.signApiKey ?? "").trim();
  const mic = String(r.micId ?? "").trim();
  const min = Number(String(r.keepAliveMin ?? "").replace(",", "."));
  const pulse = Number(String(r.pulseSec ?? "").replace(",", "."));
  return {
    username: user,
    perDiamond: Number.isFinite(rate) && rate >= 0 && String(r.perDiamond ?? "") !== "" ? rate : DEFAULTS.perDiamond,
    currency: cur || DEFAULTS.currency,
    micId: mic || DEFAULTS.micId,
    keepAlive: r.keepAlive === undefined ? DEFAULTS.keepAlive : r.keepAlive === true || r.keepAlive === "true",
    keepAliveMin: Number.isFinite(min) && min >= 1 && min <= 120 ? min : DEFAULTS.keepAliveMin,
    pulseSec: Number.isFinite(pulse) && pulse >= 1 && pulse <= 30 ? pulse : DEFAULTS.pulseSec,
    ...(key ? { signApiKey: key } : {}),
  };
}
