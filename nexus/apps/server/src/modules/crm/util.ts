import { sql } from "../../lib/db.js";
import { requireGuildPerm } from "../../lib/access.js";
import { P } from "../../lib/perms.js";
import { emitToGuild } from "../../lib/realtime.js";

/** Zeitzone für „heute“, Monatsgrenzen usw. (Zielgruppe: Deutschland). */
export const TZ = "Europe/Berlin";

export const canRead = (uid: string, gid: string) => requireGuildPerm(uid, gid, P.VIEW_CHANNEL);
export const canWrite = (uid: string, gid: string) => requireGuildPerm(uid, gid, P.MANAGE_DATA);
export const canAdmin = (uid: string, gid: string) => requireGuildPerm(uid, gid, P.MANAGE_GUILD);

export const notify = (gid: string, module: "crm" | "invoices") => emitToGuild(gid, "hub:update", { guildId: gid, module });

const DATE_KEYS = new Set(["birthday", "expected_close", "issue_date", "due_date", "service_date", "service_end", "paid_on", "start_date", "end_date", "next_run", "last_run", "new_due_date", "last_dunned_on", "sent_on"]);
const NUM_KEYS = new Set(["quantity", "discount_percent"]);

/** Postgres-Zeilen JSON-freundlich machen: bigint/numeric → Number, date → "YYYY-MM-DD". */
export function norm<T = any>(row: any): T {
  if (!row) return row;
  const out: any = {};
  for (const [k, v] of Object.entries(row)) {
    if (v instanceof Date && DATE_KEYS.has(k)) out[k] = v.toISOString().slice(0, 10);
    else if (v != null && (k.endsWith("_cents") || NUM_KEYS.has(k)) && typeof v !== "number") out[k] = Number(v);
    else out[k] = v;
  }
  return out;
}
export const normAll = <T = any>(rows: readonly any[]): T[] => rows.map((r) => norm<T>(r));

/** Heutiges Datum in Berlin als YYYY-MM-DD. */
export function todayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** Zähler atomar hochzählen (innerhalb der laufenden Transaktion → lückenlos). */
export async function nextCounter(tx: any, gid: string, kind: string, year: number): Promise<number> {
  const [r] = await tx`INSERT INTO biz_counters (guild_id, kind, year, value) VALUES (${gid}, ${kind}, ${year}, 1)
    ON CONFLICT (guild_id, kind, year) DO UPDATE SET value = biz_counters.value + 1 RETURNING value`;
  return Number(r.value);
}

export const likeQ = (q: string) => "%" + q.replace(/[\\%_]/g, (m) => "\\" + m) + "%";
export const contactName = (c: { first_name?: string; last_name?: string; email?: string }) =>
  [c.first_name, c.last_name].filter(Boolean).join(" ").trim() || c.email || "Unbenannt";
