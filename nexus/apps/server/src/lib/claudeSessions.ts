/**
 * Lokale Claude-Code-Sitzungen übernehmen.
 *
 * Claude Code legt jede Sitzung unter <Home>/.claude/projects/<Projektordner>/<sessionId>.jsonl ab. Hier werden diese Dateien
 * (nur lesend, nur auf dem Rechner des Servers) aufgelistet und eine davon in das Konfig-Verzeichnis der Person kopiert,
 * damit `claude --resume <id>` sie aus dem Arbeitsordner des Nexus-Kanals fortsetzt. Inhalte werden nie geloggt.
 */
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

export const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_IMPORT_BYTES = 100 * 1024 ** 2;   // größere Sitzungen werden nicht übernommen
const MAX_SCAN_BYTES = 24 * 1024 ** 2;              // so viel wird pro Datei höchstens zum Auswerten gelesen
const MAX_LINE_PARSE = 256 * 1024;                  // längere Zeilen werden nicht als JSON geparst
const MAX_LISTED = 50;
const MAX_CANDIDATES = 120;

export const isSessionId = (s: unknown): s is string => typeof s === "string" && SESSION_ID_RE.test(s);

/** Das echte Claude-Verzeichnis dieses Rechners (NEXUS_CLAUDE_HOME nur für Tests). */
export const claudeHome = () => process.env.NEXUS_CLAUDE_HOME || path.join(os.homedir(), ".claude");

/** Wie Claude Code: alles außer Buchstaben/Ziffern wird „-“; sehr lange Pfade werden gekürzt und bekommen einen Hash. */
export function sanitizeProjectPath(p: string): string {
  const s = p.replace(/[^a-zA-Z0-9]/g, "-");
  if (s.length <= 200) return s;
  let h = 0;
  for (let i = 0; i < p.length; i++) h = ((h << 5) - h + p.charCodeAt(i)) | 0;
  return `${s.slice(0, 200)}-${Math.abs(h).toString(36)}`;
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();
export function shorten(s: string, n: number) {
  const t = squash(s);
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
}

/** Lesbarer Projektname: letzte zwei Ordner des Pfads. */
export function projectLabel(cwd: string | undefined, dirName: string): string {
  const p = cwd?.trim();
  if (p) {
    const parts = p.split(/[\\/]+/).filter(Boolean);
    if (parts.length) return parts.slice(-2).join("/");
  }
  return dirName.replace(/^-+/, "").split("-").filter(Boolean).slice(-2).join("/") || dirName;
}

/** Text einer Nutzernachricht; leer, wenn sie nur aus Werkzeugergebnissen/System-Hinweisen besteht. */
export function userText(content: unknown): string {
  let t = "";
  if (typeof content === "string") t = content;
  else if (Array.isArray(content)) t = content.filter((c: any) => c?.type === "text" && typeof c.text === "string").map((c: any) => c.text).join("\n");
  t = t.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "").trim();
  if (/^<(command-name|command-message|local-command-stdout|local-command-caveat|bash-input|bash-stdout|user-prompt-submit-hook)/.test(t)) return "";
  if (/^\[Request interrupted/.test(t)) return "";
  return t;
}

export type SessionInfo = {
  id: string; project: string; projectPath: string | null; title: string; at: string; messages: number; size: number; tooLarge: boolean; partial: boolean;
};

export type ParsedSession = { title: string; firstPrompt: string; cwd: string | null; messages: number; partial: boolean };

/** Liest eine Sitzungsdatei zeilenweise (gedeckelt) und gewinnt Titel, Arbeitsordner und Nachrichtenzahl. */
export async function parseSessionStream(input: NodeJS.ReadableStream): Promise<ParsedSession> {
  let firstPrompt = "", aiTitle = "", customTitle = "", cwd: string | null = null, messages = 0;
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    if (line.length > MAX_LINE_PARSE) {
      // Riesige Zeile (z. B. Werkzeugausgabe): nur anhand des Anfangs zählen
      const head = line.slice(0, 400);
      if (/"type":"assistant"/.test(head) && !/"isSidechain":true/.test(head)) messages++;
      continue;
    }
    let o: any;
    try { o = JSON.parse(line); } catch { continue; }
    if (!o || typeof o !== "object") continue;
    if (!cwd && typeof o.cwd === "string") cwd = o.cwd;
    if (o.type === "ai-title" && typeof o.aiTitle === "string") aiTitle = o.aiTitle;
    else if (o.type === "custom-title" && typeof o.customTitle === "string") customTitle = o.customTitle;
    else if (o.type === "summary" && typeof o.summary === "string" && !aiTitle) aiTitle = o.summary;
    else if (o.type === "user" && !o.isSidechain && !o.isMeta) {
      const t = userText(o.message?.content);
      if (t) { messages++; if (!firstPrompt) firstPrompt = t; }
    } else if (o.type === "assistant" && !o.isSidechain) {
      const c = o.message?.content;
      if (Array.isArray(c) ? c.some((b: any) => b?.type === "text" && b.text?.trim()) : typeof c === "string" && c.trim()) messages++;
    }
  }
  const title = shorten(customTitle || aiTitle || firstPrompt, 90);
  return { title, firstPrompt: shorten(firstPrompt, 200), cwd, messages, partial: false };
}

async function parseFile(file: string, size: number): Promise<ParsedSession> {
  const stream = fs.createReadStream(file, { end: Math.max(0, Math.min(size, MAX_SCAN_BYTES) - 1) });
  try {
    const p = await parseSessionStream(stream);
    return { ...p, partial: size > MAX_SCAN_BYTES };
  } finally { stream.destroy(); }
}

/** Die neuesten lokalen Sitzungen (max. 50), neueste zuerst. Fehlt das Verzeichnis, ist die Liste leer. */
export async function listLocalSessions(home = claudeHome()): Promise<SessionInfo[]> {
  const root = path.join(home, "projects");
  let dirs: fs.Dirent[];
  try { dirs = await fsp.readdir(root, { withFileTypes: true }); } catch { return []; }
  const cands: { dir: string; id: string; file: string; mtime: number; size: number }[] = [];
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    let names: string[];
    try { names = await fsp.readdir(path.join(root, d.name)); } catch { continue; }
    for (const n of names) {
      if (!n.endsWith(".jsonl")) continue;
      const sid = n.slice(0, -6);
      if (!isSessionId(sid)) continue;
      const file = path.join(root, d.name, n);
      try {
        const st = await fsp.lstat(file);
        if (!st.isFile() || st.size === 0) continue;
        cands.push({ dir: d.name, id: sid, file, mtime: st.mtimeMs, size: st.size });
      } catch { /* verschwunden */ }
    }
  }
  cands.sort((a, b) => b.mtime - a.mtime);
  const out: SessionInfo[] = [];
  const seen = new Set<string>();
  const top = cands.slice(0, MAX_CANDIDATES);
  for (let i = 0; i < top.length && out.length < MAX_LISTED; i += 6) {
    const batch = await Promise.all(top.slice(i, i + 6).map(async (c) => {
      try { return { c, p: await parseFile(c.file, c.size) }; } catch { return null; }
    }));
    for (const b of batch) {
      if (!b || b.p.messages === 0 || seen.has(b.c.id) || out.length >= MAX_LISTED) continue;
      seen.add(b.c.id);
      out.push({
        id: b.c.id, project: projectLabel(b.p.cwd ?? undefined, b.c.dir), projectPath: b.p.cwd,
        title: b.p.title || "(ohne Titel)", at: new Date(b.c.mtime).toISOString(), messages: b.p.messages,
        size: b.c.size, tooLarge: b.c.size > MAX_IMPORT_BYTES, partial: b.p.partial,
      });
    }
  }
  return out;
}

/** Übersetzt Dateisystem-Fehler in verständliche Meldungen – ohne Pfade (die sollen nicht in Fehlermeldungen landen). */
export function friendlyFsError(e: unknown): string {
  const code = (e as NodeJS.ErrnoException)?.code;
  switch (code) {
    case "ENOENT": return "Die Sitzungsdatei ist nicht mehr vorhanden – wurde sie gelöscht oder verschoben?";
    case "EACCES": case "EPERM": return "Der Zugriff auf die Sitzungsdatei oder den Zielordner wurde verweigert (Dateirechte prüfen).";
    case "ENOSPC": return "Auf dem Server-Rechner ist nicht genug Speicherplatz frei, um die Sitzung zu kopieren.";
    case "ENAMETOOLONG": return "Der Pfad ist zu lang für das Dateisystem dieses Rechners.";
    case "EBUSY": case "EMFILE": return "Die Sitzungsdatei ist gerade gesperrt oder zu viele Dateien sind offen – versuch es gleich noch einmal.";
    default: return (e as Error)?.message && !/[\\/]/.test((e as Error).message) ? (e as Error).message : "Die Sitzung konnte nicht gelesen werden.";
  }
}

/** Findet die Datei einer Sitzung im echten Home. Wirft bei ungültiger ID, Symlink, falschem Ort oder zu großer Datei. */
export async function locateSession(sessionId: string, home = claudeHome()): Promise<{ file: string; size: number; dir: string }> {
  if (!isSessionId(sessionId)) throw new Error("Ungültige Sitzungs-ID");
  const root = path.join(home, "projects");
  const realRoot = await fsp.realpath(root).catch(() => null);
  if (!realRoot) throw new Error("Keine Claude-Code-Sitzungen auf diesem Rechner gefunden");
  let entries: fs.Dirent[];
  try { entries = await fsp.readdir(root, { withFileTypes: true }); } catch (e) { throw new Error(friendlyFsError(e)); }
  for (const d of entries) {
    if (!d.isDirectory()) continue;
    const file = path.join(root, d.name, `${sessionId}.jsonl`);
    let st: fs.Stats;
    try { st = await fsp.lstat(file); } catch { continue; }
    if (!st.isFile()) throw new Error("Diese Sitzung ist keine normale Datei");
    const real = await fsp.realpath(file);
    if (!real.startsWith(realRoot + path.sep)) throw new Error("Ungültiger Speicherort");
    if (st.size > MAX_IMPORT_BYTES) throw new Error(`Diese Sitzung ist zu groß (${Math.round(st.size / 1024 ** 2)} MB, Limit ${MAX_IMPORT_BYTES / 1024 ** 2} MB)`);
    if (st.size === 0) throw new Error("Diese Sitzung ist leer");
    return { file, size: st.size, dir: d.name };
  }
  throw new Error("Sitzung nicht gefunden");
}

/** Kopiert die Sitzung nach <configDir>/projects/<bereinigter Arbeitsordner>/<id>.jsonl und liefert Titel + Zielpfad. */
export async function copySessionInto(sessionId: string, configDir: string, cwd: string, home = claudeHome()) {
  const src = await locateSession(sessionId, home);
  let parsed: ParsedSession;
  try { parsed = await parseFile(src.file, src.size); } catch (e) { throw new Error(friendlyFsError(e)); }
  try { return await copyParsed(src, parsed, sessionId, configDir, cwd); } catch (e) { throw new Error(friendlyFsError(e)); }
}

async function copyParsed(src: { file: string; dir: string }, parsed: ParsedSession, sessionId: string, configDir: string, cwd: string) {
  await fsp.mkdir(cwd, { recursive: true });
  const realCwd = await fsp.realpath(cwd).catch(() => cwd);
  const destDir = path.join(configDir, "projects", sanitizeProjectPath(realCwd));
  await fsp.mkdir(destDir, { recursive: true });
  const dest = path.join(destDir, `${sessionId}.jsonl`);
  const tmp = `${dest}.${process.pid}.tmp`;
  await fsp.copyFile(src.file, tmp);
  await fsp.chmod(tmp, 0o600).catch(() => {});
  await fsp.rename(tmp, dest);
  return { dest, title: parsed.title || "(ohne Titel)", project: projectLabel(parsed.cwd ?? undefined, src.dir), messages: parsed.messages };
}
