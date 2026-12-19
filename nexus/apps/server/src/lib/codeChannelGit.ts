/**
 * Code-Kanal – git-Aufrufe des Servers (Klonen, Aktualisieren, Status, Push).
 * - Immer `execFile` ohne Shell; das GitHub-Token wird nur über die Umgebung des git-Prozesses und ein GIT_ASKPASS-Skript übergeben
 *   (nie in Argumenten, nie in der Remote-URL, nie auf der Platte).
 * - Ausgaben und Fehler laufen durch redact().
 */
import { execFile } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { config } from "./config.js";
import { baseEnv } from "./claudeAbo.js";
import { ASKPASS_SCRIPT, PRE_PUSH_HOOK, redact, buildPushArgs, assertPushable, validateBranches, cleanRelPath, assertInside } from "./codeChannelLogic.js";

export const codeRoot = () => path.join(config.dataDir, "code-channels");
const chanHash = (channelId: string) => crypto.createHash("sha256").update(channelId).digest("hex").slice(0, 20);
export const channelDir = (channelId: string) => path.join(codeRoot(), chanHash(channelId));
export const repoDir = (channelId: string) => path.join(channelDir(channelId), "repo");
const binDir = () => path.join(codeRoot(), ".bin");

/** Test-/Betriebs-Override: Basis für Remote-URLs (z. B. file:///pfad/zu/remotes). Standard: GitHub. */
export function remoteUrl(repo: string): string {
  const base = (process.env.NEXUS_CODE_REMOTE_BASE || "https://github.com").replace(/\/+$/, "");
  return `${base}/${repo}.git`;
}

/** Legt Hook-Verzeichnis, Askpass-Skript und leere globale Git-Konfiguration an (außerhalb jedes Klons). */
export async function ensureSupportFiles() {
  const dir = binDir();
  await fsp.mkdir(path.join(dir, "hooks"), { recursive: true });
  const hook = path.join(dir, "hooks", "pre-push");
  const ask = path.join(dir, "askpass.sh");
  const gc = path.join(dir, "gitconfig");
  const put = async (f: string, content: string, mode: number) => {
    let cur = ""; try { cur = await fsp.readFile(f, "utf8"); } catch {}
    if (cur !== content) await fsp.writeFile(f, content, { mode });
    await fsp.chmod(f, mode).catch(() => {});
  };
  await put(hook, PRE_PUSH_HOOK, 0o755);
  await put(ask, ASKPASS_SCRIPT, 0o700);
  await put(gc, "", 0o600);
  return { hooksDir: path.join(dir, "hooks"), askpass: ask, gitconfig: gc };
}

export type GitResult = { code: number; stdout: string; stderr: string };

/** Umgebung für Git-Aufrufe (des Servers und – ohne Token – von Claude). Eigene, leere globale Konfiguration: keine Credential-Helper des Nutzers. */
export async function gitEnv(opts: { token?: string | null; pushBranch?: string } = {}): Promise<NodeJS.ProcessEnv> {
  const f = await ensureSupportFiles();
  const env: NodeJS.ProcessEnv = {
    ...baseEnv(), LC_ALL: "C", GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: f.gitconfig,
    GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "core.hooksPath", GIT_CONFIG_VALUE_0: f.hooksDir, GIT_CONFIG_KEY_1: "credential.helper", GIT_CONFIG_VALUE_1: "",
    GIT_AUTHOR_NAME: "Claude (Nexus)", GIT_AUTHOR_EMAIL: "claude@nexus.invalid", GIT_COMMITTER_NAME: "Claude (Nexus)", GIT_COMMITTER_EMAIL: "claude@nexus.invalid",
  };
  if (opts.token) { env.GIT_ASKPASS = f.askpass; env.NEXUS_GIT_USER = "x-access-token"; env.NEXUS_GIT_TOKEN = opts.token; }
  if (opts.pushBranch) env.NEXUS_PUSH_BRANCH = opts.pushBranch;
  return env;
}

/** Für Claude: dieselbe gesperrte Umgebung, aber ohne Token und ohne Push-Erlaubnis. */
export async function claudeGitEnv(): Promise<Record<string, string>> {
  const e = await gitEnv();
  const out: Record<string, string> = {};
  for (const k of ["GIT_TERMINAL_PROMPT", "GIT_CONFIG_NOSYSTEM", "GIT_CONFIG_GLOBAL", "GIT_CONFIG_COUNT", "GIT_CONFIG_KEY_0", "GIT_CONFIG_VALUE_0", "GIT_CONFIG_KEY_1", "GIT_CONFIG_VALUE_1",
    "GIT_AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "GIT_COMMITTER_NAME", "GIT_COMMITTER_EMAIL"]) if (e[k] !== undefined) out[k] = e[k]!;
  return out;
}

export class GitError extends Error {
  constructor(message: string, public code: number) { super(message); }
}

export async function git(args: string[], o: { cwd?: string; token?: string | null; pushBranch?: string; timeoutMs?: number; maxBytes?: number; allowFail?: boolean } = {}): Promise<GitResult> {
  const env = await gitEnv({ token: o.token, pushBranch: o.pushBranch });
  const secrets = [o.token];
  return new Promise((resolve, reject) => {
    execFile("git", ["-c", "protocol.ext.allow=never", "-c", "core.fsmonitor=false", ...args], {
      cwd: o.cwd, env, timeout: o.timeoutMs ?? 120_000, maxBuffer: o.maxBytes ?? 20 * 1024 * 1024, windowsHide: true, encoding: "utf8",
    }, (err, stdout, stderr) => {
      const code = err ? (typeof (err as any).code === "number" ? (err as any).code : 1) : 0;
      if (err && (err as any).code === "ENOENT") return reject(new GitError("Git ist nicht installiert (auf Windows: „Git für Windows“ installieren).", 127));
      if (err && !o.allowFail) {
        const msg = redact((stderr || stdout || err.message || "").trim(), secrets).slice(0, 600) || "git ist fehlgeschlagen";
        return reject(new GitError(msg, code));
      }
      resolve({ code, stdout: redact(stdout, secrets), stderr: redact(stderr, secrets) });
    });
  });
}

let gitVersionCache: string | null | undefined;
export async function gitVersion(): Promise<string | null> {
  if (gitVersionCache !== undefined) return gitVersionCache;
  try { gitVersionCache = (await git(["--version"], { timeoutMs: 10_000 })).stdout.trim().replace(/^git version\s*/, ""); } catch { gitVersionCache = null; }
  return gitVersionCache;
}

export const isCloned = (channelId: string) => fs.existsSync(path.join(repoDir(channelId), ".git"));

// ------------------------------------------------------------------ Klonen / Aktualisieren

export type SyncInfo = { cloned: boolean; updated: boolean; merged: boolean; note?: string };

/** Klont (flach) bzw. aktualisiert den Klon und wechselt auf den Arbeits-Branch (legt ihn bei Bedarf an). */
export async function syncClone(o: { channelId: string; repo: string; base: string; work: string; token?: string | null }): Promise<SyncInfo> {
  validateBranches(o.base, o.work);
  const dir = repoDir(o.channelId);
  const url = remoteUrl(o.repo);
  const opt = { token: o.token, cwd: dir };
  await fsp.mkdir(channelDir(o.channelId), { recursive: true });
  let cloned = false;
  if (!isCloned(o.channelId)) {
    await fsp.rm(dir, { recursive: true, force: true });
    try { await git(["clone", "--depth", "50", "--no-tags", "--single-branch", "--no-recurse-submodules", "--branch", o.base, url, dir], { token: o.token, timeoutMs: 600_000 }); }
    catch (e) {
      await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
      const m = (e as Error).message;
      if (/not found|does not exist|does not appear to be a git|could not read from remote|could not read username|authentication|403|404/i.test(m)) throw new GitError(`Das Repository ${o.repo} (Branch ${o.base}) ist nicht erreichbar. Prüfe den Namen, den Branch und das Token (Berechtigung „Contents: Read and write“). Git meldet: ${m}`, 128);
      throw e;
    }
    cloned = true;
    // Push-Sperre im Klon: der Remote hat keine nutzbare Push-URL, gepusht wird nur vom Server mit expliziter URL
    await git(["config", "remote.origin.pushurl", "https://invalid.invalid/nexus-push-disabled"], opt);
    await git(["config", "user.name", "Claude (Nexus)"], opt);
    await git(["config", "user.email", "claude@nexus.invalid"], opt);
    await git(["config", "core.hooksPath", (await ensureSupportFiles()).hooksDir], opt);
  } else {
    await git(["fetch", "--no-tags", "--prune", "origin", `+refs/heads/${o.base}:refs/remotes/origin/${o.base}`], { ...opt, timeoutMs: 300_000 });
  }
  // Arbeits-Branch vom Remote holen, falls er dort schon existiert
  const ls = await git(["ls-remote", "--heads", url, `refs/heads/${o.work}`], { token: o.token, cwd: dir, timeoutMs: 60_000, allowFail: true });
  const remoteWork = ls.code === 0 && ls.stdout.trim().length > 0;
  if (remoteWork) await git(["fetch", "--no-tags", "origin", `+refs/heads/${o.work}:refs/remotes/origin/${o.work}`], { ...opt, timeoutMs: 300_000, allowFail: true });
  const cur = (await git(["rev-parse", "--abbrev-ref", "HEAD"], opt)).stdout.trim();
  let note: string | undefined;
  if (cur !== o.work) {
    const dirty = (await git(["status", "--porcelain"], opt)).stdout.trim();
    if (dirty) throw new GitError("Es gibt uncommittete Änderungen – bitte erst committen oder verwerfen, bevor der Branch gewechselt wird.", 1);
    const hasLocal = (await git(["rev-parse", "--verify", "--quiet", `refs/heads/${o.work}`], { ...opt, allowFail: true })).code === 0;
    if (hasLocal) await git(["checkout", "--quiet", o.work], opt);
    else if (remoteWork) await git(["checkout", "--quiet", "-B", o.work, `refs/remotes/origin/${o.work}`], opt);
    else await git(["checkout", "--quiet", "-B", o.work, `refs/remotes/origin/${o.base}`], opt);
  }
  // Basis-Änderungen übernehmen, wenn das ohne Konflikt und ohne Verlust geht
  let merged = false;
  if (!cloned) {
    const dirty = (await git(["status", "--porcelain"], opt)).stdout.trim();
    if (dirty) note = "Es gibt uncommittete Änderungen – der Basis-Branch wurde nur abgerufen, nicht eingemischt.";
    else {
      const ff = await git(["merge", "--ff-only", "--quiet", `refs/remotes/origin/${o.base}`], { ...opt, allowFail: true });
      merged = ff.code === 0 && (await git(["rev-list", "--count", "HEAD..refs/remotes/origin/" + o.base], opt)).stdout.trim() === "0";
      if (ff.code !== 0) note = "Der Arbeits-Branch ist vom Basis-Branch abgewichen – bitte Claude bitten, den Basis-Branch einzumergen.";
    }
  }
  return { cloned, updated: !cloned, merged, note };
}

// ------------------------------------------------------------------ Status / Diff / Commits

export type FileChange = { path: string; added: number | null; deleted: number | null; state: string; untracked?: boolean };
export type CommitInfo = { sha: string; author: string; date: string; subject: string; pushed: boolean };
export type RepoStatus = {
  branch: string; head: string; ahead: number; behind: number; remoteWorkExists: boolean; unpushed: number;
  files: FileChange[]; totals: { files: number; added: number; deleted: number }; dirty: number; commits: CommitInfo[]; stat: string;
};

function parsePorcelain(z: string): { x: string; y: string; path: string }[] {
  const parts = z.split("\0").filter(Boolean);
  const out: { x: string; y: string; path: string }[] = [];
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i];
    const x = e[0], y = e[1], p = e.slice(3);
    if (x === "R" || x === "C") i++; // nächster Eintrag ist der alte Name
    out.push({ x, y, path: p });
  }
  return out;
}

export async function repoStatus(channelId: string, base: string, work: string): Promise<RepoStatus> {
  const dir = repoDir(channelId);
  const o = { cwd: dir, allowFail: true as const };
  const branch = (await git(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: dir })).stdout.trim();
  const head = (await git(["rev-parse", "HEAD"], { cwd: dir })).stdout.trim();
  const baseRef = `refs/remotes/origin/${base}`;
  const workRef = `refs/remotes/origin/${work}`;
  const lr = (await git(["rev-list", "--left-right", "--count", `${baseRef}...HEAD`], o)).stdout.trim().split(/\s+/).map(Number);
  const remoteWorkExists = (await git(["rev-parse", "--verify", "--quiet", workRef], o)).code === 0;
  const unpushed = Number((await git(["rev-list", "--count", remoteWorkExists ? `${workRef}..HEAD` : `${baseRef}..HEAD`], o)).stdout.trim() || 0);
  const st = parsePorcelain((await git(["status", "--porcelain=v1", "-z", "-uall"], { cwd: dir })).stdout);
  const num = (await git(["diff", "--numstat", "-z", "--no-renames", baseRef], o)).stdout.split("\0").filter(Boolean);
  const files = new Map<string, FileChange>();
  for (const l of num) {
    const m = /^(\d+|-)\t(\d+|-)\t(.*)$/s.exec(l);
    if (m) files.set(m[3], { path: m[3], added: m[1] === "-" ? null : Number(m[1]), deleted: m[2] === "-" ? null : Number(m[2]), state: "M" });
  }
  const ns = (await git(["diff", "--name-status", "-z", "--no-renames", baseRef], o)).stdout.split("\0").filter(Boolean);
  for (let i = 0; i + 1 < ns.length; i += 2) { const f = files.get(ns[i + 1]); if (f) f.state = ns[i][0]; }
  for (const e of st) {
    const cur = files.get(e.path);
    if (e.x === "?" && e.y === "?") files.set(e.path, { path: e.path, added: null, deleted: null, state: "?", untracked: true });
    else if (cur && cur.state === "M" && (e.x === "D" || e.y === "D")) cur.state = "D";
  }
  const commitsRaw = (await git(["log", "-n", "50", "--format=%H%x1f%an%x1f%aI%x1f%s", `${baseRef}..HEAD`], o)).stdout.trim();
  const pushedSet = remoteWorkExists ? new Set((await git(["rev-list", `${baseRef}..${workRef}`], o)).stdout.split("\n").filter(Boolean)) : new Set<string>();
  const commits = commitsRaw ? commitsRaw.split("\n").map((l) => { const [sha, author, date, subject] = l.split("\x1f"); return { sha, author, date, subject, pushed: pushedSet.has(sha) }; }) : [];
  const list = [...files.values()].sort((a, b) => a.path.localeCompare(b.path));
  const totals = { files: list.length, added: list.reduce((n, f) => n + (f.added ?? 0), 0), deleted: list.reduce((n, f) => n + (f.deleted ?? 0), 0) };
  const stat = (await git(["diff", "--stat", "--no-color", "--no-renames", baseRef], o)).stdout.trim();
  return { branch, head, ahead: lr[1] ?? 0, behind: lr[0] ?? 0, remoteWorkExists, unpushed, files: list, totals, dirty: st.length, commits, stat };
}

export async function fileDiff(channelId: string, base: string, rel: string): Promise<{ diff: string; truncated: boolean; binary: boolean }> {
  const r = cleanRelPath(rel);
  const dir = repoDir(channelId);
  const abs = assertInside(dir, r);
  const MAX = 200_000;
  const baseRef = `refs/remotes/origin/${base}`;
  const tracked = (await git(["ls-files", "--error-unmatch", "--", r], { cwd: dir, allowFail: true })).code === 0;
  if (tracked) {
    const d = (await git(["diff", "--no-color", "--no-renames", "-U3", baseRef, "--", r], { cwd: dir, allowFail: true, maxBytes: 5_000_000 })).stdout;
    const binary = /^Binary files /m.test(d);
    return { diff: d.slice(0, MAX), truncated: d.length > MAX, binary };
  }
  // neue, nicht verfolgte Datei: Inhalt als Hinzufügung zeigen (nur reguläre Dateien, begrenzt)
  const st = await fsp.lstat(abs).catch(() => null);
  if (!st || !st.isFile()) return { diff: "", truncated: false, binary: false };
  const buf = await fsp.readFile(abs);
  if (buf.subarray(0, 8000).includes(0)) return { diff: "", truncated: false, binary: true };
  const text = buf.subarray(0, MAX).toString("utf8");
  const body = text.split("\n").map((l) => "+" + l).join("\n");
  return { diff: `--- /dev/null\n+++ b/${r}\n@@ neue Datei @@\n${body}`, truncated: buf.length > MAX, binary: false };
}

export async function commitAll(channelId: string, message: string): Promise<{ sha: string | null }> {
  const dir = repoDir(channelId);
  await git(["add", "-A"], { cwd: dir });
  const staged = (await git(["diff", "--cached", "--quiet"], { cwd: dir, allowFail: true })).code;
  if (staged === 0) return { sha: null };
  await git(["commit", "--quiet", "-m", message], { cwd: dir });
  return { sha: (await git(["rev-parse", "HEAD"], { cwd: dir })).stdout.trim() };
}

// ------------------------------------------------------------------ Push (nur Arbeits-Branch, nie Force)

export async function pushWork(o: { channelId: string; repo: string; base: string; work: string; token?: string | null; expectHead?: string }): Promise<{ sha: string; output: string }> {
  const dir = repoDir(o.channelId);
  const cur = (await git(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: dir })).stdout.trim();
  assertPushable({ currentBranch: cur, workBranch: o.work, baseBranch: o.base });
  const head = (await git(["rev-parse", "HEAD"], { cwd: dir })).stdout.trim();
  if (o.expectHead && o.expectHead !== head) throw new GitError("Der Stand hat sich geändert, seit du ihn angesehen hast. Bitte lade die Ansicht neu und prüfe die Änderungen erneut.", 1);
  const dirty = (await git(["status", "--porcelain"], { cwd: dir })).stdout.trim();
  if (dirty) throw new GitError("Es gibt uncommittete Änderungen. Committe sie zuerst (Knopf „Committen“), dann kannst du pushen.", 1);
  const args = buildPushArgs(remoteUrl(o.repo), o.work, o.base);
  const res = await git(args, { cwd: dir, token: o.token, pushBranch: o.work, timeoutMs: 300_000, allowFail: true });
  if (res.code !== 0) {
    const m = (res.stderr || res.stdout).trim();
    if (/non-fast-forward|fetch first|rejected|stale info/i.test(m)) throw new GitError("Der Remote-Branch hat neuere Commits. Klicke „Repo aktualisieren“ und bitte Claude, sie einzumergen – Force-Push gibt es nicht.", 1);
    if (/Nexus:/.test(m)) throw new GitError(m.split("\n").find((l) => l.includes("Nexus:")) ?? m, 1);
    if (/403|denied|permission|authentication|could not read username/i.test(m)) throw new GitError("GitHub hat den Push abgelehnt. Das Token braucht die Berechtigung „Contents: Read and write“ für dieses Repository.", 1);
    throw new GitError(m.slice(0, 500) || "Push fehlgeschlagen", 1);
  }
  await git(["fetch", "--no-tags", "origin", `+refs/heads/${o.work}:refs/remotes/origin/${o.work}`], { cwd: dir, token: o.token, allowFail: true, timeoutMs: 120_000 });
  return { sha: head, output: res.stdout.slice(0, 800) };
}
