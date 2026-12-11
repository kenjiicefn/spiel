/**
 * Claude-Brücke: Ein Nutzer verbindet sein eigenes Claude-Abo (Claude Code, angemeldet mit seinem Account)
 * mit Nexus. Erwähnt dieser Nutzer @Claude, geht der Auftrag an seine Brücke statt an die Anthropic-API.
 * Die Brücke ruft Nexus-Werkzeuge über /mcp?job=… auf und schickt die Antwort zurück; gepostet wird als Claude.
 *
 * Wichtig: Eine Brücke bearbeitet nur Aufträge ihres eigenen Nutzers (ein Abo = eine Person).
 */
import type { Socket } from "socket.io";
import { id } from "./ids.js";

export type BridgeResult = { text: string; isError?: boolean; turns?: number; model?: string; usage?: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number } };
type Job = { id: string; userId: string; channelId: string; guildId: string | null; toolCalls: number; resolve: (r: BridgeResult) => void; reject: (e: Error) => void; timer: NodeJS.Timeout };

const bridges = new Map<string, Map<string, { socket: Socket; info: { model?: string; version?: string } }>>();
const jobs = new Map<string, Job>();
const JOB_TIMEOUT_MS = 10 * 60_000;

export function attachBridge(socket: Socket, userId: string) {
  const info = { model: String(socket.handshake.auth?.model ?? "") || undefined, version: String(socket.handshake.auth?.version ?? "") || undefined };
  if (!bridges.has(userId)) bridges.set(userId, new Map());
  bridges.get(userId)!.set(socket.id, { socket, info });
  socket.on("bridge:result", (r: { jobId: string } & BridgeResult) => {
    const job = jobs.get(r?.jobId);
    if (!job || job.userId !== userId) return;
    finish(job.id);
    job.resolve({ text: String(r.text ?? ""), isError: !!r.isError, turns: Number(r.turns) || 0, model: r.model, usage: r.usage });
  });
  socket.on("disconnect", () => {
    bridges.get(userId)?.delete(socket.id);
    if (!bridges.get(userId)?.size) bridges.delete(userId);
  });
  socket.emit("bridge:ready", { userId });
}

export const hasBridge = (userId: string) => (bridges.get(userId)?.size ?? 0) > 0;
export const bridgeInfo = (userId: string) => {
  const b = bridges.get(userId);
  if (!b?.size) return null;
  return { count: b.size, ...[...b.values()][0].info };
};

function finish(jobId: string) {
  const j = jobs.get(jobId);
  if (j) clearTimeout(j.timer);
  jobs.delete(jobId);
}

/** Schickt einen Auftrag an die Brücke des Nutzers und wartet auf das Ergebnis. */
export function runViaBridge(userId: string, payload: { channelId: string; guildId: string | null; system: string; prompt: string }): { jobId: string; done: Promise<BridgeResult & { toolCalls: number }> } {
  const b = bridges.get(userId);
  if (!b?.size) throw new Error("Keine Claude-Brücke verbunden");
  const { socket } = [...b.values()][0];
  const jobId = id();
  const done = new Promise<BridgeResult & { toolCalls: number }>((resolve, reject) => {
    const job: Job = {
      id: jobId, userId, channelId: payload.channelId, guildId: payload.guildId, toolCalls: 0,
      resolve: (r) => resolve({ ...r, toolCalls: job.toolCalls }),
      reject,
      timer: setTimeout(() => { finish(jobId); reject(new Error("Die Claude-Brücke hat nach 10 Minuten nicht geantwortet")); }, JOB_TIMEOUT_MS),
    };
    jobs.set(jobId, job);
    socket.emit("bridge:job", { jobId, ...payload });
    socket.once("disconnect", () => { if (jobs.has(jobId)) { finish(jobId); reject(new Error("Die Claude-Brücke wurde während des Auftrags getrennt")); } });
  });
  return { jobId, done };
}

/** Für /mcp?job=…: gehört der Auftrag diesem Nutzer und läuft er noch? Dann arbeitet die Brücke „als Claude“. */
export function activeJob(jobId: string | undefined, userId: string) {
  if (!jobId) return null;
  const j = jobs.get(jobId);
  return j && j.userId === userId ? j : null;
}
