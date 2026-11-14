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
  clipDevice: string;     // Ausgabegeraet fuer die Saetze: "auto" (CABLE Input wenn vorhanden, sonst Lautsprecher), "default" (Lautsprecher) oder ein Geraetename
  clipMinMin: number;     // Saetze: frueheste Minute bis zum naechsten Satz
  clipMaxMin: number;     // spaetestens nach so vielen Minuten
  clipOnlyMuted: boolean; // Saetze nur abspielen, solange das Mikrofon stumm ist (du bist weg)
}

export const DEFAULTS: Config = { username: "", perDiamond: 0.005, currency: "€", micId: "default", keepAlive: true, keepAliveMin: 20, pulseSec: 3, clipDevice: "auto", clipMinMin: 3, clipMaxMin: 4, clipOnlyMuted: true };

export function normalize(raw: Record<string, unknown> | undefined): Config {
  const r = raw || {};
  const user = String(r.username ?? "").trim().replace(/^@+/, "");
  const rate = Number(String(r.perDiamond ?? "").replace(",", "."));
  const cur = String(r.currency ?? "").trim().slice(0, 4);
  const key = String(r.signApiKey ?? "").trim();
  const mic = String(r.micId ?? "").trim();
  const min = Number(String(r.keepAliveMin ?? "").replace(",", "."));
  const pulse = Number(String(r.pulseSec ?? "").replace(",", "."));
  const cmin = Number(String(r.clipMinMin ?? "").replace(",", "."));
  const cmax = Number(String(r.clipMaxMin ?? "").replace(",", "."));
  const okMin = Number.isFinite(cmin) && cmin >= 0.5 && cmin <= 120 ? cmin : DEFAULTS.clipMinMin;
  const okMax = Number.isFinite(cmax) && cmax >= 0.5 && cmax <= 120 ? cmax : Math.max(DEFAULTS.clipMaxMin, okMin);
  return {
    username: user,
    perDiamond: Number.isFinite(rate) && rate >= 0 && String(r.perDiamond ?? "") !== "" ? rate : DEFAULTS.perDiamond,
    currency: cur || DEFAULTS.currency,
    micId: mic || DEFAULTS.micId,
    keepAlive: r.keepAlive === undefined ? DEFAULTS.keepAlive : r.keepAlive === true || r.keepAlive === "true",
    keepAliveMin: Number.isFinite(min) && min >= 1 && min <= 120 ? min : DEFAULTS.keepAliveMin,
    pulseSec: Number.isFinite(pulse) && pulse >= 1 && pulse <= 30 ? pulse : DEFAULTS.pulseSec,
    clipDevice: String(r.clipDevice ?? "").trim() || DEFAULTS.clipDevice,
    clipMinMin: okMin,
    clipMaxMin: Math.max(okMin, okMax),
    clipOnlyMuted: r.clipOnlyMuted === undefined ? DEFAULTS.clipOnlyMuted : r.clipOnlyMuted === true || r.clipOnlyMuted === "true",
    ...(key ? { signApiKey: key } : {}),
  };
}
