/** Reine Hilfen der Live-Zusammenarbeit (ohne Datenbank/Socket) – gut testbar. */
export const COLORS = ["#e5484d", "#2f7de1", "#30a46c", "#f59e0b", "#8e4ec6", "#12a594", "#e93d82", "#f76b15"];
export const PEER_TIMEOUT_MS = 60_000;
export const MAX_ROOMS_PER_SOCKET = 3;
export const MAX_PEERS_PER_ROOM = 50;

export type Kind = "doc" | "table";
export const roomName = (kind: Kind, id: string) => `collab:${kind}:${id}`;

/** Farbe für eine Person im Raum: stabil per Hash, bei Kollision die nächste freie. */
export function pickColor(userId: string, taken: Set<string>): string {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = (h * 31 + userId.charCodeAt(i)) >>> 0;
  for (let k = 0; k < COLORS.length; k++) { const c = COLORS[(h + k) % COLORS.length]; if (!taken.has(c)) return c; }
  return COLORS[h % COLORS.length];
}

/** Token-Bucket: `rate` Ereignisse/Sekunde, Stoß bis `burst`. */
export function makeBucket(rate: number, burst: number, now: () => number = Date.now) {
  let tokens = burst, last = now();
  return () => {
    const t = now();
    tokens = Math.min(burst, tokens + ((t - last) / 1000) * rate); last = t;
    if (tokens < 1) return false;
    tokens -= 1; return true;
  };
}

/** Serialisiert Aufgaben pro Schlüssel (eine Server-Instanz): verhindert Lost-Updates beim Prüfen+Schreiben. */
const chains = new Map<string, Promise<unknown>>();
export function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = chains.get(key) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.catch(() => {});
  chains.set(key, tail);
  void tail.then(() => { if (chains.get(key) === tail) chains.delete(key); });
  return run;
}

/** Zellwert für Vergleiche: leer/undefined/"" → null, sonst JSON-Text. */
export const cellKey = (v: unknown): string => (v === undefined || v === null || v === "" ? "null" : JSON.stringify(v));

const clampInt = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : null);

/** Prüft/kürzt den Zustand, den ein Client über den Socket meldet. Alles Unbekannte fliegt raus. */
export interface PeerState { editing: boolean; section: string | null; cursor: { a: number; b: number } | null; cell: { rowId: string; fieldId: string } | null }
export function sanitizeState(p: any): PeerState | null {
  if (!p || typeof p !== "object") return null;
  const a = clampInt(p.cursor?.a, 1_000_000), b = clampInt(p.cursor?.b, 1_000_000);
  const cell = p.cell && typeof p.cell.rowId === "string" && typeof p.cell.fieldId === "string" && p.cell.rowId.length <= 64 && p.cell.fieldId.length <= 64 ? { rowId: p.cell.rowId, fieldId: p.cell.fieldId } : null;
  return {
    editing: p.editing === true,
    section: typeof p.section === "string" && p.section.trim() ? p.section.trim().slice(0, 80) : null,
    cursor: a !== null && b !== null ? { a, b } : null,
    cell,
  };
}
