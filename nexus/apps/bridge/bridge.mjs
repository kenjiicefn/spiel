#!/usr/bin/env node
/**
 * Nexus Claude-Brücke
 * Verbindet dein eigenes Claude-Abo (Claude Code, angemeldet mit deinem Account) mit Nexus.
 * Schreibst DU in Nexus @Claude (oder in einen Claude-Kanal), bearbeitet diese Brücke den Auftrag mit
 * `claude -p`. Claude bekommt nur die Nexus-Werkzeuge (keine Shell, keine Dateien auf diesem Rechner).
 *
 * Umgebung:
 *   NEXUS_URL                 z. B. https://nexus.deine-firma.de  (in Docker: http://nexus:3000)
 *   NEXUS_TOKEN               dein Nexus-API-Token (Einstellungen → API & Claude-Zugang)
 *   CLAUDE_CODE_OAUTH_TOKEN   Abo-Token aus `claude setup-token` (alternativ: einmal `claude` und /login)
 *   CLAUDE_MODEL              optional, z. B. sonnet oder opus (Standard: Voreinstellung deines Abos)
 *   CLAUDE_BIN                optional, Pfad zum claude-Programm (Standard: claude)
 */
import { io } from "socket.io-client";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const NEXUS_URL = (process.env.NEXUS_URL ?? "").replace(/\/$/, "");
const NEXUS_TOKEN = process.env.NEXUS_TOKEN || process.env.BRIDGE_NEXUS_TOKEN || "";
const MODEL = process.env.BRIDGE_CLAUDE_MODEL || process.env.CLAUDE_MODEL || "";
const CLAUDE_BIN = process.env.CLAUDE_BIN || "claude";
const MCP_URL = (process.env.NEXUS_MCP_URL || NEXUS_URL).replace(/\/$/, "");
const VERSION = "0.1.0";

if (!NEXUS_URL || !NEXUS_TOKEN) {
  console.error("NEXUS_URL und NEXUS_TOKEN müssen gesetzt sein (siehe deploy/README.md, Abschnitt Claude-Brücke).");
  process.exit(1);
}
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const socket = io(NEXUS_URL, { auth: { token: NEXUS_TOKEN, bridge: true, model: MODEL || "abo", version: VERSION }, transports: ["websocket"], reconnectionDelayMax: 10_000 });
socket.on("connect", () => log("Mit Nexus verbunden:", NEXUS_URL));
socket.on("bridge:ready", () => log("Claude-Brücke bereit. Schreib in Nexus @Claude …"));
socket.on("connect_error", (e) => log("Verbindung fehlgeschlagen:", e.message === "unauthorized" ? "NEXUS_TOKEN ungültig" : e.message));
socket.on("disconnect", (r) => log("Getrennt:", r));

// Aufträge nacheinander abarbeiten (schont die Abo-Limits)
const queue = [];
let busy = false;
socket.on("bridge:job", (job) => { queue.push(job); pump(); });
async function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const job = queue.shift();
  const t0 = Date.now();
  log(`Auftrag ${job.jobId} (Kanal ${job.channelId}) …`);
  let result;
  try { result = await runClaude(job); }
  catch (e) { result = { text: `Die Claude-Brücke konnte den Auftrag nicht ausführen: ${e.message}`, isError: true }; }
  socket.emit("bridge:result", { jobId: job.jobId, ...result });
  log(`Auftrag ${job.jobId} ${result.isError ? "mit Fehler" : "erledigt"} in ${Math.round((Date.now() - t0) / 1000)} s`);
  busy = false;
  pump();
}

function runClaude(job) {
  const dir = mkdtempSync(join(tmpdir(), "nexus-bridge-"));
  const cfg = join(dir, "mcp.json");
  writeFileSync(cfg, JSON.stringify({
    mcpServers: { nexus: { type: "http", url: `${MCP_URL}/mcp?job=${encodeURIComponent(job.jobId)}`, headers: { Authorization: `Bearer ${NEXUS_TOKEN}` } } },
  }));
  const args = [
    "-p", "--output-format", "json",
    "--mcp-config", cfg, "--strict-mcp-config",
    "--tools", "",                      // keine eingebauten Werkzeuge (Shell, Dateien, Web) – nur Nexus
    "--allowedTools", "mcp__nexus",     // alle Nexus-Werkzeuge ohne Rückfrage
    "--append-system-prompt", job.system,
    "--no-session-persistence",
  ];
  if (MODEL) args.push("--model", MODEL);
  return new Promise((resolve, reject) => {
    // Nur das Abo verwenden: ein evtl. gesetzter API-Key hätte bei Claude Code Vorrang und würde API-Kosten verursachen
    const env = { ...process.env };
    delete env.ANTHROPIC_API_KEY; delete env.ANTHROPIC_AUTH_TOKEN; delete env.NEXUS_TOKEN; delete env.BRIDGE_NEXUS_TOKEN;
    const child = spawn(CLAUDE_BIN, args, { cwd: dir, env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    const kill = setTimeout(() => child.kill("SIGTERM"), 9 * 60_000);
    child.on("error", (e) => { clearTimeout(kill); rmSync(dir, { recursive: true, force: true }); reject(new Error(e.code === "ENOENT" ? `"${CLAUDE_BIN}" nicht gefunden – ist Claude Code installiert?` : e.message)); });
    child.on("close", (code) => {
      clearTimeout(kill);
      rmSync(dir, { recursive: true, force: true });
      let j;
      try { j = JSON.parse(out.trim().split("\n").filter(Boolean).pop() ?? ""); } catch { /* kein JSON */ }
      if (!j) return reject(new Error((err || out || `Exit-Code ${code}`).trim().slice(0, 500)));
      const u = j.usage ?? {};
      const model = j.modelUsage ? Object.keys(j.modelUsage)[0] : MODEL || undefined;
      let text = String(j.result ?? "");
      if (j.is_error && /login|auth|credential|token/i.test(text + err)) text = "Claude Code ist nicht angemeldet. Auf dem Brücken-Rechner `claude setup-token` ausführen und CLAUDE_CODE_OAUTH_TOKEN setzen.";
      if (j.is_error && /limit|usage/i.test(text)) text = `Dein Claude-Abo hat gerade sein Nutzungslimit erreicht. ${text}`;
      resolve({
        text, isError: !!j.is_error, turns: j.num_turns ?? 0, model,
        usage: { input: u.input_tokens ?? 0, output: u.output_tokens ?? 0, cacheRead: u.cache_read_input_tokens ?? 0, cacheWrite: u.cache_creation_input_tokens ?? 0 },
      });
    });
    child.stdin.end(job.prompt);
  });
}

process.on("SIGTERM", () => { socket.close(); process.exit(0); });
process.on("SIGINT", () => { socket.close(); process.exit(0); });
