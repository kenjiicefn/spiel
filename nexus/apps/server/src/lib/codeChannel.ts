/**
 * Code-Kanal: Claude Code (über das eigene Abo) arbeitet im Nexus-Chat an einem GitHub-Repository.
 *
 * Aufbau:
 *  - Konfiguration pro Kanal in `code_channels` (Token verschlüsselt, nie zurückgegeben).
 *  - Klon unter DATA_DIR/code-channels/<hash>/repo (flach). Claude läuft dort als `claude -p` (über lib/claudeAbo.ts, Einhängepunkt
 *    setCodeProvider) – nur Besitzer + NEXUS_LOCAL=1. Claude bekommt KEIN GitHub-Token; gepusht wird ausschließlich vom Server
 *    (Knopf „Pushen“) auf den Arbeits-Branch, nie auf main/master, nie mit Force.
 *  - Rückfragen („fragen“/„Änderungen frei“): `--permission-prompt-tool` → MCP-Werkzeug `approve` (routes/codeChannel.ts) →
 *    Freigabe-Karte im Chat; der Auftrag wartet auf Erlauben/Ablehnen.
 *  - Alles Relevante (Befehle, Änderungen, Freigaben, Push) landet – ohne Token – im Audit-Log.
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { sql } from "./db.js";
import { encrypt, decrypt } from "./crypto.js";
import { audit } from "./access.js";
import { id } from "./ids.js";
import { getMessage } from "./messages.js";
import { emitToChannel } from "./realtime.js";
import { CLAUDE_ID } from "./claudeUser.js";
import { notesPrompt } from "./claudeNotes.js";
import { setCodeProvider, RunBlocked, workDir, runningFor, touchRun, type CodeSpec } from "./claudeAbo.js";
import {
  type CodeMode, MODES, HANDOVER_FILE, checkCodeAccess, permissionArgs, codeSystemPrompt, reviewToolRequest, describeToolUse, redact, assertInside, handoverTemplate,
} from "./codeChannelLogic.js";
import { git, gitVersion, repoDir, isCloned, syncClone, repoStatus, claudeGitEnv, GitError } from "./codeChannelGit.js";
import type { ToolDef } from "./tools.js";

// ------------------------------------------------------------------ Erweiterungen (Team-Arbeit: modules/team)

/**
 * Einhängepunkt für Zusatzfunktionen im Code-Kanal. Das Team-Modul registriert hier seine Werkzeuge (erscheinen für Claude als
 * `mcp__nexuscode__<name>`, laufen mit den Rechten der Person des Auftrags), einen Prompt-Zusatz und Hooks für Laufbeginn/-ende.
 * Die Zugriffsprüfung (checkCodeAccess) bleibt unverändert davor: Erweiterungen laufen nur, wenn die Person den Code-Kanal nutzen darf.
 */
export type CodeRunInfo = { userId: string; channelId: string; guildId: string | null };
export type CodeExtension = {
  tools: ToolDef[];
  prompt?: (r: CodeRunInfo) => Promise<string>;
  onRunStart?: (r: CodeRunInfo) => Promise<void>;
  onRunEnd?: (r: CodeRunInfo) => Promise<void>;
  /** Konflikte vor dem Pushen (nur Dateinamen/Personen) – leer = keine. */
  prePush?: (r: CodeRunInfo) => Promise<{ files: { file: string; names: string[] }[]; sameTask: { key: string; names: string[] }[] }>;
};
let extension: CodeExtension | null = null;
export const registerCodeExtension = (e: CodeExtension | null) => { extension = e; };
export const codeExtension = () => extension;

// ------------------------------------------------------------------ Konfiguration

export type CodeRow = {
  channel_id: string; repo: string; base_branch: string; work_branch: string; token_enc: string | null; token_hint: string; mode: CodeMode;
  configured_by: string | null; cloned_at: Date | null; last_sync_at: Date | null; last_sync_error: string | null; last_push_at: Date | null; last_push_sha: string | null;
};
export const getRow = async (channelId: string): Promise<CodeRow | null> => ((await sql`SELECT * FROM code_channels WHERE channel_id = ${channelId}`)[0] as any) ?? null;
export function tokenOf(row: CodeRow | null): string | null {
  if (!row?.token_enc) return null;
  try { return decrypt(row.token_enc); } catch { return null; }
}
export const isMode = (m: unknown): m is CodeMode => (MODES as readonly string[]).includes(m as string);

export async function channelCtx(channelId: string) {
  const [c] = await sql`SELECT c.id, c.type, c.name, c.guild_id, g.owner_id, g.name AS guild_name FROM channels c LEFT JOIN guilds g ON g.id = c.guild_id WHERE c.id = ${channelId}`;
  return c as { id: string; type: string; name: string; guild_id: string | null; owner_id: string | null; guild_name: string | null } | undefined;
}

/** Audit-Eintrag ohne Geheimnisse (alle Texte laufen durch redact). */
export async function auditCode(guildId: string | null | undefined, actor: string | null, action: string, channelId: string, data: Record<string, unknown>, secrets: (string | null)[] = []) {
  if (!guildId) return;
  const clean = JSON.parse(redact(JSON.stringify(data), secrets));
  await audit(guildId, actor, action, channelId, clean).catch(() => {});
}

// ------------------------------------------------------------------ Sperren (eine Git-Operation pro Kanal)

const locks = new Map<string, Promise<unknown>>();
export function withLock<T>(channelId: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(channelId) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  locks.set(channelId, next.catch(() => {}));
  return next;
}
export const claudeBusy = (channelId: string) => runningFor(channelId).length > 0;

// ------------------------------------------------------------------ Aktualisieren

export async function syncRepo(row: CodeRow, actor: string | null, guildId: string | null) {
  return withLock(row.channel_id, async () => {
    const token = tokenOf(row);
    try {
      const info = await syncClone({ channelId: row.channel_id, repo: row.repo, base: row.base_branch, work: row.work_branch, token });
      await sql`UPDATE code_channels SET last_sync_at = now(), last_sync_error = NULL, cloned_at = COALESCE(cloned_at, now()), updated_at = now() WHERE channel_id = ${row.channel_id}`;
      await auditCode(guildId, actor, info.cloned ? "code.clone" : "code.update", row.channel_id, { repo: row.repo, base: row.base_branch, work: row.work_branch, merged: info.merged }, [token]);
      return info;
    } catch (e) {
      const msg = redact((e as Error).message, [token]);
      await sql`UPDATE code_channels SET last_sync_at = now(), last_sync_error = ${msg}, updated_at = now() WHERE channel_id = ${row.channel_id}`;
      await auditCode(guildId, actor, "code.sync_failed", row.channel_id, { repo: row.repo, error: msg }, [token]);
      throw new GitError(msg, (e as any).code ?? 1);
    }
  });
}

// ------------------------------------------------------------------ Übergabe-Datei

export async function readHandover(channelId: string): Promise<string | null> {
  const dir = repoDir(channelId);
  if (!isCloned(channelId)) return null;
  try {
    const p = assertInside(dir, HANDOVER_FILE);
    const st = await fsp.lstat(p);
    if (!st.isFile() || st.size > 200_000) return null;
    return await fsp.readFile(p, "utf8");
  } catch { return null; }
}
export async function createHandover(channelId: string, repo: string): Promise<boolean> {
  const dir = repoDir(channelId);
  const p = assertInside(dir, HANDOVER_FILE);
  if (fs.existsSync(p)) return false;
  await fsp.writeFile(p, handoverTemplate(repo), { flag: "wx" });
  return true;
}

// ------------------------------------------------------------------ Freigabe-Karten (Rückfragen von Claude Code)

type Pending = { id: string; runId: string; userId: string; channelId: string; guildId: string | null; messageId: string; tool: string; summary: string; settle: (v: { allow: boolean; by?: string; reason?: string }) => void };
const pending = new Map<string, Pending>();
const APPROVAL_TIMEOUT_MS = 10 * 60_000;

/** Karte im Chat (Claude-Nachricht ohne Text; die Darstellung übernimmt chat/CodeCards.tsx). */
export async function postCard(channelId: string, code: Record<string, unknown>) {
  const mid = id();
  await sql`INSERT INTO messages (id, channel_id, author_id, content, kind, attachments, data)
    VALUES (${mid}, ${channelId}, ${CLAUDE_ID}, '', 'default', ${sql.json([] as any)}, ${sql.json({ aboHint: "code", code } as any)})`;
  const m = await getMessage(mid);
  emitToChannel(channelId, "message:create", m);
  return m!;
}

async function setCard(messageId: string, channelId: string, patch: Record<string, unknown>) {
  await sql`UPDATE messages SET data = jsonb_set(data, '{code}', COALESCE(data->'code', '{}'::jsonb) || ${sql.json(patch as any)}) WHERE id = ${messageId}`;
  const m = await getMessage(messageId);
  if (m) emitToChannel(channelId, "message:update", m);
}

/** Beim Start: Karten, auf die niemand mehr wartet (Server-Neustart), als abgelaufen markieren. */
export async function expireStaleApprovals() {
  const rows = await sql`SELECT id, channel_id FROM messages WHERE author_id = ${CLAUDE_ID} AND data->'code'->>'type' = 'approval' AND data->'code'->>'state' = 'pending'`.catch(() => []);
  for (const r of rows) await setCard(r.id, r.channel_id, { state: "expired" }).catch(() => {});
}

export type RunRef = { runId: string; userId: string; channelId: string; guildId: string | null };

/** Wird vom MCP-Werkzeug `approve` aufgerufen. Gibt die Antwort für `--permission-prompt-tool` zurück. */
export async function decidePermission(run: RunRef, tool: string, input: any, aborted: AbortSignal): Promise<{ behavior: "allow"; updatedInput: any } | { behavior: "deny"; message: string }> {
  const row = await getRow(run.channelId);
  const token = tokenOf(row);
  if (!row) return { behavior: "deny", message: "Dieser Kanal ist kein Code-Kanal." };
  const dir = repoDir(run.channelId);
  const extra = [workDir(run.userId, run.channelId)];
  const review = reviewToolRequest(tool, input, dir, extra);
  const summary = describeToolUse(tool, input, dir, token ? [token] : []);
  if (review.deny) {
    await auditCode(run.guildId, run.userId, "code.tool.blocked", run.channelId, { tool, summary, reason: review.deny }, [token]);
    return { behavior: "deny", message: review.deny };
  }
  if (["Read", "Glob", "Grep", "LS"].includes(tool)) return { behavior: "allow", updatedInput: input }; // schon geprüft: nur Lesen im Repository
  // Freigabe-Karte im Chat
  const aid = id();
  const msg = await postCard(run.channelId, { type: "approval", approvalId: aid, tool, summary, state: "pending", runId: run.runId, requester: run.userId });
  touchRun(run.runId, "wartet auf deine Freigabe");
  const decision = await new Promise<{ allow: boolean; by?: string; reason?: string }>((resolve) => {
    let done = false;
    const settle = (v: { allow: boolean; by?: string; reason?: string }) => { if (done) return; done = true; clearTimeout(timer); pending.delete(aid); resolve(v); };
    const timer = setTimeout(() => settle({ allow: false, reason: "Keine Antwort innerhalb von 10 Minuten." }), APPROVAL_TIMEOUT_MS);
    timer.unref?.();
    pending.set(aid, { id: aid, runId: run.runId, userId: run.userId, channelId: run.channelId, guildId: run.guildId, messageId: msg.id, tool, summary, settle });
    if (aborted.aborted) settle({ allow: false, reason: "Auftrag beendet." });
    else aborted.addEventListener("abort", () => settle({ allow: false, reason: "Auftrag beendet." }), { once: true });
  });
  touchRun(run.runId, "denkt nach");
  const state = decision.allow ? "allowed" : decision.reason ? "expired" : "denied";
  await setCard(msg.id, run.channelId, { state, decidedBy: decision.by ?? null, reason: decision.reason ?? null }).catch(() => {});
  await auditCode(run.guildId, decision.by ?? run.userId, decision.allow ? "code.tool.allowed" : "code.tool.denied", run.channelId, { tool, summary, reason: decision.reason }, [token]);
  if (decision.allow) return { behavior: "allow", updatedInput: input };
  return { behavior: "deny", message: decision.reason ? `Nicht ausgeführt: ${decision.reason}` : "Die Person hat diese Aktion abgelehnt. Mach ohne sie weiter oder schlage eine Alternative vor." };
}

/** Entscheidung der Person (Erlauben/Ablehnen). */
export function decideCard(approvalId: string, userId: string, allow: boolean): "ok" | "gone" | "forbidden" {
  const p = pending.get(approvalId);
  if (!p) return "gone";
  if (p.userId !== userId) return "forbidden";
  p.settle({ allow, by: userId });
  return "ok";
}
export const pendingApproval = (approvalId: string) => pending.get(approvalId) ?? null;

// ------------------------------------------------------------------ Einhängepunkt in lib/claudeAbo.ts

async function provide(r: { id: string; userId: string; channelId: string; guildId: string | null }): Promise<CodeSpec | null> {
  const row = await getRow(r.channelId);
  if (!row) return null; // kein Code-Kanal → normales Claude ohne Shell
  const ctx = await channelCtx(r.channelId);
  const acc = checkCodeAccess({ userId: r.userId, ownerId: ctx?.owner_id });
  if (!acc.ok) throw new RunBlocked(`🔒 ${acc.reason}`);
  if (!(await gitVersion())) throw new RunBlocked("Git ist auf diesem Rechner nicht installiert (auf Windows: „Git für Windows“ installieren – Claude Code braucht es auch für Bash).");
  const token = tokenOf(row);
  if (!isCloned(r.channelId)) {
    try { await syncRepo(row, r.userId, r.guildId); }
    catch (e) { throw new RunBlocked(`Das Repository konnte nicht geladen werden: ${redact((e as Error).message, [token])}`); }
  }
  const dir = repoDir(r.channelId);
  const mode = isMode(row.mode) ? row.mode : "fragen";
  const perm = permissionArgs(mode, (extension?.tools ?? []).map((t) => `mcp__nexuscode__${t.name}`));
  const before = await repoStatus(r.channelId, row.base_branch, row.work_branch).catch(() => null);
  const cur = before?.branch;
  if (cur && cur !== row.work_branch) throw new RunBlocked(`Das Repository steht auf „${cur}“ statt auf dem Arbeits-Branch „${row.work_branch}“. Klicke unter Kanal bearbeiten → Repository auf „Repo aktualisieren“.`);
  const handover = await readHandover(r.channelId);
  const notes = ctx?.guild_id ? await notesPrompt(ctx.guild_id, r.channelId, ctx.name).catch(() => "") : "";
  const [u] = await sql`SELECT display_name FROM users WHERE id = ${r.userId}`;
  const ext = extension;
  const extra = ext?.prompt ? await ext.prompt({ userId: r.userId, channelId: r.channelId, guildId: r.guildId }).catch(() => "") : "";
  const system = codeSystemPrompt({ guildName: ctx?.guild_name ?? "Nexus", channelName: ctx?.name ?? "code", channelId: r.channelId, userName: u?.display_name ?? "?", repo: row.repo, baseBranch: row.base_branch, workBranch: row.work_branch, mode, notes: [notes, extra].filter(Boolean).join("\n\n"), handover });
  const info: CodeRunInfo = { userId: r.userId, channelId: r.channelId, guildId: r.guildId };
  if (ext?.onRunStart) void ext.onRunStart(info).catch(() => {});
  await auditCode(r.guildId, r.userId, "code.run", r.channelId, { runId: r.id, repo: row.repo, work: row.work_branch, mode }, [token]);
  const seen = new Set<string>();
  const secrets = token ? [token] : [];
  return {
    cwd: dir,
    extraDirs: [workDir(r.userId, r.channelId)],
    args: perm.args,
    promptTool: perm.promptTool || !!extension?.tools.length, // MCP-Server `nexuscode` auch ohne Rückfragen (Modus „Alles frei“), wenn es Zusatzwerkzeuge gibt
    env: await claudeGitEnv(), // gesperrte Git-Umgebung, KEIN Token
    system,
    redact: (t) => redact(t, secrets),
    onAssistant: (message) => {
      for (const b of message?.content ?? []) {
        if (b?.type !== "tool_use" || !b.id || seen.has(b.id) || seen.size > 800) continue;
        seen.add(b.id);
        if (!["Bash", "Edit", "Write", "MultiEdit", "NotebookEdit"].includes(b.name)) continue;
        void auditCode(r.guildId, r.userId, "code.tool.use", r.channelId, { runId: r.id, tool: b.name, summary: describeToolUse(b.name, b.input, dir, secrets) }, secrets);
      }
    },
    finish: async () => {
      if (ext?.onRunEnd) await ext.onRunEnd(info).catch(() => {});
      const now = await repoStatus(r.channelId, row.base_branch, row.work_branch).catch(() => null);
      if (!now) return;
      if (before && now.head === before.head && now.dirty === before.dirty) return; // nichts geändert
      const newCommits = before ? Math.max(0, now.ahead - before.ahead) : now.ahead;
      const t = now.totals;
      await postCard(r.channelId, { type: "summary", branch: now.branch, files: t.files, added: t.added, deleted: t.deleted, newCommits, dirty: now.dirty, unpushed: now.unpushed, head: now.head });
      await auditCode(r.guildId, r.userId, "code.changes", r.channelId, { runId: r.id, files: t.files, added: t.added, deleted: t.deleted, newCommits, dirty: now.dirty }, secrets);
    },
  };
}

setCodeProvider(provide);

// ------------------------------------------------------------------ Aufräumen

export async function removeClone(channelId: string) {
  await fsp.rm(path.dirname(repoDir(channelId)), { recursive: true, force: true }).catch(() => {});
}
export { git };
