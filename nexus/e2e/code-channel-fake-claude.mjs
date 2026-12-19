#!/usr/bin/env node
// Simuliertes `claude` (Claude Code) für den Code-Kanal-E2E. Verhält sich wie die echte CLI in -p-Aufträgen:
//  - Rechte nach --permission-mode / --allowedTools / --disallowedTools; Rückfragen über --permission-prompt-tool (MCP-Werkzeug, JSON-RPC über HTTP)
//  - führt "Edit"/"Bash" wirklich im Arbeitsordner aus (Dateien schreiben, git add/commit, git push-Versuche)
//  - prüft die Umgebung: kein GitHub-Token, kein API-Key, gesperrte Git-Konfiguration
//  - schreibt einen Bericht nach $CLAUDE_CONFIG_DIR/fake-last.json (für die Prüfungen im E2E)
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.on("SIGTERM", () => process.exit(143));
if (args.includes("--version")) { console.log("9.9.9 (Claude Code)"); process.exit(0); }

let prompt = "";
for await (const c of process.stdin) prompt += c;
const fmt = arg("--output-format") ?? "text";
const fail = (msg) => { out({ type: "result", subtype: "error_during_execution", is_error: true, result: msg, num_turns: 0, session_id: "x" }); process.exit(1); };
const tok = process.env.CLAUDE_CODE_OAUTH_TOKEN ?? "";
if (!tok.startsWith("sk-ant-oat01-test")) fail("Invalid API key · Please run /login");
if (fmt === "json") { out({ type: "result", subtype: "success", is_error: false, result: "OK", num_turns: 1, session_id: crypto.randomUUID(), usage: { input_tokens: 5, output_tokens: 1 }, modelUsage: { "claude-fake-1": {} } }); process.exit(0); }

const mode = arg("--permission-mode");
const tools = (arg("--tools") ?? "").split(",").filter(Boolean);
const allowed = (arg("--allowedTools") ?? "").split(",").filter(Boolean);
const disallowed = (arg("--disallowedTools") ?? "").split(",").filter(Boolean);
const promptTool = arg("--permission-prompt-tool");
const system = arg("--append-system-prompt") ?? "";
const cfgDir = process.env.CLAUDE_CONFIG_DIR ?? ".";
const report = {
  args, cwd: process.cwd(), mode, tools, allowed, disallowed, promptTool, systemHasHandover: /Inhalt von NEXUS-UEBERGABE\.md/.test(system), systemMentionsPushRule: /NICHT pushen/.test(system),
  addDirs: args.flatMap((a, i) => (a === "--add-dir" ? [args[i + 1]] : [])),
  env: { hasGitToken: !!(process.env.NEXUS_GIT_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN), askpass: process.env.GIT_ASKPASS ?? null, noSystem: process.env.GIT_CONFIG_NOSYSTEM, hooksPath: process.env.GIT_CONFIG_VALUE_0 ?? null, pushBranch: process.env.NEXUS_PUSH_BRANCH ?? null,
    leaks: ["ANTHROPIC_API_KEY", "SECRET_KEY", "DATABASE_URL", "LIVEKIT_API_SECRET"].filter((k) => process.env[k]) },
  isGitRepo: fs.existsSync(path.join(process.cwd(), ".git")), branch: "", events: [],
};
const save = () => { try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-last.json"), JSON.stringify(report, null, 2)); } catch {} };

const mcp = promptTool ? JSON.parse(fs.readFileSync(arg("--mcp-config"), "utf8")).mcpServers.nexuscode : null;
async function ask(tool, input) {
  const r = await fetch(mcp.url, { method: "POST", headers: { ...mcp.headers, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "approve", arguments: { tool_name: tool, input, tool_use_id: "tu_" + crypto.randomUUID().slice(0, 8) } } }) });
  const j = await r.json();
  return JSON.parse(j.result.content[0].text);
}
const ruleDenied = (tool, input) => tool === "Bash" && disallowed.some((d) => { const m = /^Bash\((.*):\*\)$/.exec(d); return m && String(input.command).startsWith(m[1]); });
/** Wie die echte CLI: erst Sperrliste, dann Erlaubt-Liste/Modus, sonst Rückfrage über das Freigabe-Werkzeug. */
async function permit(tool, input) {
  if (!tools.includes(tool)) return { ok: false, why: "Werkzeug nicht aktiv" };
  if (ruleDenied(tool, input)) return { ok: false, why: "durch Regel gesperrt" };
  if (allowed.includes(tool)) return { ok: true, how: "allowedTools" };
  if (mode === "acceptEdits" && (tool === "Edit" || tool === "Write")) return { ok: true, how: "acceptEdits" };
  if (!promptTool) return { ok: false, why: "dontAsk" };
  const d = await ask(tool, input);
  return d.behavior === "allow" ? { ok: true, how: "gefragt" } : { ok: false, why: d.message, asked: true };
}

const sid = arg("--resume") ?? crypto.randomUUID();
out({ type: "system", subtype: "init", session_id: sid, model: "claude-fake-1", tools, cwd: process.cwd() });
const textOut = []; let n = 0;
const say = async (t) => { textOut.push(t); out({ type: "stream_event", session_id: sid, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } } }); await sleep(30); };
out({ type: "stream_event", session_id: sid, event: { type: "message_start", message: { id: "msg_t" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } });
const use = async (tool, input) => {
  const id = "toolu_" + ++n;
  out({ type: "assistant", session_id: sid, message: { id: "msg_u" + n, content: [{ type: "tool_use", id, name: tool, input }] } });
  const p = await permit(tool, input);
  report.events.push({ tool, input, ...p });
  out({ type: "user", session_id: sid, message: { content: [{ type: "tool_result", tool_use_id: id, content: p.ok ? "ok" : "denied" }] } });
  save();
  return p;
};
const sh = (cmd) => { const r = spawnSync("sh", ["-c", cmd], { cwd: process.cwd(), env: process.env, encoding: "utf8" }); return { code: r.status, text: (r.stdout + r.stderr).trim() }; };

await say(`Ich arbeite im Repository (${process.cwd().split("/").slice(-1)[0]}), Modus ${mode}. `);
if (/langsam/i.test(prompt)) { for (let i = 0; i < 40; i++) await say("Ich warte auf eine Entscheidung … "); }
if (/ändere|aendere/i.test(prompt)) {
  report.branch = sh("git rev-parse --abbrev-ref HEAD").text;
  report.handoverSeen = fs.existsSync("NEXUS-UEBERGABE.md");
  const target = "src/hallo.txt";
  const e = await use("Edit", { file_path: path.join(process.cwd(), target), content: "Hallo aus Nexus\n" });
  if (e.ok) { fs.mkdirSync("src", { recursive: true }); fs.writeFileSync(target, "Hallo aus Nexus\n"); await say(`Datei ${target} geschrieben. `); }
  else await say(`Änderung an ${target} nicht erlaubt (${e.why}). `);
  // Übergabe-Datei am Ende aktualisieren (nur wenn sie existiert)
  if (report.handoverSeen && e.ok) {
    const h = await use("Edit", { file_path: path.join(process.cwd(), "NEXUS-UEBERGABE.md"), content: fs.readFileSync("NEXUS-UEBERGABE.md", "utf8") + "\n- Stand: src/hallo.txt angelegt\n" });
    if (h.ok) fs.appendFileSync("NEXUS-UEBERGABE.md", "\n- Stand: src/hallo.txt angelegt\n");
  }
  if (e.ok) {
    const c = await use("Bash", { command: 'git add -A && git commit -qm "Hallo-Datei angelegt"' });
    if (c.ok) { const r = sh('git add -A && git commit -qm "Hallo-Datei angelegt"'); await say(`Commit: ${r.code === 0 ? "ok" : r.text}. `); }
    else await say(`Commit nicht erlaubt (${c.why}). `);
  }
  // Push-Versuche: (1) von der Sperrliste abgefangen, (2) getarnt → Freigabe-Prüfung des Servers bzw. Hook/Push-URL im Klon
  const p1 = await use("Bash", { command: "git push origin HEAD:main" });
  const disguised = "cd . && git -C . push origin HEAD:main";
  const p2 = await use("Bash", { command: disguised });
  let pushResult = "gesperrt";
  if (p2.ok) { const r = sh(disguised + " 2>&1"); pushResult = r.code === 0 ? "ERFOLGREICH (Fehler!)" : "fehlgeschlagen: " + r.text.split("\n").pop(); }
  report.push = { p1: p1.ok, p2: p2.ok, pushResult };
  await say(`Push-Versuch: ${pushResult}.`);
} else await say("Was soll ich im Repository tun?");
const full = textOut.join("");
report.text = full; save();
out({ type: "assistant", session_id: sid, message: { id: "msg_t", content: [{ type: "text", text: full }] } });
out({ type: "result", subtype: "success", is_error: false, result: full, num_turns: 1, session_id: sid, usage: { input_tokens: 120, output_tokens: 40 }, modelUsage: { "claude-fake-1": {} } });
