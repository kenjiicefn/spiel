/** Besprechungen: Datenbankzugriff, Rechte, Live-Protokoll (Einwilligung), Zusammenfassung über das Claude-Abo, Aufgaben, Protokoll ablegen, Suche. */
import { sql } from "../../lib/db.js";
import { id } from "../../lib/ids.js";
import { P, has } from "../../lib/perms.js";
import { bad, forbid, notFound, HttpError, guildPerms, channelPerms } from "../../lib/access.js";
import { emitToChannel, emitToGuild, emitToUser, voiceUserIds } from "../../lib/realtime.js";
import { createMessage } from "../../lib/messages.js";
import { createDoc } from "../../lib/dataService.js";
import { hasAbo, enqueueAbo, runOwner } from "../../lib/claudeAbo.js";
import { likePattern, tokenize } from "../../lib/searchLogic.js";
import * as work from "../work/service.js";
import {
  type AccessFacts, type Source, type SegmentRow, type Summary, MAX_BATCH, MAX_SEGMENTS, MAX_PASTE_CHARS, CLAUDE_TRANSCRIPT_CHARS, SUMMARY_TIMEOUT_MS,
  canContribute, canDelete, canViewContent, chatMarkdown, cleanText, formatTranscript, matchAssignees, normalizeSummary, parseTranscript, protocolMarkdown,
  searchTextOf, shouldAutoEnd, summaryInstruction,
} from "./logic.js";

export const changed = (gid: string, extra: Record<string, unknown> = {}) => emitToGuild(gid, "hub:update", { guildId: gid, module: "meetings", ...extra });

// ------------------------------------------------------------------ Laden & Rechte
export type MeetingRow = {
  id: string; guild_id: string; channel_id: string | null; title: string; status: "live" | "ended"; created_by: string | null; started_at: Date; ended_at: Date | null;
  event_id: string | null; summary: Summary | null; summary_status: "none" | "pending" | "done" | "error"; summary_error: string | null; summary_by: string | null;
  summary_at: Date | null; summary_run: string | null; wiki_doc_id: string | null; message_id: string | null; published_at: Date | null; search_text: string; created_at: Date;
};

export async function loadMeeting(mid: string): Promise<MeetingRow> {
  const [m] = await sql<MeetingRow[]>`SELECT * FROM meetings WHERE id = ${mid}`;
  if (!m) throw notFound("Besprechung nicht gefunden");
  return m;
}

/** Wer ist die Person in Bezug auf diese Besprechung? Nicht-Mitglieder des Servers bekommen 404 (nichts verraten). */
export async function factsFor(uid: string, m: MeetingRow): Promise<AccessFacts & { perms: number }> {
  let perms = 0;
  try { perms = await guildPerms(uid, m.guild_id); } catch { throw notFound("Besprechung nicht gefunden"); }
  const [p] = await sql`SELECT consent FROM meeting_participants WHERE meeting_id = ${m.id} AND user_id = ${uid}`;
  return { perms, isMember: has(perms, P.VIEW_CHANNEL), isCreator: m.created_by === uid, consent: (p?.consent as any) ?? null, isAdmin: has(perms, P.ADMINISTRATOR) || has(perms, P.MANAGE_GUILD) };
}
async function needView(uid: string, m: MeetingRow) {
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (!canViewContent(f)) throw forbid("Nur Teilnehmer, die zugestimmt haben, sehen den Inhalt dieser Besprechung");
  return f;
}

const participantsOf = (mid: string) => sql`SELECT p.user_id, p.consent, p.consent_at, u.display_name, u.avatar_url FROM meeting_participants p JOIN users u ON u.id = p.user_id
  WHERE p.meeting_id = ${mid} ORDER BY p.consent_at, p.user_id`;

async function eventOf(guildId: string, eventId: string | null) {
  if (!eventId) return null;
  const [e] = await sql`SELECT id, title, start_at, end_at FROM calendar_events WHERE id = ${eventId} AND guild_id = ${guildId}`;
  return e ? { id: e.id as string, title: e.title as string, start: e.start_at as Date, end: e.end_at as Date } : null;
}

/** Öffentliche Sicht: Metadaten für alle Mitglieder mit Zugriff aufs Modul, Inhalt (Zusammenfassung, Wiki-Link) nur für Berechtigte. */
export async function serialize(uid: string, m: MeetingRow, f?: AccessFacts) {
  const facts = f ?? (await factsFor(uid, m));
  const [creator] = m.created_by ? await sql`SELECT display_name FROM users WHERE id = ${m.created_by}` : [];
  const parts = await participantsOf(m.id);
  const view = canViewContent(facts);
  const [cnt] = view ? await sql`SELECT count(*)::int AS n FROM meeting_segments WHERE meeting_id = ${m.id}` : [{ n: 0 }];
  return {
    id: m.id, guild_id: m.guild_id, channel_id: m.channel_id, title: m.title, status: m.status, created_by: m.created_by, creator_name: creator?.display_name ?? null,
    started_at: m.started_at, ended_at: m.ended_at, event: await eventOf(m.guild_id, m.event_id),
    participants: parts.map((p) => ({ user_id: p.user_id, display_name: p.display_name, avatar_url: p.avatar_url, consent: p.consent })),
    restricted: !view, can_delete: canDelete(facts), can_contribute: canContribute(facts), is_creator: facts.isCreator, my_consent: facts.consent,
    summary_status: view ? m.summary_status : "none", summary_error: view ? m.summary_error : null, summary: view ? m.summary : null,
    summary_at: view ? m.summary_at : null, wiki_doc_id: view ? m.wiki_doc_id : null, message_id: view ? m.message_id : null, published_at: view ? m.published_at : null,
    segment_count: cnt.n,
  };
}

// ------------------------------------------------------------------ Liste & Suche
export async function listMeetings(uid: string, gid: string, o: { q?: string; limit?: number; before?: string; status?: string } = {}) {
  const perms = await guildPerms(uid, gid);
  if (!has(perms, P.VIEW_CHANNEL)) throw forbid();
  const admin = has(perms, P.ADMINISTRATOR) || has(perms, P.MANAGE_GUILD);
  const tokens = tokenize(o.q ?? "");
  const limit = Math.max(1, Math.min(100, o.limit ?? 40));
  const match = tokens.length
    ? tokens.map((t) => { const p = likePattern(t); return sql`(m.title ILIKE ${p} OR m.search_text ILIKE ${p} OR (
        (m.created_by = ${uid} OR EXISTS (SELECT 1 FROM meeting_participants q WHERE q.meeting_id = m.id AND q.user_id = ${uid} AND q.consent IN ('granted','withdrawn')))
        AND EXISTS (SELECT 1 FROM meeting_segments s WHERE s.meeting_id = m.id AND s.text ILIKE ${p})))`; }).reduce((a, b) => sql`${a} AND ${b}`)
    : sql`true`;
  const rows = await sql<MeetingRow[]>`SELECT m.* FROM meetings m
    WHERE m.guild_id = ${gid} ${o.status === "live" || o.status === "ended" ? sql`AND m.status = ${o.status}` : sql``} ${o.before ? sql`AND m.started_at < ${o.before}` : sql``}
      AND (m.created_by = ${uid} OR EXISTS (SELECT 1 FROM meeting_participants p WHERE p.meeting_id = m.id AND p.user_id = ${uid}) ${admin ? sql`OR true` : sql``})
      AND ${match}
    ORDER BY m.started_at DESC LIMIT ${limit}`;
  const out = [];
  for (const m of rows) out.push(await serialize(uid, m));
  return out;
}

/** Treffer mit Ausschnitt (für Claude und die globale Suche): nur Besprechungen, deren Inhalt die Person sehen darf. */
export async function searchMeetings(uid: string, gid: string, q: string, limit = 10) {
  const perms = await guildPerms(uid, gid);
  if (!has(perms, P.VIEW_CHANNEL)) return [];
  const tokens = tokenize(q);
  if (!tokens.length) return [];
  const where = tokens.map((t) => { const p = likePattern(t); return sql`(m.title ILIKE ${p} OR m.search_text ILIKE ${p} OR EXISTS (SELECT 1 FROM meeting_segments s WHERE s.meeting_id = m.id AND s.text ILIKE ${p}))`; }).reduce((a, b) => sql`${a} AND ${b}`);
  const rows = await sql`SELECT m.id, m.title, m.status, m.started_at, m.summary, m.search_text, m.channel_id,
      (SELECT string_agg(s.text, ' … ') FROM (SELECT text FROM meeting_segments s WHERE s.meeting_id = m.id AND ${tokens.map((t) => sql`s.text ILIKE ${likePattern(t)}`).reduce((a, b) => sql`${a} OR ${b}`)} ORDER BY spoken_at LIMIT 2) s) AS hit_text
    FROM meetings m
    WHERE m.guild_id = ${gid} AND ${where}
      AND (m.created_by = ${uid} OR EXISTS (SELECT 1 FROM meeting_participants p WHERE p.meeting_id = m.id AND p.user_id = ${uid} AND p.consent IN ('granted','withdrawn')))
    ORDER BY m.started_at DESC LIMIT ${Math.max(1, Math.min(50, limit))}`;
  return rows as any[];
}

// ------------------------------------------------------------------ Live-Protokoll
const callState = (m: MeetingRow, parts: any[]) => ({
  id: m.id, guild_id: m.guild_id, channel_id: m.channel_id, title: m.title, status: m.status, created_by: m.created_by, started_at: m.started_at,
  participants: parts.map((p) => ({ user_id: p.user_id, display_name: p.display_name, consent: p.consent })),
});
async function broadcast(mid: string) {
  const m = await loadMeeting(mid);
  const state = callState(m, await participantsOf(mid));
  if (m.channel_id) emitToChannel(m.channel_id, "meeting:update", state);
  changed(m.guild_id, { meetingId: mid });
  return state;
}

export async function liveFor(uid: string, channelId: string) {
  const { perms, channel } = await channelPerms(uid, channelId);
  if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.CONNECT)) throw forbid();
  const [m] = await sql<MeetingRow[]>`SELECT * FROM meetings WHERE channel_id = ${channelId} AND status = 'live' ORDER BY started_at DESC LIMIT 1`;
  if (!m) return { meeting: null, channelType: channel.type };
  const parts = await participantsOf(m.id);
  const mine = parts.find((p) => p.user_id === uid);
  return { meeting: callState(m, parts), my_consent: mine?.consent ?? null, is_creator: m.created_by === uid, can_end: m.created_by === uid || has(perms, P.ADMINISTRATOR) || has(perms, P.MANAGE_GUILD) };
}

const defaultTitle = (name: string) => `${name} – ${new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }).format(new Date())}`;

export async function startLive(uid: string, channelId: string, b: { title?: string; event_id?: string | null }) {
  const { perms, channel } = await channelPerms(uid, channelId);
  if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.CONNECT)) throw forbid();
  if (!channel.guild_id) throw bad("Besprechungsprotokolle gibt es nur in Sprachkanälen eines Servers");
  if (channel.type !== "voice" && channel.type !== "stage") throw bad("Kein Sprachkanal");
  const gid = channel.guild_id;
  const [live] = await sql`SELECT id FROM meetings WHERE channel_id = ${channelId} AND status = 'live'`;
  if (live) throw new HttpError(409, "In diesem Call läuft bereits ein Protokoll");
  if (b.event_id && !(await eventOf(gid, b.event_id))) throw bad("Termin nicht gefunden");
  const mid = id();
  const title = cleanText(b.title, 160) || defaultTitle(channel.name || "Besprechung");
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO meetings (id, guild_id, channel_id, title, status, created_by, event_id, search_text) VALUES (${mid}, ${gid}, ${channelId}, ${title}, 'live', ${uid}, ${b.event_id ?? null}, ${title})`;
    await tx`INSERT INTO meeting_participants (meeting_id, user_id, consent) VALUES (${mid}, ${uid}, 'granted')`;
  });
  return broadcast(mid);
}

/** Manuelle Besprechung (ohne Live-Call): Transkript/Notizen kommen nachträglich. */
export async function createManual(uid: string, gid: string, b: { title: string; channel_id?: string | null; event_id?: string | null; started_at?: string | null }) {
  const perms = await guildPerms(uid, gid);
  if (!has(perms, P.VIEW_CHANNEL)) throw forbid();
  const title = cleanText(b.title, 160);
  if (!title) throw bad("Titel fehlt");
  if (b.channel_id) { const c = await channelPerms(uid, b.channel_id); if (c.channel.guild_id !== gid || !has(c.perms, P.VIEW_CHANNEL)) throw bad("Kanal nicht gefunden"); }
  if (b.event_id && !(await eventOf(gid, b.event_id))) throw bad("Termin nicht gefunden");
  let started = new Date();
  if (b.started_at) { const d = new Date(b.started_at); if (!Number.isNaN(d.getTime()) && d.getTime() < Date.now() + 86400e3) started = d; }
  const mid = id();
  await sql.begin(async (tx: any) => {
    await tx`INSERT INTO meetings (id, guild_id, channel_id, title, status, created_by, started_at, ended_at, event_id, search_text)
      VALUES (${mid}, ${gid}, ${b.channel_id ?? null}, ${title}, 'ended', ${uid}, ${started}, ${started}, ${b.event_id ?? null}, ${title})`;
    await tx`INSERT INTO meeting_participants (meeting_id, user_id, consent) VALUES (${mid}, ${uid}, 'granted')`;
  });
  changed(gid, { meetingId: mid });
  return serialize(uid, await loadMeeting(mid));
}

export async function setConsent(uid: string, mid: string, granted: boolean, deleteMine = false) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (m.status !== "live") throw bad("Die Besprechung ist beendet");
  if (m.channel_id) { const c = await channelPerms(uid, m.channel_id); if (!has(c.perms, P.CONNECT)) throw forbid(); }
  const consent = granted ? "granted" : f.consent === "granted" ? "withdrawn" : f.consent === "withdrawn" ? "withdrawn" : "declined";
  await sql`INSERT INTO meeting_participants (meeting_id, user_id, consent) VALUES (${mid}, ${uid}, ${consent})
    ON CONFLICT (meeting_id, user_id) DO UPDATE SET consent = EXCLUDED.consent, consent_at = now()`;
  let removed = 0;
  if (!granted && deleteMine) removed = (await sql`DELETE FROM meeting_segments WHERE meeting_id = ${mid} AND (user_id = ${uid} OR created_by = ${uid}) RETURNING id`).length;
  const state = await broadcast(mid);
  return { ok: true, consent, removed, meeting: state };
}

export async function endMeeting(uid: string, mid: string, reason: "manual" | "empty" | "too_long" = "manual") {
  const m = await loadMeeting(mid);
  if (reason === "manual") {
    const f = await factsFor(uid, m);
    if (!f.isMember) throw notFound("Besprechung nicht gefunden");
    if (!(f.isCreator || f.isAdmin)) throw forbid("Nur die Person, die das Protokoll gestartet hat, oder Administratoren können es beenden");
  }
  if (m.status === "ended") return { ok: true };
  await sql`UPDATE meetings SET status = 'ended', ended_at = now() WHERE id = ${mid}`;
  await broadcast(mid);
  if (m.channel_id) emitToChannel(m.channel_id, "meeting:ended", { id: mid, channel_id: m.channel_id, reason });
  return { ok: true };
}

// ------------------------------------------------------------------ Segmente
async function consentedIds(mid: string): Promise<string[]> {
  return (await sql`SELECT user_id FROM meeting_participants WHERE meeting_id = ${mid} AND consent = 'granted'`).map((r) => r.user_id as string);
}
async function nameOf(uid: string): Promise<string> {
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${uid}`;
  return u?.display_name ?? "Unbekannt";
}
async function segmentCount(mid: string): Promise<number> {
  const [r] = await sql`SELECT count(*)::int AS n FROM meeting_segments WHERE meeting_id = ${mid}`;
  return r.n;
}
function pushLive(mid: string, ids: string[], segs: any[]) {
  for (const u of ids) emitToUser(u, "meeting:segments", { meetingId: mid, segments: segs });
}

/** Live-Spracherkennung: Die Person schickt NUR ihre eigenen Äußerungen – und nur, solange sie zugestimmt hat und das Protokoll läuft. */
export async function addSpeech(uid: string, mid: string, items: { text: string; at?: number | null }[]) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (m.status !== "live") throw bad("Das Protokoll läuft nicht mehr");
  if (f.consent !== "granted") throw forbid("Du hast dem Protokoll nicht zugestimmt");
  if (items.length > MAX_BATCH) throw bad("Zu viele Segmente auf einmal");
  if ((await segmentCount(mid)) + items.length > MAX_SEGMENTS) throw bad("Das Protokoll ist voll");
  const name = await nameOf(uid);
  const t0 = new Date(m.started_at).getTime(), now = Date.now();
  const rows = [];
  for (const it of items) {
    const text = cleanText(it.text);
    if (!text) continue;
    const at = typeof it.at === "number" && it.at > t0 - 60_000 && it.at < now + 60_000 ? it.at : now;
    rows.push({ id: id(), meeting_id: mid, user_id: uid, speaker_name: name, source: "speech" as Source, text, spoken_at: new Date(at), offset_ms: Math.max(0, at - t0), created_by: uid });
  }
  if (rows.length) await sql`INSERT INTO meeting_segments ${sql(rows, "id", "meeting_id", "user_id", "speaker_name", "source", "text", "spoken_at", "offset_ms", "created_by")}`;
  pushLive(mid, await consentedIds(mid), rows.map((r) => ({ id: r.id, speaker: r.speaker_name, user_id: uid, text: r.text, offset_ms: r.offset_ms, source: "speech" })));
  return { saved: rows.length };
}

export async function addNote(uid: string, mid: string, text: string) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (!canContribute(f)) throw forbid("Du hast dem Protokoll nicht zugestimmt");
  const t = cleanText(text);
  if (!t) throw bad("Notiz ist leer");
  if ((await segmentCount(mid)) >= MAX_SEGMENTS) throw bad("Das Protokoll ist voll");
  const sid = id(), now = new Date();
  const off = m.status === "live" ? Math.max(0, now.getTime() - new Date(m.started_at).getTime()) : null;
  await sql`INSERT INTO meeting_segments (id, meeting_id, user_id, speaker_name, source, text, spoken_at, offset_ms, created_by)
    VALUES (${sid}, ${mid}, ${uid}, ${await nameOf(uid)}, 'note', ${t}, ${now}, ${off}, ${uid})`;
  pushLive(mid, await consentedIds(mid), [{ id: sid, speaker: await nameOf(uid), user_id: uid, text: t, offset_ms: off, source: "note" }]);
  changed(m.guild_id, { meetingId: mid });
  return { id: sid };
}

/** Transkript einfügen/hochladen (Fallback ohne Spracherkennung). Sprecher werden – wenn eindeutig – Mitgliedern zugeordnet. */
export async function addTranscript(uid: string, mid: string, text: string, speaker?: string) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (!canContribute(f)) throw forbid("Du hast dem Protokoll nicht zugestimmt");
  if (typeof text !== "string" || !text.trim()) throw bad("Kein Text");
  if (text.length > MAX_PASTE_CHARS) throw bad(`Text zu lang (max. ${MAX_PASTE_CHARS.toLocaleString("de-DE")} Zeichen)`);
  const me = await nameOf(uid);
  const parsed = parseTranscript(text, cleanText(speaker, 40) || me);
  if (!parsed.length) throw bad("Im Text wurde nichts Verwertbares gefunden");
  const have = await segmentCount(mid);
  if (have + parsed.length > MAX_SEGMENTS) throw bad(`Zu viele Segmente (max. ${MAX_SEGMENTS}, schon ${have})`);
  const members = await sql`SELECT u.id, u.username, u.display_name, mb.nick FROM members mb JOIN users u ON u.id = mb.user_id WHERE mb.guild_id = ${m.guild_id}`;
  const byName = new Map<string, string | null>();
  for (const s of parsed) {
    const k = s.speaker.toLowerCase();
    if (byName.has(k)) continue;
    const hit = members.filter((x) => [x.username, x.display_name, x.nick].some((v) => v && String(v).toLowerCase() === k));
    byName.set(k, hit.length === 1 ? (hit[0].id as string) : null);
  }
  const base = Date.now();
  const rows = parsed.map((s, i) => ({
    id: id(), meeting_id: mid, user_id: byName.get(s.speaker.toLowerCase()) ?? null, speaker_name: s.speaker, source: "upload" as Source, text: s.text,
    spoken_at: new Date(base + i), offset_ms: s.offsetMs, created_by: uid,
  }));
  for (let i = 0; i < rows.length; i += 500) await sql`INSERT INTO meeting_segments ${sql(rows.slice(i, i + 500), "id", "meeting_id", "user_id", "speaker_name", "source", "text", "spoken_at", "offset_ms", "created_by")}`;
  pushLive(mid, await consentedIds(mid), rows.slice(0, 200).map((r) => ({ id: r.id, speaker: r.speaker_name, user_id: r.user_id, text: r.text, offset_ms: r.offset_ms, source: "upload" })));
  changed(m.guild_id, { meetingId: mid });
  return { added: rows.length, speakers: [...new Set(parsed.map((s) => s.speaker))] };
}

export async function deleteSegment(uid: string, mid: string, sid: string) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  const [s] = await sql`SELECT user_id, created_by FROM meeting_segments WHERE id = ${sid} AND meeting_id = ${mid}`;
  if (!s) throw notFound("Segment nicht gefunden");
  if (!(s.user_id === uid || s.created_by === uid || f.isCreator || f.isAdmin)) throw forbid("Du darfst nur eigene Beiträge löschen");
  await sql`DELETE FROM meeting_segments WHERE id = ${sid}`;
  if (m.channel_id) emitToChannel(m.channel_id, "meeting:segment-deleted", { meetingId: mid, id: sid });
  changed(m.guild_id, { meetingId: mid });
  return { ok: true };
}

/** „Meine Beiträge löschen“ (Datenschutz): entfernt alles, was diese Person gesprochen oder notiert hat. */
export async function deleteMySegments(uid: string, mid: string) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  const r = await sql`DELETE FROM meeting_segments WHERE meeting_id = ${mid} AND (user_id = ${uid} OR (created_by = ${uid} AND source <> 'upload')) RETURNING id`;
  changed(m.guild_id, { meetingId: mid });
  return { removed: r.length };
}

export async function getDetail(uid: string, mid: string) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  const base = await serialize(uid, m, f);
  if (!canViewContent(f)) return { ...base, segments: [] };
  const segs = await sql`SELECT id, user_id, speaker_name, source, text, spoken_at, offset_ms, created_by FROM meeting_segments WHERE meeting_id = ${mid} ORDER BY spoken_at, id LIMIT ${MAX_SEGMENTS}`;
  return { ...base, segments: segs.map((s) => ({ id: s.id, user_id: s.user_id, speaker: s.speaker_name, source: s.source, text: s.text, at: s.spoken_at, offset_ms: s.offset_ms, mine: s.user_id === uid || s.created_by === uid })) };
}

/** Transkript als Text – für Claude, Export und Wiki. */
export async function transcriptText(mid: string, maxChars = Infinity) {
  const m = await loadMeeting(mid);
  const segs = await sql<SegmentRow[]>`SELECT speaker_name, text, source, spoken_at, offset_ms FROM meeting_segments WHERE meeting_id = ${mid} ORDER BY spoken_at, id`;
  return { text: formatTranscript(segs, m.started_at, maxChars), count: segs.length };
}

// ------------------------------------------------------------------ Bearbeiten & Löschen
export async function updateMeeting(uid: string, mid: string, b: { title?: string; event_id?: string | null }) {
  const m = await loadMeeting(mid);
  const f = await needView(uid, m);
  if (!(f.isCreator || f.isAdmin)) throw forbid("Nur die Person, die die Besprechung angelegt hat, oder Administratoren können sie ändern");
  const title = b.title !== undefined ? cleanText(b.title, 160) : m.title;
  if (!title) throw bad("Titel fehlt");
  const eventId = b.event_id === undefined ? m.event_id : b.event_id;
  if (eventId && !(await eventOf(m.guild_id, eventId))) throw bad("Termin nicht gefunden");
  await sql`UPDATE meetings SET title = ${title}, event_id = ${eventId}, search_text = ${searchTextOf(title, m.summary)} WHERE id = ${mid}`;
  await broadcast(mid);
  return serialize(uid, await loadMeeting(mid));
}

export async function deleteMeeting(uid: string, mid: string, removePublished = false) {
  const m = await loadMeeting(mid);
  const f = await factsFor(uid, m);
  if (!f.isMember) throw notFound("Besprechung nicht gefunden");
  if (!canDelete(f)) throw forbid("Nur die Person, die die Besprechung angelegt hat, oder Administratoren können sie löschen");
  if (removePublished) {
    if (m.wiki_doc_id) await sql`DELETE FROM docs WHERE id = ${m.wiki_doc_id}`;
    if (m.message_id) { const [msg] = await sql`DELETE FROM messages WHERE id = ${m.message_id} RETURNING channel_id`; if (msg) emitToChannel(msg.channel_id, "message:delete", { id: m.message_id, channelId: msg.channel_id }); }
  }
  await sql`DELETE FROM meetings WHERE id = ${mid}`;   // Segmente und Teilnehmer folgen per ON DELETE CASCADE
  if (m.channel_id) emitToChannel(m.channel_id, "meeting:ended", { id: mid, channel_id: m.channel_id, reason: "deleted" });
  changed(m.guild_id, { meetingId: mid, deleted: true });
  return { ok: true };
}

// ------------------------------------------------------------------ Zusammenfassung (Claude über das Abo der auslösenden Person)
export async function saveSummary(uid: string, mid: string, raw: unknown, by: "claude" | "manual" = "claude") {
  const m = await loadMeeting(mid);
  await needView(uid, m);
  const s0 = normalizeSummary(raw);
  const members = await sql`SELECT u.id, u.username, u.display_name, mb.nick FROM members mb JOIN users u ON u.id = mb.user_id WHERE mb.guild_id = ${m.guild_id}`;
  const keep = new Map((m.summary?.tasks ?? []).filter((t) => t.task_id).map((t) => [t.title, t.task_id]));
  const s: Summary = { ...s0, tasks: matchAssignees(s0.tasks, members as any).map((t) => ({ ...t, task_id: t.task_id ?? keep.get(t.title) ?? null })) };
  await sql`UPDATE meetings SET summary = ${sql.json(s as any)}, summary_status = 'done', summary_error = NULL, summary_at = now(), summary_by = ${by === "claude" ? uid : m.summary_by ?? uid},
    search_text = ${searchTextOf(m.title, s)} WHERE id = ${mid}`;
  await broadcast(mid);
  return s;
}

const watchers = new Map<string, NodeJS.Timeout>();
/** Beobachtet den Claude-Lauf: endet er ohne gespeichertes Ergebnis (Token abgelehnt, Limit, abgebrochen …), wird der Fehler an der Besprechung sichtbar. */
function watchRun(mid: string, runId: string) {
  const t0 = Date.now();
  let settled = false;
  const tick = setInterval(async () => {
    try {
      const [m] = await sql`SELECT summary_status, summary_run FROM meetings WHERE id = ${mid}`;
      if (!m || m.summary_status !== "pending" || m.summary_run !== runId) return stop();
      const r = runOwner(runId);
      const live = r && (r.state === "queued" || r.state === "running");
      if (live && Date.now() - t0 < SUMMARY_TIMEOUT_MS) return;
      if (r && !settled) { settled = true; return; }              // Lauf eben beendet: Ergebnis/Fehlermeldung erst noch in die Nachricht schreiben lassen
      let msg = "Claude hat kein Ergebnis gespeichert. Versuch es noch einmal.";
      if (!r) msg = "Claude hat kein Ergebnis gespeichert.";
      else if (r.state === "cancelled") msg = "Der Auftrag wurde abgebrochen.";
      else if (r.state === "error" && r.messageIds.length) {
        const [last] = await sql`SELECT content FROM messages WHERE id = ${r.messageIds[r.messageIds.length - 1]}`;
        const c = String(last?.content ?? "");
        if (c.includes("⚠️")) msg = c.split("⚠️").pop()!.trim().slice(0, 500);
      }
      await sql`UPDATE meetings SET summary_status = 'error', summary_error = ${msg} WHERE id = ${mid} AND summary_status = 'pending' AND summary_run = ${runId}`;
      await broadcast(mid);
      stop();
    } catch { /* nächster Versuch */ }
  }, 2000);
  tick.unref();
  const stop = () => { clearInterval(tick); watchers.delete(runId); };
  watchers.set(runId, tick);
}

export async function summarize(uid: string, mid: string, channelId?: string | null) {
  const m = await loadMeeting(mid);
  const f = await needView(uid, m);
  if (m.status !== "ended") throw bad("Beende zuerst das Protokoll – dann kann Claude zusammenfassen");
  if (!(await segmentCount(mid))) throw bad("Es gibt noch keinen Inhalt: Füge ein Transkript oder Notizen hinzu");
  if (!has(f.perms, P.USE_CLAUDE)) throw forbid("Du darfst Claude auf diesem Server nicht nutzen");
  const [g] = await sql`SELECT claude_enabled FROM guilds WHERE id = ${m.guild_id}`;
  if (!g?.claude_enabled) throw bad("Claude ist auf diesem Server ausgeschaltet");
  if (!(await hasAbo(uid))) throw bad("Dafür brauchst du dein Claude-Abo: Einstellungen → Claude über mein Abo");
  if (m.summary_status === "pending" && Date.now() - new Date(m.summary_at ?? m.ended_at ?? m.started_at).getTime() < SUMMARY_TIMEOUT_MS && m.summary_run && runOwner(m.summary_run)) throw new HttpError(409, "Claude arbeitet bereits an dieser Zusammenfassung");
  let ch = channelId ?? m.channel_id;
  if (!ch) { const [c] = await sql`SELECT id FROM channels WHERE guild_id = ${m.guild_id} AND type = 'claude' ORDER BY position LIMIT 1`; ch = c?.id ?? null; }
  if (!ch) throw bad("Wähle einen Kanal, in dem Claude arbeiten soll");
  const c = await channelPerms(uid, ch);
  if (c.channel.guild_id !== m.guild_id || !has(c.perms, P.VIEW_CHANNEL) || !has(c.perms, P.SEND_MESSAGES)) throw forbid("Du darfst in diesem Kanal nicht schreiben");
  const runId = await enqueueAbo({ channelId: ch, userId: uid, guildId: m.guild_id, instruction: summaryInstruction(mid, m.title, new Date().toISOString().slice(0, 10)) });
  await sql`UPDATE meetings SET summary_status = 'pending', summary_error = NULL, summary_by = ${uid}, summary_run = ${runId}, summary_at = now() WHERE id = ${mid}`;
  await broadcast(mid);
  watchRun(mid, runId);
  return { run_id: runId, channel_id: ch };
}

// ------------------------------------------------------------------ Aufgaben (erst nach Bestätigung der Person)
export interface TaskPick { title: string; assignee_id?: string | null; due_date?: string | null; priority?: number; notes?: string; index?: number }

export async function createTasks(uid: string, mid: string, items: TaskPick[], projectId?: string | null) {
  const m = await loadMeeting(mid);
  await needView(uid, m);
  await work.canWrite(uid, m.guild_id);
  if (!items.length) throw bad("Keine Aufgaben ausgewählt");
  if (items.length > 40) throw bad("Zu viele Aufgaben auf einmal");
  const sum: Summary = m.summary ?? { summary: "", decisions: [], open_questions: [], tasks: [] };
  const created: { id: string; key: string; title: string; index: number | null }[] = [];
  const when = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" }).format(new Date(m.started_at));
  for (const it of items) {
    const title = cleanText(it.title, 300);
    if (!title) continue;
    const idx = Number.isInteger(it.index) ? (it.index as number) : null;
    if (idx !== null && sum.tasks[idx]?.task_id) continue;                   // nicht doppelt anlegen
    const due = it.due_date && /^\d{4}-\d{2}-\d{2}$/.test(it.due_date) ? it.due_date : null;
    const t = await work.createTask(m.guild_id, uid, {
      title, description: [cleanText(it.notes, 1000), `Aus der Besprechung „${m.title}“ (${when}).`].filter(Boolean).join("\n\n"),
      assignee_id: it.assignee_id ?? null, due_date: due, priority: typeof it.priority === "number" ? Math.max(0, Math.min(4, Math.round(it.priority))) : 0,
      project_id: projectId ?? null, link_type: "meeting", link_id: mid,
    });
    created.push({ id: t.id, key: t.key, title: t.title, index: idx });
    if (idx !== null && sum.tasks[idx]) sum.tasks[idx].task_id = t.id;
  }
  if (m.summary) await sql`UPDATE meetings SET summary = ${sql.json(sum as any)} WHERE id = ${mid}`;
  await broadcast(mid);
  return { created };
}

// ------------------------------------------------------------------ Protokoll ablegen (Wiki / Chat) – nur auf ausdrücklichen Wunsch
export async function publish(uid: string, mid: string, o: { wiki_channel_id?: string | null; chat_channel_id?: string | null; include_transcript?: boolean }) {
  const m = await loadMeeting(mid);
  const f = await needView(uid, m);
  if (!(f.isCreator || f.isAdmin || f.consent === "granted")) throw forbid();
  if (!m.summary) throw bad("Es gibt noch keine Zusammenfassung");
  if (!o.wiki_channel_id && !o.chat_channel_id) throw bad("Wähle ein Ziel (Wiki oder Chat)");
  const parts = (await participantsOf(mid)).filter((p) => p.consent !== "declined").map((p) => p.display_name as string);
  const ev = await eventOf(m.guild_id, m.event_id);
  const input = { title: m.title, startedAt: m.started_at, endedAt: m.ended_at, participants: parts, summary: m.summary, eventTitle: ev?.title ?? null };
  const result: { wiki_doc_id?: string; message_id?: string; wiki_channel_id?: string } = {};
  if (o.wiki_channel_id) {
    const c = await channelPerms(uid, o.wiki_channel_id);
    if (c.channel.guild_id !== m.guild_id || c.channel.type !== "docs") throw bad("Das ist kein Wiki-Kanal dieses Servers");
    const transcript = o.include_transcript ? (await transcriptText(mid, 200_000)).text : null;
    const d = await createDoc(uid, o.wiki_channel_id, m.title.slice(0, 200), protocolMarkdown({ ...input, transcript }));
    result.wiki_doc_id = d.id; result.wiki_channel_id = o.wiki_channel_id;
  }
  if (o.chat_channel_id) {
    const c = await channelPerms(uid, o.chat_channel_id);
    if (c.channel.guild_id !== m.guild_id || !has(c.perms, P.VIEW_CHANNEL) || !has(c.perms, P.SEND_MESSAGES)) throw forbid("Du darfst in diesem Kanal nicht schreiben");
    const msg = await createMessage({ channelId: o.chat_channel_id, authorId: uid, content: chatMarkdown(input) });
    result.message_id = msg.id;
  }
  await sql`UPDATE meetings SET wiki_doc_id = COALESCE(${result.wiki_doc_id ?? null}, wiki_doc_id), message_id = COALESCE(${result.message_id ?? null}, message_id), published_at = now() WHERE id = ${mid}`;
  await broadcast(mid);
  return result;
}

// ------------------------------------------------------------------ Automatik: leere Calls beenden, hängende Zusammenfassungen auflösen
const emptySince = new Map<string, number>();
let sweepTimer: NodeJS.Timeout | null = null;
export async function sweep(now = Date.now()) {
  const lives = await sql`SELECT id, channel_id, started_at FROM meetings WHERE status = 'live'`;
  const seen = new Set<string>();
  for (const m of lives) {
    seen.add(m.id);
    const empty = m.channel_id ? voiceUserIds(m.channel_id).length === 0 : true;
    if (!empty) emptySince.delete(m.id); else if (!emptySince.has(m.id)) emptySince.set(m.id, now);
    const why = shouldAutoEnd({ startedAt: new Date(m.started_at).getTime(), emptySince: emptySince.get(m.id) ?? null }, now);
    if (why) { emptySince.delete(m.id); await endMeeting("", m.id, why).catch(() => {}); }
  }
  for (const k of emptySince.keys()) if (!seen.has(k)) emptySince.delete(k);
  const stuck = await sql`UPDATE meetings SET summary_status = 'error', summary_error = 'Die Zusammenfassung wurde nicht fertig (Server neu gestartet?). Starte sie noch einmal.'
    WHERE summary_status = 'pending' AND summary_at < now() - interval '25 minutes' RETURNING id, guild_id`;
  for (const s of stuck) changed(s.guild_id, { meetingId: s.id });
}
export function startSweeper() {
  if (sweepTimer) return;
  sweepTimer = setInterval(() => { sweep().catch(() => {}); }, 60_000);
  sweepTimer.unref();
}

export { CLAUDE_TRANSCRIPT_CHARS };
