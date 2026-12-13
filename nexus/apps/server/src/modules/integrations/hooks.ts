/** Eingehende Webhooks: Prüfen → Aktion (Kanal-Nachricht, Rechnung bezahlt) → Ereignisprotokoll. */
import { sql } from "../../lib/db.js";
import { decrypt } from "../../lib/crypto.js";
import { id } from "../../lib/ids.js";
import { createMessage } from "../../lib/messages.js";
import { emitToGuild } from "../../lib/realtime.js";
import { providerById } from "./providers.js";
import { verifySignature, eventTypeOf } from "./signatures.js";
import { formatEvent, money } from "./format.js";

export interface HookActions {
  /** Nur für generische Anbieter: Anfragen ohne Signatur annehmen (URL ist dann das Geheimnis). */
  allowUnsigned?: boolean;
  /** Unbekannte Ereignisse posten? */
  defaultPost?: boolean;
  events?: Record<string, { post?: boolean; markPaid?: boolean }>;
}

export function defaultActions(provider: string): HookActions {
  const def = providerById.get(provider);
  const events: HookActions["events"] = {};
  for (const e of def?.webhook?.events ?? []) events[e.type] = { post: true, ...(e.markPaid ? { markPaid: true } : {}) };
  // Stripe & Shops senden viele Ereignistypen: nur die bekannten posten
  const known = !!def?.webhook?.events.length && def.webhook.signature !== "github";
  return { allowUnsigned: false, defaultPost: !known, events };
}

const MAX_EVENTS = 100;

async function logEvent(hookId: string, e: { type: string; status: "ok" | "ignored" | "rejected" | "error"; summary: string; detail?: string; payload?: any; test?: boolean }) {
  let payload = e.payload;
  try { if (payload !== undefined && JSON.stringify(payload).length > 20_000) payload = { _gekürzt: true, vorschau: JSON.stringify(payload).slice(0, 2000) }; } catch { payload = null; }
  await sql`INSERT INTO integration_hook_events (hook_id, event_type, status, summary, detail, payload, test)
    VALUES (${hookId}, ${e.type.slice(0, 120)}, ${e.status}, ${e.summary.slice(0, 300)}, ${e.detail?.slice(0, 1000) ?? null}, ${payload === undefined ? null : sql.json(payload)}, ${!!e.test})`;
  await sql`DELETE FROM integration_hook_events WHERE hook_id = ${hookId} AND id NOT IN (SELECT id FROM integration_hook_events WHERE hook_id = ${hookId} ORDER BY id DESC LIMIT ${MAX_EVENTS})`;
  await sql`UPDATE integration_hooks SET last_event_at = now() WHERE id = ${hookId}`;
}

/** Rechnung mit passender Nummer als bezahlt markieren – nur wenn das Rechnungsmodul (biz_documents) vorhanden ist. */
export async function markInvoicePaid(guildId: string, number: string, amountCents: number, currency: string, actor: string | null, source = "Stripe"): Promise<{ ok: boolean; note: string }> {
  try {
    return await sql.begin(async (tx: any) => {
      const [d] = await tx`SELECT id, number, status, gross_cents, paid_cents, currency FROM biz_documents
        WHERE guild_id = ${guildId} AND kind = 'invoice' AND number = ${number} FOR UPDATE`;
      if (!d) return { ok: false, note: `Keine Rechnung mit Nummer ${number} gefunden` };
      if (d.status === "paid") return { ok: false, note: `Rechnung ${number} war bereits bezahlt` };
      if (!["sent", "overdue"].includes(d.status)) return { ok: false, note: `Rechnung ${number} ist nicht offen (Status ${d.status})` };
      if (String(d.currency ?? "EUR").toLowerCase() !== currency.toLowerCase()) return { ok: false, note: `Währung passt nicht (${currency.toUpperCase()} statt ${d.currency})` };
      const gross = Number(d.gross_cents), before = Number(d.paid_cents);
      const amount = Math.min(amountCents > 0 ? amountCents : gross - before, gross - before);
      if (amount <= 0) return { ok: false, note: "Nichts mehr offen" };
      const paid = before + amount, full = paid >= gross;
      await tx`INSERT INTO biz_payments (id, document_id, amount_cents, note, created_by) VALUES (${id()}, ${d.id}, ${amount}, ${`${source} (automatisch)`}, ${actor})`;
      await tx`UPDATE biz_documents SET paid_cents = ${paid}, status = ${full ? "paid" : d.status}, paid_at = ${full ? tx`now()` : null}, updated_at = now() WHERE id = ${d.id}`;
      return { ok: true, note: full ? `Rechnung ${number} als bezahlt markiert ✓` : `Teilzahlung ${money(amount, currency)} auf Rechnung ${number} verbucht` };
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (/does not exist|existiert nicht/.test(msg)) return { ok: false, note: "Rechnungsmodul nicht verfügbar" };
    return { ok: false, note: `Rechnung konnte nicht markiert werden: ${msg.slice(0, 120)}` };
  }
}

/** Einfache multipart/form-data-Auswertung (nur Textfelder, z. B. Jotform). */
export function parseMultipart(text: string, contentType: string): Record<string, string> | null {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!m) return null;
  const boundary = `--${(m[1] ?? m[2]).trim()}`;
  const out: Record<string, string> = {};
  for (const part of text.split(boundary)) {
    const idx = part.indexOf("\r\n\r\n");
    if (idx < 0) continue;
    const head = part.slice(0, idx), value = part.slice(idx + 4).replace(/\r\n$/, "");
    const name = /name="([^"]*)"/i.exec(head)?.[1];
    if (!name || /filename=/i.test(head)) continue;
    out[name] = value.slice(0, 20_000);
  }
  if (out.rawRequest) { try { Object.assign(out, { answers: JSON.parse(out.rawRequest) }); } catch { /* egal */ } delete out.rawRequest; }
  return out;
}

function parseBody(raw: Buffer, contentType: string | undefined): any {
  const text = raw.toString("utf8");
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch { /* weiter */ }
  if ((contentType ?? "").includes("multipart/form-data")) { const mp = parseMultipart(text, contentType!); if (mp) return mp; }
  if ((contentType ?? "").includes("x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(text));
  return { text: text.slice(0, 2000) };
}

export async function ensureHookBot(hook: { id: string; name: string; provider: string }) {
  const def = providerById.get(hook.provider);
  const botId = `hook_${hook.id}`;
  await sql`INSERT INTO users (id, username, display_name, is_bot, accent_color) VALUES (${botId}, ${botId}, ${hook.name}, true, ${def?.color ?? "#0a84ff"})
    ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name, accent_color = EXCLUDED.accent_color`;
  return botId;
}

export type HookResult = { code: number; body: Record<string, unknown> };

export async function processHook(hookId: string, raw: Buffer, headers: Record<string, string | string[] | undefined>, pathToken?: string): Promise<HookResult> {
  const [hook] = await sql`SELECT * FROM integration_hooks WHERE id = ${hookId}`;
  if (!hook || !hook.enabled) return { code: 404, body: { error: "Unbekannter oder deaktivierter Webhook" } };
  const def = providerById.get(hook.provider);
  const kind = def?.webhook?.signature ?? "generic";
  const actions: HookActions = hook.actions ?? {};
  const test = String(headers["x-nexus-test"] ?? "") === "1";
  const secret = decrypt(hook.secret);
  const body = parseBody(raw, headers["content-type"] as string | undefined);
  const type = eventTypeOf(kind, headers, body, def?.webhook?.event) || "unbekannt";

  const unsignedAllowed = kind === "generic" && actions.allowUnsigned;
  if (!unsignedAllowed) {
    const v = verifySignature(kind, raw, headers, secret, undefined, def?.webhook?.spec, pathToken);
    if (!v.ok) {
      await logEvent(hookId, { type, status: "rejected", summary: "Signatur abgelehnt", detail: v.reason, test });
      emitToGuild(hook.guild_id, "hub:update", { guildId: hook.guild_id, module: "connectors" });
      return { code: 401, body: { error: `Signatur ungültig: ${v.reason}` } };
    }
  }

  // Doppelte Zustellung (Retries) erkennen
  if (body?.id && typeof body.id === "string") {
    const [dup] = await sql`SELECT 1 FROM integration_hook_events WHERE hook_id = ${hookId} AND status = 'ok' AND payload->>'id' = ${body.id} LIMIT 1`;
    if (dup) return { code: 200, body: { ok: true, duplicate: true } };
  }

  const rule = actions.events?.[type] ?? (actions.defaultPost ? { post: true } : undefined);
  const f = formatEvent(kind, hook.provider, hook.name, type, body);
  if (!rule || (!rule.post && !rule.markPaid)) {
    await logEvent(hookId, { type, status: "ignored", summary: f.summary, detail: "Für dieses Ereignis ist keine Aktion eingestellt", payload: body, test });
    emitToGuild(hook.guild_id, "hub:update", { guildId: hook.guild_id, module: "connectors" });
    return { code: 200, body: { ok: true, ignored: true } };
  }
  const notes: string[] = [];
  try {
    let paidNote: string | undefined;
    if (rule.markPaid && f.payment?.invoiceNumber) {
      const r = await markInvoicePaid(hook.guild_id, f.payment.invoiceNumber, f.payment.amountCents, f.payment.currency, hook.created_by, def?.name ?? "Webhook");
      paidNote = r.note; notes.push(r.note);
      if (r.ok) emitToGuild(hook.guild_id, "hub:update", { guildId: hook.guild_id, module: "invoices" });
    }
    if (rule.post) {
      if (!hook.channel_id) notes.push("Kein Kanal gewählt – nichts gepostet");
      else {
        const botId = await ensureHookBot(hook as any);
        let content = f.message + (paidNote ? `\n${paidNote.endsWith("✓") ? "✅ " : "ℹ️ "}${paidNote}` : "") + (test ? "\n_Test-Ereignis_" : "");
        if (content.length > 3900) content = content.slice(0, 3890) + " …";
        await createMessage({ channelId: hook.channel_id, authorId: botId, content, data: { integration: { hookId, provider: hook.provider, event: type } } });
        notes.push("In Kanal gepostet");
      }
    }
    await logEvent(hookId, { type, status: "ok", summary: f.summary, detail: notes.join(" · "), payload: body, test });
  } catch (e) {
    await logEvent(hookId, { type, status: "error", summary: f.summary, detail: (e as Error).message, payload: body, test });
    emitToGuild(hook.guild_id, "hub:update", { guildId: hook.guild_id, module: "connectors" });
    return { code: 500, body: { error: "Verarbeitung fehlgeschlagen" } };
  }
  emitToGuild(hook.guild_id, "hub:update", { guildId: hook.guild_id, module: "connectors" });
  return { code: 200, body: { ok: true } };
}
