/**
 * Entwürfe, die Claude in Automationen formuliert hat. Außenwirkung (Nachricht in einen Kanal) entsteht ausschließlich durch die
 * Freigabe eines Menschen – mit dessen Rechten im Zielkanal. Entwürfe verfallen nach 14 Tagen.
 */
import { sql } from "../../lib/db.js";
import { guildPerms, channelPerms, notFound, bad, audit } from "../../lib/access.js";
import { P, has } from "../../lib/perms.js";
import { createMessage } from "../../lib/messages.js";
import { emitToGuild } from "../../lib/realtime.js";
import { neutralizeMentions, parseChain } from "./logic.js";
import { flowCtx, ensureBot } from "./engine.js";
import { requireManage, changed } from "./service.js";

export const DRAFT_TTL_DAYS = 14;
export const MAX_BODY = 4000;

export interface DraftRow {
  id: string; guild_id: string; automation_id: string; run_id: string | null; step_id: string | null; owner_id: string; title: string; body: string; recipient: string;
  target: { kind: "none" } | { kind: "channel"; channelId: string }; status: string; depth: number; chain: string; edited: boolean;
  decided_by: string | null; decided_at: Date | null; sent_message_id: string | null; error: string | null; created_at: Date;
}

const touch = (gid: string) => emitToGuild(gid, "hub:update", { guildId: gid, module: "automations", drafts: true });

async function getDraft(did: string): Promise<DraftRow> {
  const [d] = await sql`SELECT * FROM flow_drafts WHERE id = ${did}`;
  if (!d) throw notFound("Entwurf nicht gefunden");
  return d as unknown as DraftRow;
}

export async function expireOld() {
  await sql`UPDATE flow_drafts SET status = 'expired' WHERE status = 'pending' AND created_at < now() - ${DRAFT_TTL_DAYS + " days"}::interval`;
}

async function serialize(rows: DraftRow[]) {
  const ids = [...new Set(rows.map((r) => r.automation_id))];
  const autos = ids.length ? await sql`SELECT a.id, a.name, u.display_name AS owner_name FROM flow_automations a JOIN users u ON u.id = a.owner_id WHERE a.id IN ${sql(ids)}` : [];
  const names = new Map(autos.map((a: any) => [a.id, a]));
  const chIds = [...new Set(rows.map((r) => (r.target as any)?.channelId).filter(Boolean))];
  const chans = chIds.length ? await sql`SELECT id, name FROM channels WHERE id IN ${sql(chIds)}` : [];
  const cn = new Map(chans.map((c: any) => [c.id, c.name]));
  const dec = [...new Set(rows.map((r) => r.decided_by).filter(Boolean) as string[])];
  const users = dec.length ? await sql`SELECT id, display_name FROM users WHERE id IN ${sql(dec)}` : [];
  const un = new Map(users.map((u: any) => [u.id, u.display_name]));
  return rows.map((r) => ({
    id: r.id, automationId: r.automation_id, automationName: (names.get(r.automation_id) as any)?.name ?? "?", ownerName: (names.get(r.automation_id) as any)?.owner_name ?? "?",
    title: r.title, body: r.body, recipient: r.recipient, target: r.target, targetName: (r.target as any)?.channelId ? cn.get((r.target as any).channelId) ?? null : null,
    status: r.status, edited: r.edited, decidedByName: r.decided_by ? un.get(r.decided_by) ?? null : null, decidedAt: r.decided_at, error: r.error, createdAt: r.created_at,
    expiresAt: new Date(new Date(r.created_at).getTime() + DRAFT_TTL_DAYS * 86_400_000).toISOString(),
  }));
}

export async function listDrafts(uid: string, gid: string, status: "pending" | "done" | "all" = "pending") {
  await requireManage(uid, gid);
  await expireOld();
  const rows = (status === "pending"
    ? await sql`SELECT * FROM flow_drafts WHERE guild_id = ${gid} AND status = 'pending' ORDER BY created_at DESC LIMIT 100`
    : status === "done"
      ? await sql`SELECT * FROM flow_drafts WHERE guild_id = ${gid} AND status <> 'pending' ORDER BY coalesce(decided_at, created_at) DESC LIMIT 100`
      : await sql`SELECT * FROM flow_drafts WHERE guild_id = ${gid} ORDER BY created_at DESC LIMIT 100`) as unknown as DraftRow[];
  return serialize(rows);
}

export async function pendingCount(uid: string, gid: string): Promise<number> {
  const perms = await guildPerms(uid, gid);
  if (!has(perms, P.MANAGE_CONNECTORS)) return 0;
  const [r] = await sql`SELECT count(*)::int AS n FROM flow_drafts WHERE guild_id = ${gid} AND status = 'pending' AND created_at > now() - ${DRAFT_TTL_DAYS + " days"}::interval`;
  return r?.n ?? 0;
}

export async function editDraft(uid: string, did: string, input: { title?: string; body?: string }) {
  const d = await getDraft(did);
  await requireManage(uid, d.guild_id);
  if (d.status !== "pending") throw bad("Dieser Entwurf wurde schon entschieden");
  const body = input.body === undefined ? d.body : String(input.body).trim();
  if (!body) throw bad("Der Entwurf darf nicht leer sein");
  if (body.length > MAX_BODY) throw bad(`Der Entwurf ist zu lang (höchstens ${MAX_BODY} Zeichen)`);
  const title = input.title === undefined ? d.title : String(input.title).trim().slice(0, 200);
  await sql`UPDATE flow_drafts SET body = ${body}, title = ${title}, edited = edited OR ${body !== d.body} WHERE id = ${did} AND status = 'pending'`;
  touch(d.guild_id);
  return (await serialize([await getDraft(did)]))[0];
}

/** Freigeben: Der Mensch entscheidet. Bei Ziel „Kanal“ wird erst jetzt gepostet – als Bot der Automation, mit den Rechten der freigebenden Person im Kanal. */
export async function approveDraft(uid: string, did: string) {
  const d0 = await getDraft(did);
  await requireManage(uid, d0.guild_id);
  const [claimed] = await sql`UPDATE flow_drafts SET status = 'approved', decided_by = ${uid}, decided_at = now()
    WHERE id = ${did} AND status = 'pending' AND created_at > now() - ${DRAFT_TTL_DAYS + " days"}::interval RETURNING *`;
  if (!claimed) {
    const d = await getDraft(did);
    throw bad(d.status === "pending" || d.status === "expired" ? "Dieser Entwurf ist abgelaufen" : "Dieser Entwurf wurde schon entschieden");
  }
  const d = claimed as unknown as DraftRow;
  try {
    let messageId: string | null = null;
    if (d.target.kind === "channel") {
      const { perms, channel } = await channelPerms(uid, d.target.channelId);
      if (channel.guild_id !== d.guild_id) throw new Error("Der Kanal gehört nicht zu diesem Server");
      if (!has(perms, P.VIEW_CHANNEL) || !has(perms, P.SEND_MESSAGES)) throw new Error(`Du darfst in #${channel.name} nicht schreiben`);
      const [a] = await sql`SELECT id, name FROM flow_automations WHERE id = ${d.automation_id}`;
      if (!a) throw new Error("Die Automation existiert nicht mehr");
      const bot = await ensureBot(a as any);
      const text = neutralizeMentions(d.body).slice(0, 4000);
      // Schleifenschutz: Die Nachricht gehört zur Kette der Automation, die den Entwurf erzeugt hat
      const m: any = await flowCtx.run({ depth: d.depth + 1, chain: [...parseChain(d.chain), d.automation_id] }, () =>
        createMessage({ channelId: d.target.kind === "channel" ? d.target.channelId : "", authorId: bot, content: text, data: { automation: d.automation_id, draft: d.id, approvedBy: uid } }));
      messageId = m?.id ?? null;
    }
    await sql`UPDATE flow_drafts SET sent_message_id = ${messageId} WHERE id = ${did}`;
    await audit(d.guild_id, uid, "automation.draft.approve", did, { automation: d.automation_id, target: d.target.kind });
  } catch (e) {
    await sql`UPDATE flow_drafts SET status = 'failed', error = ${(e instanceof Error ? e.message : String(e)).slice(0, 300)} WHERE id = ${did}`;
    touch(d.guild_id);
    throw bad(`Senden fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`);
  }
  touch(d.guild_id);
  changed(d.guild_id, { id: d.automation_id });
  return (await serialize([await getDraft(did)]))[0];
}

export async function rejectDraft(uid: string, did: string) {
  const d0 = await getDraft(did);
  await requireManage(uid, d0.guild_id);
  const [r] = await sql`UPDATE flow_drafts SET status = 'rejected', decided_by = ${uid}, decided_at = now() WHERE id = ${did} AND status = 'pending' RETURNING *`;
  if (!r) throw bad("Dieser Entwurf wurde schon entschieden");
  await audit(d0.guild_id, uid, "automation.draft.reject", did, { automation: d0.automation_id });
  touch(d0.guild_id);
  return (await serialize([await getDraft(did)]))[0];
}

