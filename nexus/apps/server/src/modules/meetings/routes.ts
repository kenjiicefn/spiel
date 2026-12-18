/** REST-Routen der Besprechungen. Jede Route prüft Anmeldung, Mitgliedschaft und (je nach Aktion) Einwilligung bzw. Rechte im Service. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../../lib/auth.js";
import { HttpError } from "../../lib/access.js";
import { MAX_BATCH, MAX_PASTE_CHARS, MAX_SEGMENT_TEXT, makeLimiter, formatTranscript } from "./logic.js";
import * as svc from "./service.js";

const id = z.string().min(1).max(64);
const taskPick = z.object({
  title: z.string().min(1).max(300), assignee_id: id.nullable().optional(), due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.number().int().min(0).max(4).optional(), notes: z.string().max(1000).optional(), index: z.number().int().min(0).max(100).optional(),
});

// Spracherkennung schickt oft kleine Pakete: großzügig, aber begrenzt. Zusammenfassen/Einfügen sind teurer.
const speechLimit = makeLimiter(240, 60_000);
const heavyLimit = makeLimiter(20, 60_000);
const throttle = (ok: boolean, msg = "Zu viele Anfragen – bitte warte einen Moment.") => { if (!ok) throw new HttpError(429, msg); };

export async function routes(app: FastifyInstance) {
  svc.startSweeper();
  const who = async (req: any) => requireUser(req);

  // ---- Call: Live-Protokoll
  app.get("/api/channels/:cid/meetings/live", async (req) => svc.liveFor(await who(req), (req.params as any).cid));
  app.post("/api/channels/:cid/meetings", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`start:${uid}`));
    const b = z.object({ title: z.string().max(160).optional(), event_id: id.nullable().optional() }).parse(req.body ?? {});
    return svc.startLive(uid, (req.params as any).cid, b);
  });

  // ---- Liste, Suche, manuell anlegen
  app.get("/api/guilds/:gid/meetings", async (req) => {
    const uid = await who(req);
    const q = z.object({ q: z.string().max(120).optional(), limit: z.coerce.number().int().min(1).max(100).optional(), before: z.string().max(40).optional(), status: z.string().max(10).optional() }).parse(req.query ?? {});
    return svc.listMeetings(uid, (req.params as any).gid, q);
  });
  app.post("/api/guilds/:gid/meetings", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`create:${uid}`));
    const b = z.object({ title: z.string().min(1).max(160), channel_id: id.nullable().optional(), event_id: id.nullable().optional(), started_at: z.string().max(40).nullable().optional() }).parse(req.body ?? {});
    return svc.createManual(uid, (req.params as any).gid, b);
  });

  // ---- Einzelne Besprechung
  app.get("/api/meetings/:mid", async (req) => svc.getDetail(await who(req), (req.params as any).mid));
  app.patch("/api/meetings/:mid", async (req) => {
    const b = z.object({ title: z.string().min(1).max(160).optional(), event_id: id.nullable().optional() }).parse(req.body ?? {});
    return svc.updateMeeting(await who(req), (req.params as any).mid, b);
  });
  app.delete("/api/meetings/:mid", async (req) => {
    const b = z.object({ remove_published: z.coerce.boolean().optional() }).parse(req.query ?? {});
    return svc.deleteMeeting(await who(req), (req.params as any).mid, !!b.remove_published);
  });
  app.post("/api/meetings/:mid/consent", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`consent:${uid}`));
    const b = z.object({ granted: z.boolean(), delete_mine: z.boolean().optional() }).parse(req.body ?? {});
    return svc.setConsent(uid, (req.params as any).mid, b.granted, !!b.delete_mine);
  });
  app.post("/api/meetings/:mid/end", async (req) => svc.endMeeting(await who(req), (req.params as any).mid));

  // ---- Transkript-Quellen
  app.post("/api/meetings/:mid/segments", async (req) => {
    const uid = await who(req);
    throttle(speechLimit(`speech:${uid}`));
    const b = z.object({ segments: z.array(z.object({ text: z.string().min(1).max(MAX_SEGMENT_TEXT * 2), at: z.number().finite().optional() })).min(1).max(MAX_BATCH) }).parse(req.body ?? {});
    return svc.addSpeech(uid, (req.params as any).mid, b.segments);
  });
  app.post("/api/meetings/:mid/notes", async (req) => {
    const uid = await who(req);
    throttle(speechLimit(`note:${uid}`));
    const b = z.object({ text: z.string().min(1).max(MAX_SEGMENT_TEXT * 2) }).parse(req.body ?? {});
    return svc.addNote(uid, (req.params as any).mid, b.text);
  });
  app.post("/api/meetings/:mid/transcript", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`paste:${uid}`));
    const b = z.object({ text: z.string().min(1).max(MAX_PASTE_CHARS + 1), speaker: z.string().max(40).optional() }).parse(req.body ?? {});
    return svc.addTranscript(uid, (req.params as any).mid, b.text, b.speaker);
  });
  app.delete("/api/meetings/:mid/segments/mine", async (req) => svc.deleteMySegments(await who(req), (req.params as any).mid));
  app.delete("/api/meetings/:mid/segments/:sid", async (req) => { const p = req.params as any; return svc.deleteSegment(await who(req), p.mid, p.sid); });
  /** Transkript als Text (Download) – nur für Berechtigte. */
  app.get("/api/meetings/:mid/transcript.txt", async (req, reply) => {
    const uid = await who(req);
    const d = await svc.getDetail(uid, (req.params as any).mid);
    if (d.restricted) throw new HttpError(403, "Kein Zugriff auf den Inhalt");
    const text = formatTranscript((d.segments as any[]).map((s) => ({ speaker_name: s.speaker, text: s.text, source: s.source, spoken_at: s.at, offset_ms: s.offset_ms })), d.started_at);
    reply.header("content-type", "text/plain; charset=utf-8").header("content-disposition", `attachment; filename="besprechung-${d.id}.txt"`);
    return text;
  });

  // ---- Claude, Aufgaben, Ablegen
  app.post("/api/meetings/:mid/summarize", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`sum:${uid}`));
    const b = z.object({ channel_id: id.nullable().optional() }).parse(req.body ?? {});
    return svc.summarize(uid, (req.params as any).mid, b.channel_id);
  });
  app.put("/api/meetings/:mid/summary", async (req) => {
    const b = z.object({ summary: z.string().max(8000), decisions: z.array(z.string().max(500)).max(50), open_questions: z.array(z.string().max(500)).max(50),
      tasks: z.array(z.object({ title: z.string().max(300), assignee_id: id.nullable().optional(), assignee_name: z.string().max(80).nullable().optional(), due_date: z.string().nullable().optional(), priority: z.number().int().min(0).max(4).optional(), notes: z.string().max(1000).optional(), task_id: id.nullable().optional() })).max(40) }).parse(req.body ?? {});
    return svc.saveSummary(await who(req), (req.params as any).mid, b, "manual");
  });
  app.post("/api/meetings/:mid/tasks", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`tasks:${uid}`));
    const b = z.object({ tasks: z.array(taskPick).min(1).max(40), project_id: id.nullable().optional() }).parse(req.body ?? {});
    return svc.createTasks(uid, (req.params as any).mid, b.tasks, b.project_id);
  });
  app.post("/api/meetings/:mid/publish", async (req) => {
    const uid = await who(req);
    throttle(heavyLimit(`pub:${uid}`));
    const b = z.object({ wiki_channel_id: id.nullable().optional(), chat_channel_id: id.nullable().optional(), include_transcript: z.boolean().optional() }).parse(req.body ?? {});
    return svc.publish(uid, (req.params as any).mid, b);
  });
}
