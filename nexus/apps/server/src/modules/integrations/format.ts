/** Webhook-Ereignisse → schön formatierte Chat-Nachricht (reine Funktionen). */
import type { SignatureKind, WebhookDef, WebhookEvent } from "./providers/types.js";
import { providerById } from "./providers.js";

export interface Formatted { summary: string; message: string; payment?: { amountCents: number; currency: string; invoiceNumber?: string } }

const ZERO_DECIMAL = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);
export function money(minor: number, currency = "eur"): string {
  const cur = currency.toUpperCase();
  const v = ZERO_DECIMAL.has(currency.toLowerCase()) ? minor : minor / 100;
  try { return new Intl.NumberFormat("de-DE", { style: "currency", currency: cur }).format(v); } catch { return `${v.toFixed(2)} ${cur}`; }
}
/** „89.90“ (Shopify/Woo, Hauptwährungseinheit als String) → Cent. */
export const majorToMinor = (s: unknown) => Math.round(Number(s ?? 0) * 100);

const clip = (s: unknown, n = 140) => { const t = String(s ?? "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const esc = (s: unknown, n = 140) => clip(s, n).replace(/([*_`|<>[\]])/g, "\\$1");
const lines = (...l: (string | false | null | undefined)[]) => l.filter(Boolean).join("\n");

function invoiceNumberFrom(o: any): string | undefined {
  const m = o?.metadata ?? {};
  const v = m.invoice_number ?? m.invoiceNumber ?? m.rechnungsnummer ?? m.invoice ?? m.nexus_invoice;
  return v ? String(v).trim() : undefined;
}

function stripe(type: string, body: any): Formatted {
  const o = body?.data?.object ?? {};
  const live = body?.livemode === false ? " · Testmodus" : "";
  if (type === "checkout.session.completed" || type === "invoice.paid" || type === "payment_intent.succeeded") {
    const cents = Number(o.amount_total ?? o.amount_paid ?? o.amount_received ?? o.amount ?? 0);
    const currency = String(o.currency ?? "eur");
    const who = o.customer_details?.name ?? o.customer_name ?? o.shipping?.name ?? o.billing_details?.name;
    const mail = o.customer_details?.email ?? o.customer_email ?? o.receipt_email;
    const invoiceNumber = invoiceNumberFrom(o) ?? (type === "invoice.paid" ? invoiceNumberFrom(o.subscription_details) : undefined);
    const ref = type === "invoice.paid" && o.number ? `Stripe-Rechnung ${esc(o.number)}` : o.description ? esc(o.description) : undefined;
    return {
      summary: `Zahlung ${money(cents, currency)}${who ? ` von ${clip(who, 40)}` : ""}`,
      message: lines(
        `💶 **Zahlung eingegangen** · ${money(cents, currency)}${live}`,
        (who || mail) && `Von: ${who ? esc(who) : ""}${who && mail ? " · " : ""}${mail ? esc(mail) : ""}`,
        ref && `Betreff: ${ref}`,
        invoiceNumber && `Rechnungsnummer: **${esc(invoiceNumber)}**`,
        o.hosted_invoice_url && `[Rechnung bei Stripe ansehen](${o.hosted_invoice_url})`,
      ),
      payment: { amountCents: cents, currency, invoiceNumber },
    };
  }
  if (type === "charge.refunded") {
    const cents = Number(o.amount_refunded ?? 0);
    return { summary: `Rückerstattung ${money(cents, o.currency)}`, message: lines(`↩️ **Rückerstattung** · ${money(cents, o.currency ?? "eur")}${live}`, o.billing_details?.name && `Kunde: ${esc(o.billing_details.name)}`) };
  }
  return { summary: type || "Stripe-Ereignis", message: `🔔 **Stripe:** ${esc(type)}${live}` };
}

function order(kind: "shopify" | "woocommerce", type: string, b: any): Formatted {
  const isWoo = kind === "woocommerce";
  const nr = isWoo ? `#${b.number ?? b.id ?? "?"}` : b.name ?? `#${b.order_number ?? b.id ?? "?"}`;
  const currency = String(b.currency ?? "EUR");
  const total = majorToMinor(isWoo ? b.total : b.current_total_price ?? b.total_price);
  const cust = isWoo ? [b.billing?.first_name, b.billing?.last_name].filter(Boolean).join(" ") : [b.customer?.first_name, b.customer?.last_name].filter(Boolean).join(" ");
  const mail = isWoo ? b.billing?.email : b.email ?? b.customer?.email;
  const city = isWoo ? b.shipping?.city || b.billing?.city : b.shipping_address?.city;
  const items: any[] = Array.isArray(b.line_items) ? b.line_items : [];
  const shown = items.slice(0, 6).map((i) => `• ${Number(i.quantity ?? 1)}× ${esc(i.title ?? i.name ?? "Artikel")}${i.variant_title ? ` (${esc(i.variant_title)})` : ""}`);
  if (items.length > 6) shown.push(`• … und ${items.length - 6} weitere`);
  const paid = /paid/.test(type) || b.financial_status === "paid" || b.status === "processing";
  const head = /refund/.test(type) ? "↩️ **Rückerstattung**" : /paid/.test(type) ? `💶 **Bestellung ${esc(nr)} bezahlt**` : /updated/.test(type) ? `📝 **Bestellung ${esc(nr)} geändert**` : `🛒 **Neue Bestellung ${esc(nr)}**`;
  return {
    summary: `Bestellung ${nr} · ${money(total, currency)}`,
    message: lines(
      `${head} · ${money(total, currency)}`,
      ...shown,
      (cust || mail) && `Kunde: ${cust ? esc(cust) : ""}${cust && mail ? " · " : ""}${mail ? esc(mail) : ""}${city ? ` · ${esc(city)}` : ""}`,
      !/refund/.test(type) && `Status: ${paid ? "bezahlt ✓" : "offen"}`,
    ),
  };
}

function github(type: string, b: any): Formatted {
  const repo = b.repository?.full_name ?? "Repository";
  const who = b.sender?.login;
  if (type === "ping") return { summary: `Ping (${repo})`, message: `🏓 **GitHub verbunden** · ${esc(repo)}${b.zen ? `\n> ${esc(b.zen)}` : ""}` };
  if (type === "push") {
    const branch = String(b.ref ?? "").replace("refs/heads/", "");
    const commits: any[] = b.commits ?? [];
    return {
      summary: `${commits.length} Commit(s) → ${repo}@${branch}`,
      message: lines(`⬆️ **${commits.length} neue${commits.length === 1 ? "r Commit" : " Commits"}** in ${esc(repo)} · \`${esc(branch)}\`${who ? ` von ${esc(who)}` : ""}`,
        ...commits.slice(0, 5).map((c) => `• [\`${String(c.id).slice(0, 7)}\`](${c.url}) ${esc(String(c.message).split("\n")[0], 90)}`),
        commits.length > 5 && `• … und ${commits.length - 5} weitere`, b.compare && `[Änderungen ansehen](${b.compare})`),
    };
  }
  if (type === "pull_request" || type === "issues") {
    const it = b.pull_request ?? b.issue ?? {};
    const label = type === "pull_request" ? "Pull Request" : "Issue";
    const act: Record<string, string> = { opened: "eröffnet", closed: it.merged ? "gemergt" : "geschlossen", reopened: "wieder eröffnet", edited: "bearbeitet", ready_for_review: "bereit zur Prüfung" };
    return { summary: `${label} #${it.number} ${b.action}`, message: `${type === "pull_request" ? "🔀" : "🐞"} **${label} ${act[b.action] ?? esc(b.action)}** in ${esc(repo)}\n[#${it.number} ${esc(it.title)}](${it.html_url})${who ? ` · ${esc(who)}` : ""}` };
  }
  if (type === "release") return { summary: `Release ${b.release?.tag_name}`, message: `🚀 **Release ${esc(b.release?.tag_name)}** in ${esc(repo)}\n[${esc(b.release?.name || b.release?.tag_name)}](${b.release?.html_url})` };
  return { summary: `${type} (${repo})`, message: `🔔 **GitHub:** ${esc(type)} in ${esc(repo)}` };
}


// ------------------------------------------------------------------ Vorlagen aus der Registry (providers/*.ts)
const DE: Record<string, string> = {
  created: "erstellt", create: "erstellt", updated: "aktualisiert", update: "aktualisiert", change: "geändert", changed: "geändert", deleted: "gelöscht", delete: "gelöscht",
  remove: "entfernt", removed: "entfernt", added: "hinzugefügt", completed: "abgeschlossen", paid: "bezahlt", opened: "eröffnet", open: "offen", closed: "geschlossen",
  close: "geschlossen", merged: "gemergt", merge: "gemergt", reopened: "wieder eröffnet", reopen: "wieder eröffnet", approved: "freigegeben", approve: "freigegeben",
  canceled: "storniert", cancelled: "storniert", cancel: "abgebrochen", failed: "fehlgeschlagen", success: "erfolgreich", succeeded: "erfolgreich", pending: "ausstehend",
  running: "läuft", refunded: "erstattet", shipped: "versendet", delivered: "zugestellt", intransit: "unterwegs", outfordelivery: "in Zustellung", inforeceived: "angekündigt",
  availableforpickup: "abholbereit", exception: "Problem", attemptfail: "Zustellversuch gescheitert", expired: "abgelaufen", new: "neu", active: "aktiv", won: "gewonnen",
  lost: "verloren", solved: "gelöst", resolved: "gelöst", unresolved: "ungelöst", assigned: "zugewiesen", ignored: "ignoriert", archived: "archiviert", signed: "unterschrieben",
  declined: "abgelehnt", sent: "gesendet", viewed: "angesehen", ready: "bereit", error: "Fehler", building: "wird gebaut", skipped: "übersprungen", manual: "manuell",
  draft: "Entwurf", published: "veröffentlicht", scheduled: "geplant", authorized: "autorisiert", true: "ja", false: "nein", in: "eingehend", out: "ausgehend",
  inbound: "eingehend", outbound: "ausgehend", missed: "verpasst", busy: "besetzt", noanswer: "nicht angenommen", normalclearing: "normal beendet", congestion: "Netz überlastet",
  notfound: "Nummer unbekannt", forwarded: "weitergeleitet", great: "Super", okay: "Okay", "not good": "Nicht gut", critical: "kritisch", warning: "Warnung", resolve: "gelöst",
};
const translate = (v: unknown) => DE[String(v).toLowerCase().replace(/[\s_-]+/g, "")] ?? DE[String(v).toLowerCase()] ?? String(v);

const pathGet = (obj: any, path: string): any => (path === "$" ? obj : path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj));
const empty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "number" && Number.isNaN(v));
const resolve = (body: any, paths: string, ctx: Record<string, unknown>) => {
  for (const raw of paths.split(",")) { const p = raw.trim(); const v = p.startsWith("$") && p !== "$" ? ctx[p.slice(1)] : pathGet(body, p); if (!empty(v)) return v; }
  return undefined;
};
const fmtDate = (v: unknown) => {
  const n = typeof v === "number" || /^\d+$/.test(String(v)) ? Number(v) : NaN;
  const d = Number.isFinite(n) ? new Date(n < 1e12 ? n * 1000 : n) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });
};
const scalar = (x: any): string | undefined => {
  if (x == null || x === "") return undefined;
  if (typeof x !== "object") return String(x);
  if (Array.isArray(x)) return x.map(scalar).filter(Boolean).join(", ") || undefined;
  return scalar(x.label ?? x.labels ?? x.name ?? x.text ?? x.value);
};
/** Formular-Antworten (Typeform, Tally …) als Liste „• Frage: Antwort“. */
function fieldLines(arr: any[]): string {
  const out = arr.slice(0, 8).map((f) => {
    const label = f?.label ?? f?.title ?? f?.name ?? f?.field?.title ?? f?.field?.ref ?? f?.key ?? "Feld";
    const v = scalar(f?.value ?? f?.text ?? f?.email ?? f?.number ?? f?.boolean ?? f?.date ?? f?.url ?? f?.phone_number ?? f?.file_url ?? f?.choice ?? f?.choices);
    return `• **${esc(label, 60)}:** ${v == null ? "–" : esc(v, 200)}`;
  });
  if (arr.length > 8) out.push(`• … und ${arr.length - 8} weitere`);
  return out.join("\n");
}

function applyFilter(v: any, filter: string | undefined, arg: string | undefined, body: any, ctx: Record<string, unknown>): string | undefined {
  switch (filter) {
    case undefined: return typeof v === "object" ? clip(JSON.stringify(v), 120) : esc(v);
    case "money": case "major": {
      const cur = (arg && (resolve(body, arg, ctx) as string)) || (arg && /^[A-Za-z]{3}$/.test(arg) ? arg : "EUR");
      const n = filter === "major" ? majorToMinor(v) : Number(v);
      return Number.isFinite(n) ? money(n, String(cur)) : undefined;
    }
    case "link": { const u = String(v); return /^https?:\/\/[^\s)]+$/.test(u) ? `[${esc(arg || "Öffnen", 60)}](${u})` : undefined; }
    case "date": return fmtDate(v);
    case "de": return esc(translate(v));
    case "count": return Array.isArray(v) ? String(v.length) : undefined;
    case "join": {
      if (!Array.isArray(v)) return esc(v);
      const items = v.map((x) => (arg ? pathGet(x, arg) : scalar(x))).filter((x) => !empty(x)).map((x) => esc(x, 80));
      return items.length ? items.slice(0, 5).join(", ") + (items.length > 5 ? ` … (+${items.length - 5})` : "") : undefined;
    }
    case "code": return "`" + clip(v, 60).replace(/`/g, "'") + "`";
    case "short": return esc(String(v).slice(0, Number(arg) || 7));
    case "quote": return "> " + clip(String(v).replace(/<[^>]+>/g, " "), 600).replace(/\n/g, "\n> ");
    case "fields": return Array.isArray(v) ? fieldLines(v) : undefined;
    case "pre": return `${arg ?? ""}${esc(v)}`;
    default: return esc(v);
  }
}

const PLACEHOLDER = /\{([^{}|]+)(?:\|([a-z]+)(?::([^{}]*))?)?\}/g;
/** Eine Vorlagenzeile füllen. `missing` = mindestens ein Platzhalter war leer. */
export function renderLine(tpl: string, body: any, ctx: Record<string, unknown> = {}): { text: string; missing: boolean } {
  let missing = false;
  const text = tpl.replace(PLACEHOLDER, (_, paths: string, filter?: string, arg?: string) => {
    const v = resolve(body, paths, ctx);
    const out = empty(v) ? undefined : applyFilter(v, filter, arg, body, ctx);
    if (out == null || out === "") { missing = true; return ""; }
    return out;
  });
  return { text, missing };
}

/** Kanal-Nachricht aus Ereignis-Vorlage: erste Zeile bleibt immer, weitere entfallen bei leeren Platzhaltern. */
export function renderTemplate(ev: WebhookEvent, body: any, ctx: Record<string, unknown> = {}): { message: string; summary: string } {
  const lines = (ev.msg ?? []).map((l, i) => {
    const r = renderLine(l, body, ctx);
    if (i === 0) return r.text.replace(/\s+·\s*$/, "").replace(/\*\*\s*\*\*/g, "").replace(/ {2,}/g, " ").trim();
    return r.missing ? null : r.text;
  }).filter((l): l is string => !!l && !!l.trim());
  const head = lines[0] ?? ev.label;
  const summary = ev.summary ? renderLine(ev.summary, body, ctx).text : head.replace(/\*\*|\\(?=[*_`|<>[\]])/g, "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return { message: lines.join("\n"), summary: clip(summary || ev.label, 120) };
}

/** Betrag + Rechnungsnummer für „Rechnung bezahlt“ aus deklarierten Pfaden. */
function paymentFrom(w: WebhookDef, body: any): Formatted["payment"] {
  if (!w.payment) return undefined;
  const v = pathGet(body, w.payment.amount);
  const amountCents = w.payment.major ? majorToMinor(v) : Math.round(Number(v ?? 0));
  const currency = String(pathGet(body, w.payment.currency) ?? "EUR").toLowerCase();
  const inv = w.payment.invoice.map((p) => pathGet(body, p)).find((x) => !empty(x));
  return { amountCents: Number.isFinite(amountCents) ? amountCents : 0, currency, invoiceNumber: inv != null ? String(inv).trim() : undefined };
}

function fromRegistry(provider: string, hookName: string, type: string, body: any): Formatted | null {
  const def = providerById.get(provider);
  const w = def?.webhook;
  const ev = w?.events.find((e) => e.type === type && e.msg?.length);
  if (!def || !w || !ev) return null;
  const r = renderTemplate(ev, body ?? {}, { type, provider: def.name, hook: hookName });
  return { summary: r.summary, message: r.message, payment: ev.markPaid ? paymentFrom(w, body ?? {}) : undefined };
}

/** Beliebiges JSON übersichtlich zusammenfassen. */
export function summarizeJson(body: any, max = 12): string[] {
  if (body == null || typeof body !== "object") return [`\`${esc(body)}\``];
  const out: string[] = [];
  const entries = Object.entries(body).filter(([k]) => !["title", "text", "message", "event", "type"].includes(k));
  for (const [k, v] of entries.slice(0, max)) {
    let val: string;
    if (v == null) val = "–";
    else if (typeof v === "object") { const j = JSON.stringify(v); val = `\`${clip(j, 80)}\``; }
    else if (typeof v === "string" && /^https?:\/\//.test(v)) val = `[${clip(v, 60)}](${v})`;
    else val = esc(v);
    out.push(`• **${esc(k)}:** ${val}`);
  }
  if (entries.length > max) out.push(`• … ${entries.length - max} weitere Felder`);
  return out;
}

function generic(hookName: string, type: string, b: any): Formatted {
  const title = b?.title ?? b?.subject ?? b?.name;
  const text = b?.text ?? b?.message ?? b?.content ?? b?.description;
  return {
    summary: clip(title ?? text ?? type ?? "Ereignis", 80) || "Ereignis",
    message: lines(
      `📨 **${title ? esc(title) : esc(hookName)}**${type ? ` · \`${esc(type)}\`` : ""}`,
      text && (typeof text === "string" ? `> ${clip(text, 600).replace(/\n/g, "\n> ")}` : null),
      ...summarizeJson(b),
    ),
  };
}

export function formatEvent(kind: SignatureKind, provider: string, hookName: string, type: string, body: any): Formatted {
  if (provider === "stripe" || kind === "stripe") return stripe(type, body);
  const t = fromRegistry(provider, hookName, type, body);
  if (t) return t;
  if (kind === "shopify" || kind === "woocommerce") return order(kind, type, body ?? {});
  if (kind === "github") return github(type, body ?? {});
  return generic(hookName, type, body);
}

/** Beispiel-Ereignis für den „Testen“-Knopf. */
export function sampleEvent(provider: string, kind: SignatureKind): { type: string; body: any } {
  const now = Math.floor(Date.now() / 1000);
  const own = providerById.get(provider)?.webhook?.sample;
  if (own) return { type: own.type, body: structuredClone(own.body) };
  if (provider === "stripe" || kind === "stripe") return { type: "checkout.session.completed", body: { id: `evt_test_${now}`, type: "checkout.session.completed", livemode: false, created: now,
    data: { object: { object: "checkout.session", amount_total: 14900, currency: "eur", customer_details: { name: "Testkunde GmbH", email: "kunde@example.com" }, metadata: { invoice_number: "TEST-0001" } } } } };
  if (kind === "shopify") return { type: "orders/create", body: { id: 1, name: "#1001", total_price: "89.90", currency: "EUR", financial_status: "paid", email: "kunde@example.com",
    customer: { first_name: "Mia", last_name: "Muster" }, shipping_address: { city: "Berlin" }, line_items: [{ title: "Hoodie", quantity: 1, variant_title: "M" }, { title: "Sticker-Set", quantity: 2 }] } };
  if (kind === "woocommerce") return { type: "order.created", body: { id: 77, number: "77", total: "42.00", currency: "EUR", status: "processing", billing: { first_name: "Mia", last_name: "Muster", email: "kunde@example.com", city: "Köln" }, line_items: [{ name: "Kaffee 500 g", quantity: 2 }] } };
  if (kind === "github") return { type: "ping", body: { zen: "Keep it logically awesome.", repository: { full_name: "nexus/test" }, sender: { login: "nexus" } } };
  return { type: "test", body: { event: "test", title: "Test-Ereignis aus Nexus", text: "Wenn du das liest, funktioniert dein Webhook. 🎉", betrag: 149, kunde: "Testkunde GmbH", link: "https://example.com" } };
}
