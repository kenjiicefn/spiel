/** Ruhezeiten/Fokus für Modul-Toasts: kleiner Cache über den gespeicherten Einstellungen (wird bei Änderungen verworfen). */
import { sql } from "./db.js";
import { normalizePrefs, toastSuppressed, type Prefs } from "./notifyLogic.js";

type Entry = { at: number; prefs: Prefs; focusUntil: Date | null };
const cache = new Map<string, Entry>();
const TTL = 15_000;

export function invalidateQuietCache(userId?: string) { if (userId) cache.delete(userId); else cache.clear(); }

async function load(userId: string): Promise<Entry> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < TTL) return hit;
  const [r] = await sql`SELECT data, focus_until FROM notification_prefs WHERE user_id = ${userId}`;
  const e = { at: Date.now(), prefs: normalizePrefs(r?.data), focusUntil: r?.focus_until ? new Date(r.focus_until) : null };
  if (cache.size > 5000) cache.clear();
  cache.set(userId, e);
  return e;
}

/** true = den Toast jetzt anzeigen. Bei Fehlern lieber anzeigen als verschlucken. */
export async function shouldShowToast(userId: string, ev: string, data: unknown, now = new Date()): Promise<boolean> {
  try { const e = await load(userId); return !toastSuppressed(e.prefs, ev, data, now, e.focusUntil); } catch { return true; }
}

/** Toasts ohne eigenen Posteingangs-Eintrag (Buchung, Stundenzettel, Veröffentlichung): bei Unterdrückung wenigstens im Posteingang festhalten. */
export function inboxFallback(ev: string, d: any): { title: string; body?: string; link?: Record<string, string> } | null {
  const t = String(d?.title ?? "").slice(0, 120);
  if (ev === "calendar:booking") return { title: d?.kind === "cancelled" ? `${d?.name ?? "Jemand"} hat die Buchung „${t}“ abgesagt` : `${d?.name ?? "Jemand"} hat „${t}“ gebucht`, link: { hub: "calendar" } };
  if (ev === "calendar:timesheet") return { title: `Stundenzettel: ${d?.name ?? "Jemand"} (${d?.status ?? ""})`.trim(), link: { hub: "calendar" } };
  if (ev === "social:notify" && d?.kind === "published") return { title: `Beitrag veröffentlicht: ${t}`, link: { hub: "social", ...(d?.postId ? { postId: String(d.postId) } : {}) } };
  if (ev === "social:notify" && d?.kind === "publish_failed") return { title: `Veröffentlichung fehlgeschlagen: ${t}`, body: String(d?.note ?? ""), link: { hub: "social", ...(d?.postId ? { postId: String(d.postId) } : {}) } };
  return null;
}

export async function showToastOrArchive(userId: string, ev: string, data: unknown): Promise<boolean> {
  if (await shouldShowToast(userId, ev, data)) return true;
  const f = inboxFallback(ev, data);
  if (f) {
    const g = (data as any)?.guildId;
    import("./notify.js").then((m) => m.notify(userId, "system", { ...f, guildId: typeof g === "string" ? g : null, dedupeKey: `toast:${ev}:${(data as any)?.postId ?? (data as any)?.start ?? ""}:${(data as any)?.kind ?? (data as any)?.status ?? ""}:${(data as any)?.name ?? ""}`, toast: false })).catch(() => {});
  }
  return false;
}
