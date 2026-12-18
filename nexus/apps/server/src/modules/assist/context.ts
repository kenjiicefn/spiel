/** Assist: liest das Quellobjekt (mit den Rechten der Person!) und baut den Datenblock für den Prompt. */
import { sql } from "../../lib/db.js";
import { bad, forbid, notFound, channelPerms } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { serializeMessages } from "../../lib/messages.js";
import * as crm from "../crm/crmService.js";
import * as inv from "../crm/invoiceService.js";
import * as plus from "../crm/plusService.js";
import { formatCents } from "../crm/calc.js";
import * as mail from "../mail/service.js";
import * as meet from "../meetings/service.js";
import { canViewContent } from "../meetings/logic.js";
import * as work from "../work/service.js";
import { STATUS_LABEL, todayIn, addDays, weekStart } from "../work/logic.js";
import { makeCtx, runMetrics } from "../reports/service.js";
import { resolveRange, fmtValue, fmtDe, METRIC_BY_ID, isPreset, type Preset } from "../reports/logic.js";
import { asDate } from "./actions.js";

export interface Loaded {
  guildId: string;
  /** Kurztitel für Kopfzeile der Vorschau („Angebot für Müller GmbH“) */
  title: string;
  data: string;
  /** Kurze Liste, worauf sich Claude gestützt hat (wird in der Vorschau angezeigt) */
  sources: string[];
  vars?: Record<string, string>;
  /** Vorbelegung für die Vorschau (z. B. Empfänger) */
  defaults?: Record<string, unknown>;
}

const TZ = "Europe/Berlin";
const day = (d: any) => (d ? new Date(d).toLocaleDateString("de-DE", { timeZone: TZ }) : "–");
const clip = (s: unknown, n: number) => { const t = String(s ?? "").trim(); return t.length > n ? t.slice(0, n) + " …" : t; };
const addr = (a: any) => (a?.name ? `${a.name} <${a.address}>` : a?.address ?? "");

async function members(gid: string) {
  return (await sql`SELECT u.id, u.display_name FROM members m JOIN users u ON u.id = m.user_id WHERE m.guild_id = ${gid} AND NOT u.is_bot ORDER BY lower(u.display_name) LIMIT 100`) as any[];
}

// ------------------------------------------------------------------ CRM
async function crmSubject(uid: string, ref: Record<string, string>) {
  const gidOf = async (table: string, rid: string) => {
    const [r] = await sql`SELECT guild_id FROM ${sql(table)} WHERE id = ${rid}`;
    if (!r) throw notFound("Datensatz nicht gefunden");
    return r.guild_id as string;
  };
  if (ref.deal_id) return { gid: await gidOf("crm_deals", ref.deal_id) };
  if (ref.company_id) return { gid: await gidOf("crm_companies", ref.company_id) };
  return { gid: await gidOf("crm_contacts", ref.contact_id) };
}

async function crmBlock(uid: string, gid: string, ref: Record<string, string>) {
  const lines: string[] = []; const sources: string[] = [];
  let companyId = ref.company_id ?? null, contactId = ref.contact_id ?? null, dealId = ref.deal_id ?? null;
  let title = "Kunde";
  if (dealId) {
    const d: any = await crm.getDeal(uid, gid, dealId);
    companyId ??= d.company_id; contactId ??= d.contact_id;
    title = `Deal „${d.title}“`;
    lines.push(`DEAL: ${d.title} | Phase ${d.stage} | Wert ${formatCents(Number(d.value_cents ?? 0))} | Wahrscheinlichkeit ${d.probability}% | erwarteter Abschluss ${day(d.expected_close)}`, d.notes ? `Notizen: ${clip(d.notes, 1500)}` : "");
    sources.push("Deal");
  }
  if (companyId) {
    const c: any = await crm.getCompany(uid, gid, companyId);
    title = c.name;
    lines.push(`FIRMA: ${c.name} | Branche ${c.industry ?? "–"} | ${[c.street, c.zip, c.city].filter(Boolean).join(", ")} | ${c.email ?? ""} | ${c.website ?? ""}`, c.notes ? `Notizen: ${clip(c.notes, 1500)}` : "");
    for (const k of c.contacts.slice(0, 10)) lines.push(`KONTAKT: ${k.first_name} ${k.last_name} (${k.position ?? "–"}) ${k.email ?? ""}`);
    for (const d of c.deals.slice(0, 15)) lines.push(`DEAL: ${d.title} | ${d.stage} | ${formatCents(Number(d.value_cents ?? 0))}`);
    sources.push("Firma", "Kontakte", "Deals");
  }
  if (contactId) {
    const c: any = await crm.getContact(uid, gid, contactId);
    if (!companyId) title = `${c.first_name} ${c.last_name}`.trim();
    lines.push(`KONTAKT: ${c.first_name} ${c.last_name} | ${c.position ?? "–"} | ${c.email ?? ""} | ${c.phone ?? ""} | Firma ${c.company_name ?? "–"}`, c.notes ? `Notizen: ${clip(c.notes, 1500)}` : "");
    if (!companyId) for (const d of c.deals.slice(0, 15)) lines.push(`DEAL: ${d.title} | ${d.stage} | ${formatCents(Number(d.value_cents ?? 0))}`);
    sources.push("Kontakt");
  }
  const acts: any[] = await crm.listActivities(uid, gid, { ...(dealId && !companyId && !contactId ? { deal_id: dealId } : companyId ? { company_id: companyId } : { contact_id: contactId ?? undefined }), limit: 40 });
  if (acts.length) { lines.push("", "VERLAUF (neueste zuerst):"); for (const a of acts) lines.push(`- ${day(a.at)} ${a.type}${a.author_name ? ` (${a.author_name})` : ""}: ${clip(a.body, 500)}`); sources.push(`Verlauf (${acts.length})`); }
  const docs: any[] = await inv.listDocuments(uid, gid, { company_id: companyId ?? undefined, contact_id: !companyId ? contactId ?? undefined : undefined });
  if (docs.length) {
    lines.push("", "DOKUMENTE (neueste zuerst):");
    for (const d of docs.slice(0, 12)) lines.push(`- ${d.kind} ${d.number ?? "(Entwurf)"} | ${d.status} | ${d.subject ?? ""} | brutto ${formatCents(Number(d.gross_cents))} | ${day(d.issue_date)}`);
    for (const d of docs.slice(0, 3)) {
      const full: any = await inv.getDocument(uid, gid, d.id);
      lines.push(`  Positionen von ${d.number ?? "Entwurf"}: ` + full.items.slice(0, 12).map((i: any) => `${i.title} (${i.quantity} ${i.unit} à ${formatCents(Number(i.unit_price_cents))}, ${i.tax_rate}% USt)`).join("; "));
    }
    sources.push(`Dokumente (${docs.length})`);
  }
  return { lines, sources, title, companyId, contactId, dealId };
}

export async function loadCrm(uid: string, action: string, ref: Record<string, string>, params: Record<string, string>): Promise<Loaded> {
  const { gid } = await crmSubject(uid, ref);
  const b = await crmBlock(uid, gid, ref);
  const lines = [...b.lines];
  const sources = [...b.sources];
  const defaults: Record<string, unknown> = { company_id: b.companyId, contact_id: b.contactId, deal_id: b.dealId };
  if (action === "crm.invoice_draft") {
    const kind = params.kind === "quote" ? "quote" : "invoice";
    const prof: any = await inv.getProfile(uid, gid);
    lines.push("", `FIRMENPROFIL: Zahlungsziel ${prof.payment_days} Tage, Kleinunternehmer: ${prof.small_business ? "ja (keine USt)" : "nein"}`);
    const prods: any[] = await plus.listProducts(uid, gid, {});
    if (prods.length) { lines.push("", "PRODUKT-/LEISTUNGSKATALOG:"); for (const p of prods.slice(0, 40)) lines.push(`- ${p.name}${p.description ? ` – ${clip(p.description, 120)}` : ""} | ${formatCents(Number(p.unit_price_cents))} netto je ${p.unit} | ${p.tax_rate}% USt`); sources.push("Leistungskatalog"); }
    defaults.kind = kind;
    return { guildId: gid, title: `${kind === "quote" ? "Angebot" : "Rechnung"} für ${b.title}`, data: lines.filter((l) => l !== "").join("\n"), sources, vars: { doc_kind: kind === "quote" ? "Angebot" : "Rechnung" }, defaults };
  }
  return { guildId: gid, title: `Zusammenfassung: ${b.title}`, data: lines.filter((l) => l !== "").join("\n"), sources, defaults };
}

export async function loadDunning(uid: string, ref: Record<string, string>): Promise<Loaded> {
  const [row] = await sql`SELECT guild_id FROM biz_documents WHERE id = ${ref.document_id}`;
  if (!row) throw notFound("Dokument nicht gefunden");
  const gid = row.guild_id as string;
  const d: any = await inv.getDocument(uid, gid, ref.document_id);
  if (d.kind !== "invoice") throw bad("Zahlungserinnerungen gibt es nur zu Rechnungen");
  if (!["sent", "overdue"].includes(d.status)) throw bad(d.status === "paid" ? "Die Rechnung ist bereits bezahlt" : "Die Rechnung ist noch nicht versendet bzw. nicht offen");
  const open = Number(d.gross_cents) - Number(d.paid_cents);
  const due = d.due_date ? asDate(d.due_date) : "";
  const days = due ? Math.floor((Date.now() - new Date(due + "T00:00:00Z").getTime()) / 86_400_000) : 0;
  const prof: any = await inv.getProfile(uid, gid);
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  const lines = [
    `RECHNUNG: ${d.number} | Betreff ${d.subject} | ausgestellt ${day(d.issue_date)} | fällig ${day(d.due_date)} | ${days > 0 ? `${days} Tage überfällig` : "noch nicht fällig"}`,
    `BETRAG: brutto ${formatCents(Number(d.gross_cents))} | bezahlt ${formatCents(Number(d.paid_cents))} | OFFEN ${formatCents(open)}`,
    `EMPFÄNGER: ${d.recipient?.name ?? ""} | Ansprechperson ${d.recipient?.contact ?? "–"} | ${d.recipient?.email ?? ""}`,
    `BISHERIGE MAHNSTUFE: ${d.dunning_level ? `${d.dunning_level}` : "keine"}${d.last_dunned_on ? ` (zuletzt ${day(d.last_dunned_on)})` : ""}`,
    `ABSENDER: ${u?.display_name ?? ""} | ${prof.company_name ?? ""} | Bank ${prof.bank_name ?? ""} IBAN ${prof.iban ?? ""}`,
  ];
  for (const x of (d.dunnings ?? []).slice(0, 6)) lines.push(`MAHNUNG: ${x.level_name} am ${day(x.sent_on)}`);
  return { guildId: gid, title: `Zahlungserinnerung ${d.number}`, data: lines.join("\n"), sources: ["Rechnung", "Mahnverlauf", "Firmenprofil"], defaults: { to: d.recipient?.email ? [d.recipient.email] : [] } };
}

// ------------------------------------------------------------------ Mail
async function mailThread(uid: string, ref: Record<string, string>) {
  let accountId = ref.account_id, threadId = ref.thread_id;
  if (ref.message_id) {
    const [m] = await sql`SELECT account_id, thread_id FROM mail_messages WHERE id = ${ref.message_id}`;
    if (!m) throw notFound("E-Mail nicht gefunden");
    accountId = m.account_id; threadId = m.thread_id;
  }
  const t: any = await mail.getThread(uid, accountId, threadId); // prüft Zugriff auf das Postfach
  const [acc] = await sql`SELECT guild_id FROM mail_accounts WHERE id = ${accountId}`;
  return { t, gid: acc.guild_id as string, accountId, threadId };
}

export async function loadMail(uid: string, action: string, ref: Record<string, string>, params: Record<string, string>): Promise<Loaded> {
  const { t, gid, accountId } = await mailThread(uid, ref);
  let budget = 28_000;
  const lines: string[] = [];
  for (const m of t.messages) {
    const body = clip(String(m.body_text ?? "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n"), Math.min(5000, Math.max(500, budget)));
    budget -= body.length;
    lines.push(`--- NACHRICHT ${m.direction === "out" ? "(von uns gesendet)" : "(eingegangen)"} | von ${m.from_name ? `${m.from_name} <${m.from_addr}>` : m.from_addr} | an ${(m.to_addrs ?? []).map(addr).join(", ")} | ${day(m.sent_at)} | Betreff: ${m.subject}${m.attachment_count ? ` | ${m.attachment_count} Anhang/Anhänge` : ""}`, body);
    if (budget <= 0) { lines.push("…[weitere Nachrichten gekürzt]"); break; }
  }
  const last = t.messages[t.messages.length - 1];
  const crmInfo = last?.contact_name || last?.company_name ? `Zuordnung im CRM: ${last.contact_name ?? ""} ${last.company_name ? `(${last.company_name})` : ""}` : "";
  const subject = t.messages[0]?.subject ?? "";
  if (action === "mail.reply") {
    const [me] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
    lines.unshift(`UNSER POSTFACH: ${t.account.email} | Absendername: ${me?.display_name ?? ""}`, crmInfo);
    const tone = { freundlich: "freundlich und professionell", knapp: "knapp und direkt", formell: "formell (Sie)" }[params.tone ?? ""] ?? "freundlich und professionell";
    return { guildId: gid, title: `Antwort auf „${clip(subject, 60)}“`, data: lines.filter(Boolean).join("\n"), sources: [`Konversation (${t.messages.length} Nachrichten)`], vars: { tone, hint: params.hint ? `Zusätzlicher Wunsch der Person: ${params.hint}.` : "" }, defaults: { account_id: accountId } };
  }
  if (action === "mail.to_task") {
    const today = todayIn(TZ);
    lines.unshift(`HEUTE: ${today}`, crmInfo);
  }
  return { guildId: gid, title: action === "mail.to_task" ? `Aufgabe aus „${clip(subject, 60)}“` : `Zusammenfassung: ${clip(subject, 60)}`, data: lines.filter(Boolean).join("\n"), sources: [`Konversation (${t.messages.length} Nachrichten)`] };
}

// ------------------------------------------------------------------ Besprechungen
export async function loadMeeting(uid: string, ref: Record<string, string>): Promise<Loaded> {
  const m = await meet.loadMeeting(ref.meeting_id);
  const f = await meet.factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (!canViewContent(f)) throw forbid("Nur Teilnehmer, die zugestimmt haben, sehen den Inhalt dieser Besprechung");
  if (m.status !== "ended") throw bad("Beende zuerst das Protokoll");
  const tr = await meet.transcriptText(m.id, 80_000);
  if (!tr.count && !m.summary) throw bad("Es gibt noch keinen Inhalt in dieser Besprechung");
  const mem = await members(m.guild_id);
  const lines = [
    `BESPRECHUNG: ${m.title} | ${day(m.started_at)}`, `HEUTE: ${todayIn(TZ)}`,
    "MITGLIEDER (ID | Name):", ...mem.map((x) => `${x.id} | ${x.display_name}`), "",
  ];
  if (m.summary?.summary) lines.push("BISHERIGE ZUSAMMENFASSUNG:", clip(m.summary.summary, 3000), "");
  lines.push("TRANSKRIPT / NOTIZEN:", tr.text);
  return { guildId: m.guild_id, title: `Aufgaben aus „${clip(m.title, 60)}“`, data: lines.join("\n"), sources: [`Protokoll (${tr.count} Einträge)`], defaults: {} };
}

// ------------------------------------------------------------------ Aufgaben
async function loadTaskRow(uid: string, tid: string) {
  const [r] = await sql`SELECT guild_id FROM tasks WHERE id = ${tid}`;
  if (!r) throw notFound("Aufgabe nicht gefunden");
  await work.canRead(uid, r.guild_id);
  return r.guild_id as string;
}
export async function loadTask(uid: string, action: string, ref: Record<string, string>): Promise<Loaded> {
  const gid = await loadTaskRow(uid, ref.task_id);
  const d = await work.taskDetail(gid, ref.task_id);
  const t = d.task;
  const lines = [
    `AUFGABE ${t.key}: ${t.title}`, `Status ${(STATUS_LABEL as any)[t.status] ?? t.status} | Priorität ${t.priority} | Frist ${t.due_date ?? "–"} | Labels ${(t.labels ?? []).join(", ") || "–"}`,
    `BESCHREIBUNG:`, t.description ? clip(t.description, 6000) : "(leer)",
  ];
  if (d.parent) lines.push(`ÜBERGEORDNET: ${d.parent.key} ${d.parent.title}`);
  if (d.subtasks.length) lines.push("VORHANDENE UNTERAUFGABEN:", ...d.subtasks.map((s: any) => `- ${s.title} (${s.status})`));
  if (d.comments.length) lines.push("KOMMENTARE:", ...d.comments.slice(-10).map((c: any) => `- ${c.author?.display_name ?? "?"}: ${clip(c.content, 400)}`));
  return { guildId: gid, title: action === "task.refine" ? `Verfeinern: ${t.key}` : `Unteraufgaben: ${t.key}`, data: lines.join("\n"), sources: ["Aufgabe", "Kommentare"], defaults: { task_title: t.title, task_description: t.description ?? "" } };
}

export async function loadWeekplan(uid: string, ref: Record<string, string>, params: Record<string, string>): Promise<Loaded> {
  const gid = params.guild_id;
  if (!gid) throw bad("Server fehlt");
  await work.canRead(uid, gid);
  const today = todayIn(TZ);
  const start = weekStart(today) < today ? addDays(weekStart(today), 7) : weekStart(today);
  const first = today > addDays(weekStart(today), 4) ? start : today; // ab Wochenende: nächste Woche
  const list = await work.listTasks(gid, uid, { assignee: "me", status: ["open"], parent: "any", limit: 60 });
  if (!list.length) throw bad("Du hast keine offenen Aufgaben, die man planen könnte");
  const lines = [`HEUTE: ${today} (${new Date().toLocaleDateString("de-DE", { weekday: "long", timeZone: TZ })})`, `STARTTAG DES PLANS: ${first}`, "", "OFFENE AUFGABEN DER PERSON:"];
  for (const t of list) lines.push(`[id=${t.id}] ${t.key} | ${t.title} | Status ${(STATUS_LABEL as any)[t.status] ?? t.status} | Priorität ${t.priority} | Frist ${t.due_date ?? "–"}${t.due_date && t.due_date < today ? " (ÜBERFÄLLIG)" : ""}${t.open_blockers ? " | blockiert" : ""}${t.estimate_minutes ? ` | ${t.estimate_minutes} min` : ""}`);
  return { guildId: gid, title: "Wochenplan", data: lines.join("\n"), sources: [`${list.length} offene Aufgaben`], defaults: {} };
}

// ------------------------------------------------------------------ Chat
export async function loadChat(uid: string, ref: Record<string, string>): Promise<Loaded> {
  const { perms, channel } = await channelPerms(uid, ref.channel_id);
  if (!has(perms, P.VIEW_CHANNEL)) throw forbid();
  if (!channel.guild_id) throw bad("Assist funktioniert nur in Server-Kanälen");
  const rows = await sql`SELECT * FROM messages WHERE channel_id = ${ref.channel_id} AND kind NOT IN ('approval') ORDER BY id DESC LIMIT 80`;
  const msgs = (await serializeMessages(rows)).reverse().filter((m: any) => m.content);
  if (msgs.length < 2) throw bad("Hier gibt es noch zu wenig zum Zusammenfassen");
  const lines = msgs.map((m: any) => `[${new Date(m.createdAt).toISOString().slice(0, 16).replace("T", " ")}] ${m.author?.display_name ?? "?"}${m.author?.is_bot ? " (Bot)" : ""}: ${clip(m.content, 1200)}`);
  return { guildId: channel.guild_id, title: `${channel.type === "thread" ? "Thread" : "#" + channel.name}`, data: [`KANAL: ${channel.type === "thread" ? "Thread " : "#"}${channel.name}`, ...lines].join("\n"), sources: [`${msgs.length} Nachrichten`], defaults: { channel_id: ref.channel_id } };
}

// ------------------------------------------------------------------ Berichte
export async function loadReport(uid: string, params: Record<string, string>): Promise<Loaded> {
  const gid = params.guild_id;
  if (!gid) throw bad("Server fehlt");
  const ctx = await makeCtx(uid, gid);
  const preset: Preset = isPreset(params.preset) && params.preset !== "custom" ? params.preset : "last_week";
  const range = resolveRange(preset);
  const ids = ["revenue", "outstanding_by_customer", "overdue_by_customer", "pipeline_weighted", "pipeline_by_stage", "deals_won", "deals_won_value", "tasks_done", "tasks_created", "tasks_overdue_by_assignee", "tasks_open_by_status", "social_published", "chat_messages"];
  const res = await runMetrics(ctx, ids, range);
  const lines = [`ZEITRAUM: ${fmtDe(range.from)} bis ${fmtDe(range.to)} | Vorperiode: ${fmtDe(range.prev.from)} bis ${fmtDe(range.prev.to)}`, ""];
  const used: string[] = [];
  for (const id of ids) {
    const r: any = res[id]; const def = METRIC_BY_ID.get(id)!;
    if (!r || r.denied || r.error) continue;
    used.push(def.label);
    let l = `${def.label}: ${fmtValue(def.unit, r.total)}`;
    if (r.previous != null && !def.snapshot) l += ` (Vorperiode ${fmtValue(def.unit, r.previous)}${r.change != null ? `, ${r.change > 0 ? "+" : ""}${Math.round(r.change)} %` : ""})`;
    if (r.rows?.length) l += " | " + r.rows.slice(0, 6).map((x: any) => `${x.label} ${fmtValue(def.unit, x.value)}`).join("; ");
    lines.push(l);
  }
  if (!used.length) throw bad("Für diesen Zeitraum liegen keine Kennzahlen vor, die du sehen darfst");
  return { guildId: gid, title: `Bericht ${fmtDe(range.from)} – ${fmtDe(range.to)}`, data: lines.join("\n"), sources: used.slice(0, 8), defaults: {} };
}
