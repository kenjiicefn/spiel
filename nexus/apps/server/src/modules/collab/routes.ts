/**
 * Live-Zusammenarbeit – REST: konfliktfreies Speichern von Wiki-Seiten (Revision + Dreiwege-Merge) und
 * Zell-Updates in Tabellen (nur geänderte Felder, mit Erwartungswert). Dazu Socket-Presence (rooms.ts)
 * und Live-Push („collab:doc“, „collab:row“) an alle, die lesen dürfen.
 */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sql } from "../../lib/db.js";
import { requireUser } from "../../lib/auth.js";
import { P } from "../../lib/perms.js";
import { requireChannelPerm, notFound } from "../../lib/access.js";
import * as data from "../../lib/dataService.js";
import { emitToRoom } from "../../lib/realtime.js";
import { cellKey, makeBucket, roomName, withLock } from "./logic.js";
import { merge3 } from "./merge.js";
import { authorize, initCollabSockets, peersOf } from "./rooms.js";

const MAX = 500_000;
const clip = (s: string, n = 400) => (s.length > n ? s.slice(0, n) + " …" : s);
const buckets = new Map<string, () => boolean>();
const allow = (uid: string) => { let b = buckets.get(uid); if (!b) { b = makeBucket(8, 30); buckets.set(uid, b); if (buckets.size > 5000) buckets.clear(); } return b(); }; // 8 Speichervorgänge/s je Person

let hooked = false;
function hookEvents() {
  if (hooked) return; hooked = true;
  // Jede Änderung (auch durch Claude, Import, Automationen) wird live an die Leser des Dokuments/der Tabelle gepusht.
  data.docHooks.push((e) => {
    void sql`SELECT rev, updated_by, title FROM docs WHERE id = ${e.doc.id}`.then(([d]) => {
      if (d) emitToRoom(roomName("doc", e.doc.id), "collab:doc", { docId: e.doc.id, rev: d.rev, by: e.actor, title: d.title });
    }).catch(() => {});
  });
  data.rowHooks.push((e) => {
    void sql`SELECT rev FROM db_rows WHERE id = ${e.rowId}`.then(([r]) => {
      emitToRoom(roomName("table", e.table.id), "collab:row", { tableId: e.table.id, rowId: e.rowId, action: e.action, data: e.action === "delete" ? null : e.data, rev: r?.rev ?? 0, by: e.actor ?? null });
    }).catch(() => {});
  });
}

const nameOf = async (uid: string | null | undefined) => (uid ? (await sql`SELECT display_name FROM users WHERE id = ${uid}`)[0]?.display_name ?? null : null);

export async function saveDoc(uid: string, did: string, b: { baseRev: number; base: string; content: string; title?: string }) {
  return withLock(`doc:${did}`, async () => {
    const [d] = await sql`SELECT * FROM docs WHERE id = ${did}`;
    if (!d) throw notFound("Seite nicht gefunden");
    await requireChannelPerm(uid, d.channel_id, P.MANAGE_DATA);
    const title = b.title && b.title !== d.title ? b.title : undefined;
    let content = b.content, merged = false;
    if (d.rev !== b.baseRev && d.content !== b.content) {
      const m = merge3(b.base, b.content, d.content);
      if (!m.clean) {
        const [u] = await sql`SELECT display_name FROM users WHERE id = ${d.updated_by}`;
        return { conflict: true as const, rev: d.rev, title: d.title, theirs: d.content, by: u?.display_name ?? null, at: d.updated_at,
          conflicts: m.conflicts.slice(0, 5).map((c) => ({ mine: clip(c.mine), theirs: clip(c.theirs) })), total: m.conflicts.length, mergedMine: m.mine, mergedTheirs: m.theirs };
      }
      content = m.mine; merged = content !== b.content;
    }
    if (content !== d.content || title) await data.updateDoc(uid, did, { ...(title ? { title } : {}), content });
    const [n] = await sql`SELECT d.rev, d.title, d.content, d.updated_at, u.display_name AS updated_by_name FROM docs d LEFT JOIN users u ON u.id = d.updated_by WHERE d.id = ${did}`;
    return { conflict: false as const, merged, rev: n.rev as number, content: n.content as string, title: n.title as string, updated_at: n.updated_at, updated_by_name: n.updated_by_name };
  });
}

export async function saveCells(uid: string, rid: string, changes: Record<string, unknown>, expect: Record<string, unknown>) {
  return withLock(`row:${rid}`, async () => {
    const [r] = await sql`SELECT * FROM db_rows WHERE id = ${rid}`;
    if (!r) throw notFound("Zeile nicht gefunden");
    const t = await data.tableAccess(uid, r.table_id, true);
    const next = data.coerce(t.fields, changes);
    const conflicts: { fieldId: string; field: string; mine: unknown; theirs: unknown; base: unknown }[] = [];
    for (const [fid, v] of Object.entries(next)) {
      if (!(fid in expect)) continue; // ohne Erwartungswert: letzte Änderung gewinnt (z. B. Massenbearbeitung)
      const cur = r.data?.[fid];
      if (cellKey(cur) !== cellKey(expect[fid]) && cellKey(cur) !== cellKey(v)) conflicts.push({ fieldId: fid, field: t.fields.find((f: any) => f.id === fid)?.name ?? fid, mine: v, theirs: cur ?? null, base: expect[fid] ?? null });
    }
    if (conflicts.length) {
      const [h] = await sql`SELECT actor_id FROM db_history WHERE row_id = ${rid} AND action = 'update' ORDER BY id DESC LIMIT 1`;
      return { conflict: true as const, conflicts, by: await nameOf(h?.actor_id), rev: r.rev as number };
    }
    const res = await data.updateRow(uid, rid, next);
    const [n] = await sql`SELECT rev FROM db_rows WHERE id = ${rid}`;
    return { conflict: false as const, ok: true, data: res.data, rev: n.rev as number };
  });
}

export async function routes(app: FastifyInstance) {
  hookEvents();
  initCollabSockets();

  app.put("/api/docs/:did/collab", async (req, reply) => {
    const uid = await requireUser(req);
    if (!allow(uid)) return reply.code(429).send({ error: "Zu viele Speichervorgänge – einen Moment bitte." });
    const b = z.object({ baseRev: z.number().int().min(0), base: z.string().max(MAX), content: z.string().max(MAX), title: z.string().min(1).max(200).optional() }).parse(req.body);
    const r = await saveDoc(uid, (req.params as any).did, b);
    return r.conflict ? reply.code(409).send({ error: "Diese Stelle wurde gleichzeitig geändert", code: "conflict", ...r }) : r;
  });

  app.patch("/api/rows/:rid/cells", async (req, reply) => {
    const uid = await requireUser(req);
    if (!allow(uid)) return reply.code(429).send({ error: "Zu viele Änderungen – einen Moment bitte." });
    const b = z.object({ changes: z.record(z.string().max(64), z.any()), expect: z.record(z.string().max(64), z.any()).default({}) }).parse(req.body);
    if (JSON.stringify(b).length > 200_000) return reply.code(413).send({ error: "Änderung zu groß" });
    const r = await saveCells(uid, (req.params as any).rid, b.changes, b.expect);
    return r.conflict ? reply.code(409).send({ error: "Dieses Feld wurde gleichzeitig geändert", code: "conflict", ...r }) : r;
  });

  /** Wer arbeitet gerade hier? Nur für Leser (Presence ist nie öffentlich). */
  app.get("/api/collab/:kind/:id/peers", async (req) => {
    const uid = await requireUser(req);
    const p = z.object({ kind: z.enum(["doc", "table"]), id: z.string().min(1).max(64) }).parse(req.params);
    await authorize(uid, p.kind, p.id);
    return peersOf(p.kind, p.id);
  });
}
