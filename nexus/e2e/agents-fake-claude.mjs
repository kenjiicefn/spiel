#!/usr/bin/env node
// Simuliertes `claude` für e2e/agents.mjs und test/agents-integration.test.ts (kein echtes Claude, kein Netzwerk).
// Liest Prompt (stdin) und System-Prompt (--append-system-prompt), ruft die Nexus-MCP-Werkzeuge des Agenten (/mcp-agent) über HTTP auf
// und antwortet deterministisch. Steuerung über Text der Nachricht:
//   REMEMBER: <text>   → agent_remember      FORGET <n>   → agent_forget
//   TASK: <titel>      → create_task         MAIL         → mail_send (Außenwirkung → Freigabe)
//   BACKUP             → backup_create (nicht freigegeben → muss scheitern)     SEND: <text> → send_message in den aktuellen Kanal
//   TOOLS              → listet die sichtbaren Werkzeuge in der Antwort           WHOAMI → nennt Namen aus dem System-Prompt
//   CROSS <serverId>   → list_tasks mit fremder guild_id (muss abgelehnt werden)
//   FAIL               → Fehler "Invalid API key"
// Bericht des letzten Laufs: $CLAUDE_CONFIG_DIR/fake-agents.json
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (args.includes("--version")) { console.log("9.9.9 (Claude Code)"); process.exit(0); }
let prompt = "";
for await (const c of process.stdin) prompt += c;
const fmt = arg("--output-format") ?? "text";
const tok = process.env.CLAUDE_CODE_OAUTH_TOKEN ?? "";
if (!tok.startsWith("sk-ant-oat01-test")) { out({ type: "result", subtype: "error_during_execution", is_error: true, result: "Invalid API key · Please run /login", session_id: "x" }); process.exit(1); }
if (fmt === "json") { out({ type: "result", subtype: "success", is_error: false, result: "OK", num_turns: 1, session_id: crypto.randomUUID(), usage: { input_tokens: 5, output_tokens: 1 }, modelUsage: { "claude-fake-1": {} } }); process.exit(0); }

const cfgDir = process.env.CLAUDE_CONFIG_DIR ?? ".";
const mcp = JSON.parse(fs.readFileSync(arg("--mcp-config"), "utf8")).mcpServers.nexus;
let system = arg("--append-system-prompt") ?? "";
const sysFile = arg("--append-system-prompt-file"); if (sysFile) system = fs.readFileSync(sysFile, "utf8");
const report = { system, mcpUrl: mcp?.url, calls: [], leaks: ["ANTHROPIC_API_KEY", "DATABASE_URL", "SECRET_KEY"].filter((k) => process.env[k]), tools: [], prompt };
const save = () => { try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-agents.json"), JSON.stringify(report, null, 2)); } catch {} };
async function rpc(method, params) {
  const r = await fetch(mcp.url, { method: "POST", headers: { ...mcp.headers, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return r.json();
}
async function tool(name, input) {
  const j = await rpc("tools/call", { name, arguments: input });
  const text = j.result?.content?.[0]?.text ?? j.error?.message ?? "";
  report.calls.push({ name, ok: !!j.result && !j.result.isError, text: text.slice(0, 500) });
  save();
  return { ok: !!j.result && !j.result.isError, text };
}

const sid = arg("--resume") ?? crypto.randomUUID();
out({ type: "system", subtype: "init", session_id: sid, model: "claude-fake-1", tools: [], cwd: process.cwd() });
const parts = [];
const say = async (t) => { parts.push(t); out({ type: "stream_event", session_id: sid, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } } }); await sleep(20); };
out({ type: "stream_event", session_id: sid, event: { type: "message_start", message: { id: "msg_m" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } });
const finish = (isError, text) => {
  const full = isError ? text : parts.join("") || text || "";
  out({ type: "assistant", session_id: sid, message: { id: "msg_m", content: [{ type: "text", text: full }] } });
  out({ type: "result", subtype: isError ? "error_during_execution" : "success", is_error: isError, result: full, num_turns: 1, session_id: sid, usage: { input_tokens: 200, output_tokens: 80 }, modelUsage: { "claude-fake-1": {} } });
  process.exit(isError ? 1 : 0);
};

const name = /Du bist „([^"„]+)"/.exec(system)?.[1] ?? "?";
const listed = await rpc("tools/list", {});
report.tools = (listed.result?.tools ?? []).map((t) => t.name);
save();
const msg = /Neue Nachricht von [^\n]*:\n([\s\S]*)$/.exec(prompt)?.[1]?.trim() ?? prompt;
const cid = /Kanal #[^\n]*\(ID (\S+?)\)/.exec(system)?.[1];
if (/\bFAIL\b/.test(msg)) finish(true, "Invalid API key · Please run /login");
if (/\bTOOLS\b/.test(msg)) await say(`Werkzeuge: ${report.tools.join(", ")}. `);
let m;
if ((m = /REMEMBER:\s*(.+)/.exec(msg))) { const r = await tool("agent_remember", { text: m[1].trim() }); await say(r.ok ? "Gemerkt. " : `Merken fehlgeschlagen: ${r.text}. `); }
if ((m = /FORGET\s+(\d+)/.exec(msg))) { const r = await tool("agent_forget", { number: Number(m[1]) }); await say(r.ok ? "Vergessen. " : `Vergessen fehlgeschlagen: ${r.text}. `); }
if ((m = /TASK:\s*(.+)/.exec(msg))) { const r = await tool("create_task", { title: m[1].trim() }); await say(r.ok ? "Aufgabe angelegt. " : `Aufgabe fehlgeschlagen: ${r.text}. `); }
if (/\bMAIL\b/.test(msg)) { const r = await tool("mail_send", { to: ["kunde@example.com"], subject: "Hallo", body: "Test" }); await say(r.ok ? "Mail zur Freigabe vorgelegt. " : `Mail fehlgeschlagen: ${r.text}. `); }
if (/\bBACKUP\b/.test(msg)) { const r = await tool("backup_create", {}); await say(r.ok ? "Backup erstellt. " : `Backup abgelehnt: ${r.text}. `); }
if ((m = /CROSS\s+(\S+)/.exec(msg))) { const r = await tool("list_tasks", { guild_id: m[1] }); await say(r.ok ? "Fremder Server gelesen. " : `Fremder Server abgelehnt: ${r.text}. `); }
if ((m = /SEND:\s*(.+)/.exec(msg))) { const r = await tool("send_message", { channel_id: cid, content: m[1].trim() }); await say(r.ok ? "Gesendet. " : `Senden fehlgeschlagen: ${r.text}. `); }
if (/\bWHOAMI\b/.test(msg) || !parts.length) await say(`Hier ist ${name}. ${/<gedaechtnis>\n([\s\S]*?)<\/gedaechtnis>/.exec(system)?.[1]?.split("\n")[0] ?? ""}`);
finish(false);
