/**
 * Globale Suche über alle Bereiche eines Servers.
 * Rechte: jede Abfrage ist hart auf das begrenzt, was `userId` laut Server-/Kanalrechten sehen darf –
 * Kanal-Inhalte (Nachrichten, Wiki, Dateien aus Chats, Datenbanken) nur aus sichtbaren Kanälen, Business-Module nur mit „Kanäle ansehen“ auf Serverebene
 * (genau wie die Modul-Routen selbst). DMs sind nie Teil der Server-Suche.
 */
import { sql } from "./db.js";
import { guildCtx } from "./access.js";
import { searchMeetings } from "../modules/meetings/service.js";
import { computePermissions, has, P } from "./perms.js";
import {
  highlight, likePattern, makeSnippet, plain, recencyBonus, scoreText, tokenize, visibleChannels, parseTypes,
  type Seg, type SearchType, SEARCH_TYPES,
} from "./searchLogic.js";

export interface SearchHit {
  id: string;
  type: SearchType;
  title: Seg[];
  subtitle: string;
  snippet: Seg[];
  at: string | null;
  score: number;
  /** Wohin „Öffnen“ führt (die Oberfläche entscheidet daraus). */
  nav: { channelId?: string | null; messageId?: string; module?: string; entityId?: string; docId?: string; tableId?: string; rowId?: string; userId?: string; folder?: string };
  preview: { text: string; fields: { label: string; value: string }[] };
}
export interface SearchResponse {
  q: string; tokens: string[]; types: SearchType[]; tookMs: number;
  counts: Partial<Record<SearchType, number>>; results: SearchHit[];
  /** Typen, die für diesen Nutzer nicht durchsucht wurden (fehlende Rechte). */
  skipped: SearchType[];
}

type Frag = any;
/** Jedes Suchwort muss in mindestens einer der Spalten vorkommen (UND über Wörter, ODER über Spalten). */
function matchAll(cols: Frag[], tokens: string[]): Frag {
  const perToken = tokens.map((t) => {
    const p = likePattern(t);
    return cols.map((c) => sql`${c} ILIKE ${p}`).reduce((a, b) => sql`${a} OR ${b}`);
  });
  return perToken.map((f) => sql`(${f})`).reduce((a, b) => sql`${a} AND ${b}`);
}

const DE = "de-DE";
const fmtDate = (d: any) => { try { return new Date(d).toLocaleDateString(DE, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" }); } catch { return ""; } };
const fmtDateTime = (d: any) => { try { return new Date(d).toLocaleString(DE, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }); } catch { return ""; } };
const fmtEur = (c: any, cur = "EUR") => { try { return (Number(c) / 100).toLocaleString(DE, { style: "currency", currency: cur }); } catch { return `${Number(c) / 100} ${cur}`; } };
const iso = (d: any) => (d ? new Date(d).toISOString() : null);
const clip = (s: string, n: number) => { const t = plain(s); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
const fieldList = (f: [string, any][]) => f.filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "").map(([label, value]) => ({ label, value: String(value) }));

const STATUS: Record<string, string> = { backlog: "Backlog", todo: "Zu erledigen", in_progress: "In Arbeit", review: "In Prüfung", done: "Erledigt", canceled: "Abgebrochen" };
const PRIO = ["Keine", "Niedrig", "Mittel", "Hoch", "Dringend"];
const DOC_KIND: Record<string, string> = { quote: "Angebot", order_confirmation: "Auftragsbestätigung", invoice: "Rechnung", credit_note: "Gutschrift" };
const DOC_STATUS: Record<string, string> = { draft: "Entwurf", sent: "Versendet", accepted: "Angenommen", declined: "Abgelehnt", paid: "Bezahlt", overdue: "Überfällig", canceled: "Storniert" };
const STAGE: Record<string, string> = { lead: "Lead", qualifiziert: "Qualifiziert", angebot: "Angebot", verhandlung: "Verhandlung", gewonnen: "Gewonnen", verloren: "Verloren" };
const CHAN_KIND: Record<string, string> = { text: "Textkanal", voice: "Sprachkanal", database: "Datenbank", docs: "Wiki", files: "Dateien", forum: "Forum", claude: "Claude", thread: "Thread", code: "Code", announcement: "Ankündigungen" };

export interface Access { visible: string[]; visibleSet: Set<string>; businessOk: boolean; guildPerms: number; chans: Map<string, { id: string; type: string; name: string; parent_id: string | null }> }

/** Alles, was dieser Nutzer auf diesem Server sehen darf – ein Aufruf, wenige Abfragen. Wirft 403/404 für Nicht-Mitglieder. */
export async function loadAccess(userId: string, guildId: string): Promise<Access> {
  const c = await guildCtx(userId, guildId); // wirft bei Nicht-Mitglied
  const base = {
    userId, ownerId: c.guild.owner_id, everyoneRoleId: c.everyone.id, everyonePerms: c.everyone.permissions,
    memberRoles: c.roles, timedOut: c.timedOut,
  };
  const gp = computePermissions(base);
  const chans = await sql`SELECT id, type, name, parent_id FROM channels WHERE guild_id = ${guildId}`;
  const overrides = await sql`SELECT o.channel_id, o.target_id, o.allow, o.deny FROM channel_overrides o JOIN channels c ON c.id = o.channel_id WHERE c.guild_id = ${guildId}`;
  const vis = visibleChannels(chans as any, overrides as any, base);
  return {
    visible: [...vis], visibleSet: vis, guildPerms: gp, businessOk: has(gp, P.VIEW_CHANNEL),
    chans: new Map(chans.map((r: any) => [r.id, r])),
  };
}

type Ctx = { uid: string; gid: string; tokens: string[]; n: number; a: Access; now: number };
type Fetcher = (c: Ctx) => Promise<SearchHit[]>;

const rank = (hit: Omit<SearchHit, "score">, titleText: string, bodyText: string, c: Ctx, boost = 0): SearchHit =>
  ({ ...hit, score: scoreText(titleText, bodyText, c.tokens) + recencyBonus(hit.at, c.now) + boost });

const firstChan = (a: Access, type: string) => [...a.chans.values()].find((c) => c.type === type && a.visibleSet.has(c.id))?.id ?? null;
/** Mehr Kandidaten holen als angezeigt, damit die Neu-Sortierung nach Punkten etwas zu tun hat. */
const fetchN = (n: number) => Math.min(150, n * 4);

// ------------------------------------------------------------------ Fetcher je Typ
const fetchers: Record<SearchType, Fetcher> = {
  async message(c) {
    if (!c.a.visible.length) return [];
    const rows = await sql`SELECT m.id, m.channel_id, m.content, m.created_at, u.display_name AS author, ch.name AS channel_name, ch.type AS channel_type
      FROM messages m JOIN users u ON u.id = m.author_id JOIN channels ch ON ch.id = m.channel_id
      WHERE m.channel_id IN ${sql(c.a.visible)} AND m.kind <> 'system' AND ${matchAll([sql`m.content`], c.tokens)}
      ORDER BY m.created_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "message", title: [{ t: `${r.author} in ${r.channel_type === "thread" ? "Thread " : "#"}${r.channel_name}` }],
      subtitle: fmtDateTime(r.created_at), snippet: makeSnippet(r.content, c.tokens, 170), at: iso(r.created_at),
      nav: { channelId: r.channel_id, messageId: r.id },
      preview: { text: clip(r.content, 700), fields: fieldList([["Von", r.author], ["Kanal", `#${r.channel_name}`], ["Gesendet", fmtDateTime(r.created_at)]]) },
    }, "", r.content, c));
  },

  async task(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT t.id, t.number, t.title, t.description, t.status, t.priority, t.due_date, t.labels, t.updated_at,
        coalesce(tc.prefix, 'NX') AS prefix, u.display_name AS assignee, p.name AS project
      FROM tasks t LEFT JOIN task_counters tc ON tc.guild_id = t.guild_id LEFT JOIN users u ON u.id = t.assignee_id LEFT JOIN projects p ON p.id = t.project_id
      WHERE t.guild_id = ${c.gid} AND ${matchAll([sql`t.title`, sql`t.description`, sql`array_to_string(t.labels, ' ')`, sql`(coalesce(tc.prefix, 'NX') || '-' || t.number::text)`], c.tokens)}
      ORDER BY (t.status IN ('done','canceled')), t.updated_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => {
      const key = `${r.prefix}-${r.number}`;
      const open = !["done", "canceled"].includes(r.status);
      return rank({
        id: r.id, type: "task", title: highlight(r.title, c.tokens),
        subtitle: [key, STATUS[r.status] ?? r.status, r.due_date ? `fällig ${fmtDate(r.due_date)}` : null].filter(Boolean).join(" · "),
        snippet: r.description ? makeSnippet(r.description, c.tokens, 150) : [], at: iso(r.updated_at),
        nav: { module: "tasks", entityId: r.id },
        preview: { text: clip(r.description, 700), fields: fieldList([["Nummer", key], ["Status", STATUS[r.status]], ["Priorität", r.priority ? PRIO[r.priority] : null], ["Fällig", r.due_date ? fmtDate(r.due_date) : null], ["Zuständig", r.assignee], ["Projekt", r.project], ["Labels", (r.labels ?? []).join(", ")]]) },
      }, `${key} ${r.title}`, `${r.description} ${(r.labels ?? []).join(" ")}`, c, open ? 4 : 0);
    });
  },

  async company(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT id, customer_no, name, email, phone, city, industry, website, notes, tags, updated_at FROM crm_companies
      WHERE guild_id = ${c.gid} AND ${matchAll([sql`name`, sql`email`, sql`phone`, sql`city`, sql`industry`, sql`website`, sql`vat_id`, sql`notes`, sql`array_to_string(tags, ' ')`, sql`coalesce(customer_no::text, '')`], c.tokens)}
      ORDER BY updated_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "company", title: highlight(r.name, c.tokens),
      subtitle: ["Firma", r.city, r.industry].filter(Boolean).join(" · "), snippet: r.notes ? makeSnippet(r.notes, c.tokens, 140) : [], at: iso(r.updated_at),
      nav: { module: "crm", entityId: r.id },
      preview: { text: clip(r.notes, 700), fields: fieldList([["Kundennr.", r.customer_no], ["E-Mail", r.email], ["Telefon", r.phone], ["Ort", r.city], ["Branche", r.industry], ["Web", r.website], ["Tags", (r.tags ?? []).join(", ")]]) },
    }, r.name, `${r.email} ${r.city} ${r.industry} ${r.notes}`, c));
  },

  async contact(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT k.id, k.customer_no, k.first_name, k.last_name, k.email, k.phone, k.position, k.city, k.notes, k.tags, k.updated_at, co.name AS company
      FROM crm_contacts k LEFT JOIN crm_companies co ON co.id = k.company_id
      WHERE k.guild_id = ${c.gid} AND ${matchAll([sql`(k.first_name || ' ' || k.last_name)`, sql`k.email`, sql`k.phone`, sql`k.position`, sql`k.city`, sql`k.notes`, sql`co.name`, sql`array_to_string(k.tags, ' ')`], c.tokens)}
      ORDER BY k.updated_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => {
      const name = `${r.first_name} ${r.last_name}`.trim() || r.email || "Kontakt";
      return rank({
        id: r.id, type: "contact", title: highlight(name, c.tokens),
        subtitle: ["Kontakt", r.company, r.position].filter(Boolean).join(" · "), snippet: r.notes ? makeSnippet(r.notes, c.tokens, 140) : [], at: iso(r.updated_at),
        nav: { module: "crm", entityId: r.id },
        preview: { text: clip(r.notes, 700), fields: fieldList([["Firma", r.company], ["Position", r.position], ["E-Mail", r.email], ["Telefon", r.phone], ["Ort", r.city], ["Tags", (r.tags ?? []).join(", ")]]) },
      }, name, `${r.email} ${r.company ?? ""} ${r.position} ${r.notes}`, c);
    });
  },

  async deal(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT d.id, d.title, d.value_cents, d.currency, d.stage, d.expected_close, d.notes, d.updated_at, co.name AS company, (k.first_name || ' ' || k.last_name) AS contact
      FROM crm_deals d LEFT JOIN crm_companies co ON co.id = d.company_id LEFT JOIN crm_contacts k ON k.id = d.contact_id
      WHERE d.guild_id = ${c.gid} AND ${matchAll([sql`d.title`, sql`d.notes`, sql`co.name`, sql`(k.first_name || ' ' || k.last_name)`], c.tokens)}
      ORDER BY d.updated_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "deal", title: highlight(r.title, c.tokens),
      subtitle: [STAGE[r.stage] ?? r.stage, fmtEur(r.value_cents, r.currency), r.company].filter(Boolean).join(" · "), snippet: r.notes ? makeSnippet(r.notes, c.tokens, 140) : [], at: iso(r.updated_at),
      nav: { module: "crm", entityId: r.id },
      preview: { text: clip(r.notes, 700), fields: fieldList([["Phase", STAGE[r.stage] ?? r.stage], ["Wert", fmtEur(r.value_cents, r.currency)], ["Firma", r.company], ["Kontakt", r.contact?.trim()], ["Abschluss erwartet", r.expected_close ? fmtDate(r.expected_close) : null]]) },
    }, r.title, `${r.company ?? ""} ${r.notes}`, c, ["gewonnen", "verloren"].includes(r.stage) ? 0 : 3));
  },

  async document(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT d.id, d.kind, d.number, d.status, d.subject, d.gross_cents, d.currency, d.issue_date, d.due_date, d.updated_at, d.recipient
      FROM biz_documents d
      WHERE d.guild_id = ${c.gid} AND ${matchAll([sql`coalesce(d.number, '')`, sql`d.subject`, sql`coalesce(d.recipient->>'name', '')`, sql`coalesce(d.recipient->>'company', '')`, sql`d.customer_no`, sql`d.order_reference`], c.tokens)}
      ORDER BY coalesce(d.issue_date, d.created_at::date) DESC, d.created_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => {
      const who = r.recipient?.company || r.recipient?.name || "";
      const kind = DOC_KIND[r.kind] ?? r.kind;
      const title = r.number ? `${r.number}${r.subject ? " · " + r.subject : ""}` : r.subject || `${kind} (Entwurf)`;
      return rank({
        id: r.id, type: "document", title: highlight(title, c.tokens),
        subtitle: [kind, DOC_STATUS[r.status] ?? r.status, fmtEur(r.gross_cents, r.currency), who].filter(Boolean).join(" · "), snippet: [], at: iso(r.updated_at),
        nav: { module: "invoices", entityId: r.id },
        preview: { text: "", fields: fieldList([["Art", kind], ["Nummer", r.number], ["Status", DOC_STATUS[r.status] ?? r.status], ["Empfänger", who], ["Brutto", fmtEur(r.gross_cents, r.currency)], ["Datum", r.issue_date ? fmtDate(r.issue_date) : null], ["Fällig", r.due_date ? fmtDate(r.due_date) : null]]) },
      }, `${r.number ?? ""} ${r.subject}`, who, c);
    });
  },

  async event(c) {
    if (!c.a.businessOk) return [];
    const rows = await sql`SELECT id, title, description, location, start_at, end_at, all_day, recurrence FROM calendar_events
      WHERE guild_id = ${c.gid} AND ${matchAll([sql`title`, sql`description`, sql`location`], c.tokens)}
      ORDER BY abs(extract(epoch FROM (start_at - now()))) ASC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "event", title: highlight(r.title, c.tokens),
      subtitle: [r.all_day ? fmtDate(r.start_at) : fmtDateTime(r.start_at), r.location].filter(Boolean).join(" · "), snippet: r.description ? makeSnippet(r.description, c.tokens, 140) : [], at: iso(r.start_at),
      nav: { module: "calendar", entityId: r.id },
      preview: { text: clip(r.description, 700), fields: fieldList([["Beginn", r.all_day ? fmtDate(r.start_at) : fmtDateTime(r.start_at)], ["Ende", r.all_day ? null : fmtDateTime(r.end_at)], ["Ort", r.location], ["Wiederholung", r.recurrence !== "none" ? ({ daily: "täglich", weekly: "wöchentlich", monthly: "monatlich", yearly: "jährlich" } as any)[r.recurrence] : null]]) },
    }, r.title, `${r.description} ${r.location}`, c, new Date(r.end_at).getTime() >= c.now ? 3 : 0));
  },

  async wiki(c) {
    if (!c.a.visible.length) return [];
    const rows = await sql`SELECT d.id, d.channel_id, d.title, d.content, d.updated_at, ch.name AS channel_name FROM docs d JOIN channels ch ON ch.id = d.channel_id
      WHERE ch.guild_id = ${c.gid} AND d.channel_id IN ${sql(c.a.visible)} AND ${matchAll([sql`d.title`, sql`d.content`], c.tokens)}
      ORDER BY d.updated_at DESC LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "wiki", title: highlight(r.title || "Ohne Titel", c.tokens), subtitle: `Wiki · #${r.channel_name}`,
      snippet: makeSnippet(r.content, c.tokens, 170), at: iso(r.updated_at), nav: { channelId: r.channel_id, docId: r.id },
      preview: { text: clip(r.content, 900), fields: fieldList([["Kanal", `#${r.channel_name}`], ["Geändert", fmtDateTime(r.updated_at)]]) },
    }, r.title, r.content, c));
  },

  async file(c) {
    // Textindex für frisch hochgeladene Dateien nachziehen (wenige pro Suche, Fehler ignorieren)
    try { const { indexPendingFiles } = await import("../routes/workspaceFiles.js"); await indexPendingFiles(c.gid, 10); } catch { /* ignorieren */ }
    const rows = await sql`SELECT f.id, f.name, f.folder, f.size, f.mime, f.channel_id, f.search_text, f.created_at, u.display_name AS uploader
      FROM files f LEFT JOIN users u ON u.id = f.uploader_id
      WHERE f.guild_id = ${c.gid} AND f.complete AND f.deleted_at IS NULL AND f.folder <> '/_assets'
        AND (f.channel_id IS NULL ${c.a.visible.length ? sql`OR f.channel_id IN ${sql(c.a.visible)}` : sql``})
        AND ${matchAll([sql`f.name`, sql`coalesce(f.search_text, '')`], c.tokens)}
      ORDER BY f.created_at DESC LIMIT ${fetchN(c.n)}`;
    const filesChan = firstChan(c.a, "files");
    return rows.map((r: any) => {
      const kb = r.size >= 1048576 ? `${(r.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(r.size / 1024))} KB`;
      return rank({
        id: r.id, type: "file", title: highlight(r.name, c.tokens), subtitle: [r.folder === "/" ? "Dateien" : `Dateien${r.folder}`, kb].join(" · "),
        snippet: r.search_text ? makeSnippet(r.search_text, c.tokens, 160) : [], at: iso(r.created_at),
        nav: { channelId: r.channel_id ?? filesChan, entityId: r.id, folder: r.folder },
        preview: { text: clip(r.search_text ?? "", 900), fields: fieldList([["Ordner", r.folder], ["Größe", kb], ["Typ", r.mime], ["Hochgeladen von", r.uploader], ["Datum", fmtDate(r.created_at)]]) },
      }, r.name, r.search_text ?? "", c);
    });
  },

  async row(c) {
    const rows = await sql`SELECT r.id, r.table_id, r.data, r.updated_at, t.name AS table_name, t.channel_id, t.fields
      FROM db_rows r JOIN db_tables t ON t.id = r.table_id
      WHERE t.guild_id = ${c.gid} AND (t.channel_id IS NULL ${c.a.visible.length ? sql`OR t.channel_id IN ${sql(c.a.visible)}` : sql``})
        AND ${matchAll([sql`r.data::text`], c.tokens)}
      ORDER BY r.updated_at DESC LIMIT ${fetchN(c.n)}`;
    const dbChan = firstChan(c.a, "database");
    const out: SearchHit[] = [];
    for (const r of rows as any[]) {
      const fields: { id: string; name: string; type?: string }[] = (Array.isArray(r.fields) ? r.fields : []).filter((f: any) => ["text", "number", "date", "select", "multiselect", "url"].includes(f.type)); // IDs (Relation/Person/Datei) nie durchsuchen
      const vals = fields.map((f) => ({ name: f.name, v: valueText(r.data?.[f.id]) })).filter((x) => x.v);
      const hay = vals.map((x) => x.v).join(" \n ").toLowerCase();
      // Der SQL-Filter läuft über den JSON-Text (inkl. Schlüssel) – hier nur echte Werte zulassen
      if (!c.tokens.every((t) => hay.includes(t.toLowerCase()))) continue;
      const title = vals[0]?.v || "Zeile";
      out.push(rank({
        id: r.id, type: "row", title: highlight(clip(title, 120), c.tokens), subtitle: `Datenbank · ${r.table_name}`,
        snippet: makeSnippet(vals.slice(1).map((x) => `${x.name}: ${x.v}`).join(" · "), c.tokens, 170), at: iso(r.updated_at),
        nav: { channelId: r.channel_id ?? dbChan, tableId: r.table_id, rowId: r.id },
        preview: { text: "", fields: fieldList(vals.slice(0, 10).map((x) => [x.name, clip(x.v, 200)] as [string, string])) },
      }, title, hay, c));
    }
    return out;
  },

  async member(c) {
    const rows = await sql`SELECT u.id, u.username, u.display_name, u.avatar_url, u.is_bot, u.custom_status, u.bio, m.nick, m.joined_at
      FROM members m JOIN users u ON u.id = m.user_id
      WHERE m.guild_id = ${c.gid} AND ${matchAll([sql`u.display_name`, sql`u.username`, sql`coalesce(m.nick, '')`], c.tokens)}
      ORDER BY u.display_name LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "member", title: highlight(r.nick || r.display_name, c.tokens), subtitle: `@${r.username}${r.is_bot ? " · Bot" : ""}`,
      snippet: r.custom_status ? makeSnippet(r.custom_status, c.tokens, 100) : [], at: null, nav: { userId: r.id },
      preview: { text: clip(r.bio ?? "", 500), fields: fieldList([["Benutzername", `@${r.username}`], ["Anzeigename", r.display_name], ["Spitzname", r.nick], ["Status", r.custom_status], ["Mitglied seit", fmtDate(r.joined_at)]]) },
    }, `${r.nick ?? ""} ${r.display_name}`, r.username, c));
  },

  async meeting(c) {
    if (!c.a.businessOk) return [];
    const rows = await searchMeetings(c.uid, c.gid, c.tokens.join(" "), fetchN(c.n));
    return rows.map((r: any) => rank({
      id: r.id, type: "meeting", title: highlight(r.title, c.tokens), subtitle: `Besprechung · ${fmtDateTime(r.started_at)}${r.status === "live" ? " · läuft" : ""}`,
      snippet: makeSnippet(r.summary?.summary ?? r.hit_text ?? "", c.tokens, 170), at: iso(r.started_at),
      nav: { module: "meetings", entityId: r.id },
      preview: { text: clip(r.summary?.summary ?? r.hit_text ?? "", 700), fields: fieldList([["Datum", fmtDateTime(r.started_at)], ["Beschlüsse", (r.summary?.decisions ?? []).slice(0, 3).join(" · ")]]) },
    }, r.title, `${r.search_text ?? ""} ${r.hit_text ?? ""}`, c));
  },

  async channel(c) {
    const rows = await sql`SELECT id, name, type, topic, parent_id, created_at FROM channels
      WHERE guild_id = ${c.gid} AND type <> 'category' ${c.a.visible.length ? sql`AND id IN ${sql(c.a.visible)}` : sql`AND false`}
        AND ${matchAll([sql`name`, sql`coalesce(topic, '')`], c.tokens)}
      ORDER BY position, name LIMIT ${fetchN(c.n)}`;
    return rows.map((r: any) => rank({
      id: r.id, type: "channel", title: highlight(r.name, c.tokens), subtitle: CHAN_KIND[r.type] ?? r.type,
      snippet: r.topic ? makeSnippet(r.topic, c.tokens, 120) : [], at: null, nav: { channelId: r.id },
      preview: { text: clip(r.topic ?? "", 400), fields: fieldList([["Art", CHAN_KIND[r.type] ?? r.type], ["Erstellt", fmtDate(r.created_at)]]) },
    }, r.name, r.topic ?? "", c));
  },
};

function valueText(v: unknown): string {
  if (v === null || v === undefined || v === "") return "";
  if (Array.isArray(v)) return v.map(valueText).filter(Boolean).join(", ");
  if (typeof v === "object") return Object.values(v as any).map(valueText).filter(Boolean).join(" ");
  return String(v);
}

// ------------------------------------------------------------------ Einstieg
export interface SearchOptions { q: unknown; types?: unknown; limit?: unknown }

export async function searchGuild(userId: string, guildId: string, opts: SearchOptions): Promise<SearchResponse> {
  const t0 = Date.now();
  const tokens = tokenize(opts.q);
  const types = parseTypes(opts.types);
  const single = types.length === 1;
  const n = Math.max(1, Math.min(50, Math.floor(Number(opts.limit)) || (single ? 25 : 6)));
  const a = await loadAccess(userId, guildId); // Mitgliedschaft + Rechte (wirft sonst 403/404)
  // Ohne „Kanäle ansehen“ auf Serverebene gibt es nichts zu sehen (auch keine Dateien/Mitglieder): alles überspringen
  const skipped = a.businessOk ? [] : types;
  if (!a.businessOk) return { q: tokens.join(" "), tokens, types, tookMs: Date.now() - t0, counts: {}, results: [], skipped };
  if (!tokens.length) return { q: "", tokens, types, tookMs: 0, counts: {}, results: [], skipped };
  const ctx: Ctx = { uid: userId, gid: guildId, tokens, n, a, now: Date.now() };
  const settled = await Promise.all(types.map(async (t) => {
    try { return [t, await fetchers[t](ctx)] as const; } catch (e) { console.error("search", t, (e as any)?.message); return [t, [] as SearchHit[]] as const; }
  }));
  const results: SearchHit[] = [];
  const counts: SearchResponse["counts"] = {};
  for (const t of SEARCH_TYPES) {
    const hit = settled.find(([k]) => k === t);
    if (!hit) continue;
    const list = hit[1].sort((x, y) => y.score - x.score).slice(0, n);
    counts[t] = list.length;
    results.push(...list);
  }
  return { q: tokens.join(" "), tokens, types, tookMs: Date.now() - t0, counts, results, skipped };
}
