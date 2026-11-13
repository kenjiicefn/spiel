// Reine Statistik-Logik ohne Abhaengigkeiten (gut testbar).
export type ConnState = "idle" | "connecting" | "connected" | "waiting" | "error";

export interface Snapshot {
  conn: ConnState;
  connMessage: string;
  viewers: number;
  peakViewers: number;
  likes: number;
  followers: number;
  shares: number;
  giftEvents: number;
  diamonds: number;
  topGift: string;
  startedAt: number | null; // ms, Beginn der Session (erste Verbindung)
}

export class StatsStore {
  private s: Snapshot = StatsStore.empty();
  private followerIds = new Set<string>();
  private listeners = new Set<() => void>();
  private giftValue = new Map<string, number>();

  private static empty(): Snapshot {
    return { conn: "idle", connMessage: "", viewers: 0, peakViewers: 0, likes: 0, followers: 0, shares: 0, giftEvents: 0, diamonds: 0, topGift: "", startedAt: null };
  }

  get snapshot(): Readonly<Snapshot> { return this.s; }
  onChange(fn: () => void): () => void { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { for (const fn of this.listeners) fn(); }

  setConnection(conn: ConnState, message = "") {
    this.s.conn = conn; this.s.connMessage = message;
    if (conn === "connected" && this.s.startedAt === null) this.s.startedAt = Date.now();
    if (conn === "waiting" || conn === "error" || conn === "idle") this.s.viewers = 0;
    this.emit();
  }

  setViewers(n: number) {
    if (!Number.isFinite(n) || n < 0) return;
    this.s.viewers = Math.round(n);
    if (this.s.viewers > this.s.peakViewers) this.s.peakViewers = this.s.viewers;
    this.emit();
  }

  /** count = Likes dieses Ereignisses, total = Gesamtstand des Raums (falls bekannt) */
  addLikes(count: number, total?: number) {
    if (total && total > this.s.likes) this.s.likes = total;
    else if (count > 0) this.s.likes += count;
    this.emit();
  }

  addFollower(userId?: string) {
    if (userId) { if (this.followerIds.has(userId)) return; this.followerIds.add(userId); }
    this.s.followers++; this.emit();
  }

  addShare() { this.s.shares++; this.emit(); }

  addGift(name: string, diamondsEach: number, repeat = 1) {
    const total = Math.max(0, diamondsEach) * Math.max(1, repeat);
    this.s.giftEvents++;
    this.s.diamonds += total;
    const sum = (this.giftValue.get(name) || 0) + total;
    this.giftValue.set(name, sum);
    let best = this.s.topGift, bestV = this.giftValue.get(best) || 0;
    if (sum > bestV) best = name;
    this.s.topGift = best;
    this.emit();
  }

  reset() {
    const { conn, connMessage } = this.s;
    this.s = StatsStore.empty();
    this.s.conn = conn; this.s.connMessage = connMessage;
    if (conn === "connected") this.s.startedAt = Date.now();
    this.followerIds.clear(); this.giftValue.clear();
    this.emit();
  }
}

/** Geschaetzte Einnahmen: Diamanten * Wert pro Diamant (in der Zielwaehrung). */
export function earnings(diamonds: number, perDiamond: number): number {
  return Math.max(0, diamonds) * Math.max(0, perDiamond);
}

/**
 * Aktuelle Zuschauer aus einem roomUser-Ereignis.
 * `total` (bzw. aelter `viewerCount`) = Leute, die JETZT zuschauen.
 * `totalUser` und `popularity` sind Gesamtzahlen/Beliebtheit ueber den ganzen Live und duerfen NICHT als Ersatz dienen.
 */
export function currentViewers(d: Record<string, unknown> | null | undefined): number | null {
  if (!d) return null;
  for (const k of ["viewerCount", "total"]) {
    const v = d[k];
    if (v === undefined || v === null || v === "") continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) return Math.round(n);
  }
  return null;
}
