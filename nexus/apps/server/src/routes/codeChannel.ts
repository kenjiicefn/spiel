/** Code-Kanal: Repository-Einstellungen, Aktualisieren, Änderungen/Diff/Commits, Pushen, Übergabe-Datei, Freigabe-Karten und MCP-Freigabe-Werkzeug. */
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { requireUser } from "../lib/auth.js";
import { requireChannelPerm, bad, forbid, notFound, HttpError } from "../lib/access.js";
import { P } from "../lib/perms.js";
import { sql } from "../lib/db.js";
import { encrypt } from "../lib/crypto.js";
import { aboAccount, aboMcpAuth, runOwner } from "../lib/claudeAbo.js";
import {
  normalizeRepo, normalizeGithubToken, validateBranches, isValidBranch, defaultWorkBranch, checkCodeAccess, redact, HANDOVER_FILE, MODES, assertInside,
} from "../lib/codeChannelLogic.js";
import { git, gitVersion, repoDir, isCloned, repoStatus, fileDiff, commitAll, pushWork, remoteUrl, GitError } from "../lib/codeChannelGit.js";
import {
  getRow, tokenOf, channelCtx, syncRepo, withLock, claudeBusy, auditCode, readHandover, createHandover, removeClone, decideCard, pendingApproval, decidePermission,
  expireStaleApprovals, postCard, codeExtension, type CodeRow, type RunRef,
} from "../lib/codeChannel.js";
import { CLAUDE_ID } from "../lib/claudeUser.js";

const gitErr = (e: unknown) => (e instanceof HttpError ? e : bad(redact((e as Error).message)));

export default async function codeChannelRoutes(app: FastifyInstance) {
  await expireStaleApprovals();

  /** Rechte: Kanal sichtbar + (für Änderungen) Server-Besitzer + NEXUS_LOCAL. */
  async function guard(req: any, cid: string, needOwner: boolean) {
    const uid = await requireUser(req);
    await requireChannelPerm(uid, cid, P.VIEW_CHANNEL);
    const ctx = await channelCtx(cid);
    if (!ctx?.guild_id) throw notFound("Kanal nicht gefunden");
    const acc = checkCodeAccess({ userId: uid, ownerId: ctx.owner_id });
    if (needOwner && !acc.ok) throw forbid(acc.reason);
    return { uid, ctx, acc };
  }
  async function needRow(cid: string): Promise<CodeRow> {
    const row = await getRow(cid);
    if (!row) throw notFound("In diesem Kanal ist noch kein Repository eingerichtet");
    return row;
  }
  const idle = (cid: string) => { if (claudeBusy(cid)) throw new HttpError(409, "Claude arbeitet gerade im Repository – warte, bis die Antwort fertig ist (oder brich sie ab)."); };

  /** Status (für alle mit Kanalzugriff; Besitzer sieht zusätzlich Details zur Nutzbarkeit). Das Token wird nie ausgeliefert. */
  app.get("/api/channels/:cid/code", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx, acc } = await guard(req, cid, false);
    const row = await getRow(cid);
    const base = { channelType: ctx.type, canUse: acc.ok, accessReason: acc.ok ? null : acc.reason, local: process.env.NEXUS_LOCAL === "1", isOwner: uid === ctx.owner_id };
    if (!row) return { ...base, configured: false, git: acc.ok ? await gitVersion() : undefined };
    return {
      ...base, configured: true, repo: row.repo, base: row.base_branch, work: row.work_branch, mode: row.mode,
      hasToken: !!row.token_enc, tokenHint: acc.ok ? row.token_hint : undefined,
      cloned: isCloned(cid), clonedAt: row.cloned_at, lastSyncAt: row.last_sync_at, lastSyncError: row.last_sync_error, lastPushAt: row.last_push_at, lastPushSha: row.last_push_sha,
      running: claudeBusy(cid), git: acc.ok ? await gitVersion() : undefined, abo: acc.ok ? !!(await aboAccount(uid)) : undefined,
    };
  });

  /** Repository einrichten/ändern. token: weglassen = behalten, "" = entfernen, sonst setzen. */
  app.put("/api/channels/:cid/code", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    if (ctx.type !== "claude") throw bad("Das Repository kannst du nur in einem Claude-Kanal einrichten.");
    const b = z.object({
      repo: z.string().max(200), base: z.string().max(100).default("main"), work: z.string().max(100).optional(),
      token: z.string().max(400).optional(), mode: z.enum(MODES).default("fragen"), discard: z.boolean().optional(),
    }).parse(req.body);
    let repo: string, work: string;
    try {
      repo = normalizeRepo(b.repo);
      work = (b.work?.trim() || defaultWorkBranch(ctx.name));
      validateBranches(b.base.trim(), work);
    } catch (e) { throw bad((e as Error).message); }
    const base = b.base.trim();
    const old = await getRow(cid);
    let tokenEnc = old?.token_enc ?? null, hint = old?.token_hint ?? "";
    if (b.token !== undefined) {
      if (b.token === "") { tokenEnc = null; hint = ""; }
      else { let t: string; try { t = normalizeGithubToken(b.token); } catch (e) { throw bad((e as Error).message); } tokenEnc = encrypt(t); hint = t.slice(-4); }
    }
    if (old && isCloned(cid) && (old.repo !== repo || old.base_branch !== base)) {
      // anderes Repository/anderer Basis-Branch → neuer Klon; vorher sicherstellen, dass nichts verloren geht
      idle(cid);
      if (!b.discard) {
        const st = await repoStatus(cid, old.base_branch, old.work_branch).catch(() => null);
        if (st && (st.dirty > 0 || st.unpushed > 0)) throw new HttpError(409, "Im bisherigen Klon gibt es Änderungen, die noch nicht gepusht sind. Pushe sie zuerst – oder bestätige das Verwerfen.");
      }
      await removeClone(cid);
    }
    await sql`INSERT INTO code_channels (channel_id, repo, base_branch, work_branch, token_enc, token_hint, mode, configured_by)
      VALUES (${cid}, ${repo}, ${base}, ${work}, ${tokenEnc}, ${hint}, ${b.mode}, ${uid})
      ON CONFLICT (channel_id) DO UPDATE SET repo = EXCLUDED.repo, base_branch = EXCLUDED.base_branch, work_branch = EXCLUDED.work_branch, token_enc = EXCLUDED.token_enc,
        token_hint = EXCLUDED.token_hint, mode = EXCLUDED.mode, configured_by = EXCLUDED.configured_by, updated_at = now(),
        cloned_at = CASE WHEN code_channels.repo = EXCLUDED.repo AND code_channels.base_branch = EXCLUDED.base_branch THEN code_channels.cloned_at ELSE NULL END`;
    await auditCode(ctx.guild_id, uid, old ? "code.config" : "code.enable", cid, {
      repo, base, work, mode: b.mode, tokenChanged: b.token !== undefined, hasToken: !!tokenEnc, modeBefore: old?.mode ?? null,
    });
    return { ok: true };
  });

  app.delete("/api/channels/:cid/code", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    const row = await needRow(cid);
    idle(cid);
    await sql`DELETE FROM code_channels WHERE channel_id = ${cid}`;
    await removeClone(cid);
    await auditCode(ctx.guild_id, uid, "code.disable", cid, { repo: row.repo });
    return { ok: true };
  });

  /** Verbindung prüfen: Repository und Branch per `git ls-remote` (mit Token), ohne etwas zu verändern. */
  app.post("/api/channels/:cid/code/test", async (req) => {
    const { cid } = req.params as any;
    await guard(req, cid, true);
    const row = await needRow(cid);
    if (!(await gitVersion())) throw bad("Git ist auf diesem Rechner nicht installiert (auf Windows: „Git für Windows“).");
    const token = tokenOf(row);
    const r = await git(["ls-remote", "--heads", remoteUrl(row.repo), `refs/heads/${row.base_branch}`, `refs/heads/${row.work_branch}`], { token, timeoutMs: 60_000, allowFail: true });
    if (r.code !== 0) throw bad(`Das Repository ist nicht erreichbar: ${redact(r.stderr, [token]).trim().slice(0, 300) || "unbekannter Fehler"}`);
    return { ok: true, baseExists: r.stdout.includes(`refs/heads/${row.base_branch}\n`) || r.stdout.trim().endsWith(`refs/heads/${row.base_branch}`), workExists: new RegExp(`refs/heads/${row.work_branch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "m").test(r.stdout), hasToken: !!token };
  });

  /** „Repo aktualisieren“: klonen bzw. abrufen und auf den Arbeits-Branch wechseln. */
  app.post("/api/channels/:cid/code/sync", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    const row = await needRow(cid);
    idle(cid);
    if (!(await gitVersion())) throw bad("Git ist auf diesem Rechner nicht installiert (auf Windows: „Git für Windows“).");
    try { return { ok: true, ...(await syncRepo(row, uid, ctx.guild_id)) }; } catch (e) { throw gitErr(e); }
  });

  /** Änderungen: Dateien mit +/−, Commit-Liste, Stand gegenüber dem Basis-Branch. */
  app.get("/api/channels/:cid/code/changes", async (req) => {
    const { cid } = req.params as any;
    await guard(req, cid, true);
    const row = await needRow(cid);
    if (!isCloned(cid)) return { cloned: false };
    try { return { cloned: true, ...(await repoStatus(cid, row.base_branch, row.work_branch)) }; } catch (e) { throw gitErr(e); }
  });

  app.get("/api/channels/:cid/code/diff", async (req) => {
    const { cid } = req.params as any;
    await guard(req, cid, true);
    const { file } = z.object({ file: z.string().min(1).max(500) }).parse(req.query);
    const row = await needRow(cid);
    if (!isCloned(cid)) throw bad("Das Repository ist noch nicht geklont");
    try { return await fileDiff(cid, row.base_branch, file); } catch (e) { throw bad(redact((e as Error).message)); }
  });

  app.post("/api/channels/:cid/code/commit", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    const { message } = z.object({ message: z.string().trim().min(1).max(200).default("Änderungen über Nexus") }).parse(req.body ?? {});
    const row = await needRow(cid);
    idle(cid);
    if (!isCloned(cid)) throw bad("Das Repository ist noch nicht geklont");
    try {
      const r = await withLock(cid, () => commitAll(cid, message));
      await auditCode(ctx.guild_id, uid, "code.commit", cid, { repo: row.repo, sha: r.sha, message });
      return { ok: true, sha: r.sha, nothing: !r.sha };
    } catch (e) { throw gitErr(e); }
  });

  /** Pushen – ausschließlich HEAD → Arbeits-Branch, nie main/master, nie Force. `head` = der Stand, den die Person gesehen hat. */
  app.post("/api/channels/:cid/code/push", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    const b = z.object({ confirm: z.literal(true), head: z.string().regex(/^[0-9a-f]{40}$/).optional(), ackConflicts: z.boolean().optional() }).parse(req.body);
    const row = await needRow(cid);
    idle(cid);
    // Team-Arbeit: überschneiden sich Dateien mit anderen Personen, muss die Warnung ausdrücklich bestätigt werden (nur Dateinamen, keine Inhalte)
    const pre = await codeExtension()?.prePush?.({ userId: uid, channelId: cid, guildId: ctx.guild_id }).catch(() => null);
    if (pre && (pre.files.length || pre.sameTask.length) && !b.ackConflicts) {
      throw new HttpError(409, `Konflikt-Warnung: ${pre.files.length} Datei(en) werden auch von anderen im Team geändert. Prüfe die Liste im Team-Stand und bestätige das Pushen ausdrücklich.`);
    }
    if (!isCloned(cid)) throw bad("Das Repository ist noch nicht geklont");
    const token = tokenOf(row);
    try {
      const r = await withLock(cid, () => pushWork({ channelId: cid, repo: row.repo, base: row.base_branch, work: row.work_branch, token, expectHead: b.head }));
      await sql`UPDATE code_channels SET last_push_at = now(), last_push_sha = ${r.sha}, updated_at = now() WHERE channel_id = ${cid}`;
      await auditCode(ctx.guild_id, uid, "code.push", cid, { repo: row.repo, branch: row.work_branch, sha: r.sha }, [token]);
      await postCard(cid, { type: "pushed", branch: row.work_branch, sha: r.sha, repo: row.repo, url: process.env.NEXUS_CODE_REMOTE_BASE ? null : `https://github.com/${row.repo}/tree/${row.work_branch}` });
      return { ok: true, sha: r.sha, branch: row.work_branch };
    } catch (e) {
      await auditCode(ctx.guild_id, uid, "code.push_failed", cid, { repo: row.repo, branch: row.work_branch, error: redact((e as Error).message, [token]) }, [token]);
      throw gitErr(e);
    }
  });

  /** Übergabe-Datei NEXUS-UEBERGABE.md: lesen bzw. Vorlage anlegen. */
  app.get("/api/channels/:cid/code/handover", async (req) => {
    const { cid } = req.params as any;
    await guard(req, cid, true);
    await needRow(cid);
    const text = await readHandover(cid);
    return { file: HANDOVER_FILE, exists: text !== null, text: text !== null ? redact(text).slice(0, 20_000) : null, cloned: isCloned(cid) };
  });
  app.post("/api/channels/:cid/code/handover", async (req) => {
    const { cid } = req.params as any;
    const { uid, ctx } = await guard(req, cid, true);
    const row = await needRow(cid);
    idle(cid);
    if (!isCloned(cid)) throw bad("Das Repository ist noch nicht geklont – klicke zuerst „Repo aktualisieren“.");
    let created: boolean;
    try { created = await withLock(cid, () => createHandover(cid, row.repo)); } catch (e) { throw gitErr(e); }
    if (created) await auditCode(ctx.guild_id, uid, "code.handover", cid, { file: HANDOVER_FILE });
    return { ok: true, created };
  });

  /** Freigabe-Karte: Erlauben/Ablehnen (nur die Person, deren Auftrag wartet = Server-Besitzer). */
  app.post("/api/code-approvals/:aid", async (req) => {
    const uid = await requireUser(req);
    const { aid } = req.params as any;
    const { allow } = z.object({ allow: z.boolean() }).parse(req.body);
    const p = pendingApproval(aid);
    if (!p) throw new HttpError(410, "Diese Anfrage ist nicht mehr offen (Claude hat aufgehört oder der Server wurde neu gestartet).");
    const ctx = await channelCtx(p.channelId);
    const acc = checkCodeAccess({ userId: uid, ownerId: ctx?.owner_id });
    if (!acc.ok) throw forbid(acc.reason);
    const r = decideCard(aid, uid, allow);
    if (r === "forbidden") throw forbid("Nur die Person, die Claude beauftragt hat, kann das entscheiden.");
    if (r === "gone") throw new HttpError(410, "Diese Anfrage ist nicht mehr offen.");
    return { ok: true };
  });

  // ---------------------------------------------------------------- MCP: Freigabe-Werkzeug für `--permission-prompt-tool`

  function buildServer(run: RunRef, aborted: AbortSignal) {
    const server = new Server({ name: "nexuscode", version: "0.1.0" }, { capabilities: { tools: {} } });
    const extTools = codeExtension()?.tools ?? [];
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [...extTools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema })), {
        name: "approve", description: "Fragt die Person im Nexus-Chat, ob eine Aktion von Claude Code erlaubt ist (wird von Claude Code selbst aufgerufen).",
        inputSchema: { type: "object", properties: { tool_name: { type: "string" }, input: { type: "object" }, tool_use_id: { type: "string" } }, required: ["tool_name", "input"] },
      }],
    }));
    server.setRequestHandler(CallToolRequestSchema, async (req) => {
      const a: any = req.params.arguments ?? {};
      const ext = extTools.find((t) => t.name === req.params.name);
      if (ext) {
        // Team-Werkzeuge: die Person kommt aus dem Auftrag (Bearer), nie aus den Argumenten
        try {
          const out = await ext.run({ userId: run.userId, actorId: CLAUDE_ID, guildId: run.guildId ?? undefined, channelId: run.channelId, viaAgent: true }, a);
          return { content: [{ type: "text", text: redact(JSON.stringify(out ?? { ok: true })).slice(0, 20_000) }] };
        } catch (e) { return { isError: true, content: [{ type: "text", text: redact((e as Error).message) }] }; }
      }
      if (req.params.name !== "approve") return { isError: true, content: [{ type: "text", text: "Unbekanntes Werkzeug" }] };
      let out: unknown;
      try { out = await decidePermission(run, String(a.tool_name ?? ""), a.input ?? {}, aborted); }
      catch (e) { out = { behavior: "deny", message: `Freigabe nicht möglich: ${redact((e as Error).message)}` }; }
      return { content: [{ type: "text", text: JSON.stringify(out) }] };
    });
    return server;
  }

  const mcpHandler = async (req: any, reply: any) => {
    const auth = req.headers.authorization as string | undefined;
    const raw = auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
    const a = aboMcpAuth(raw); // gültiger, laufender Auftrag + Geheimnis
    const rid = /^abo_([a-z0-9]+)_/.exec(raw ?? "")?.[1];
    const run = rid ? runOwner(rid) : null;
    if (!a || !rid || !run) { reply.code(401).header("WWW-Authenticate", "Bearer").send({ error: "Kein laufender Auftrag" }); return; }
    const ctx = await channelCtx(run.channelId);
    if (!checkCodeAccess({ userId: a.userId, ownerId: ctx?.owner_id }).ok || !(await getRow(run.channelId))) { reply.code(403).send({ error: "Kein Code-Kanal" }); return; }
    const ac = new AbortController();
    const server = buildServer({ runId: rid, userId: a.userId, channelId: run.channelId, guildId: run.guildId }, ac.signal);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.hijack();
    reply.raw.on("close", () => { if (!reply.raw.writableEnded) ac.abort(); transport.close(); server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req.raw, reply.raw, req.body);
  };
  app.post("/mcp-code", mcpHandler);
  app.get("/mcp-code", mcpHandler);
  app.delete("/mcp-code", mcpHandler);
}
