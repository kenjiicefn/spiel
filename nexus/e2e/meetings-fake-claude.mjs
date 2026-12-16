#!/usr/bin/env node
// Simuliertes `claude` für e2e/meetings.mjs und test/meetings-integration.test.ts (kein echtes Claude, kein Netzwerk).
// Wie die echte CLI im -p-Auftrag (stream-json): liest den Prompt („Besprechungs-ID …“), ruft die Nexus-MCP-Werkzeuge über HTTP auf
// (meeting_read → meeting_save_summary) und baut aus dem Transkript eine deterministische Zusammenfassung.
// Steuerung über Text im Transkript: FAKE_FAIL (Lauf endet mit Fehler), FAKE_NOSAVE (speichert nichts).
// Bericht des letzten Laufs: $CLAUDE_CONFIG_DIR/fake-meetings.json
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
const allowed = (arg("--allowedTools") ?? "").split(",").filter(Boolean);
const report = { allowed, calls: [], leaks: ["ANTHROPIC_API_KEY", "DATABASE_URL", "SECRET_KEY"].filter((k) => process.env[k]), promptHasTranscript: false };
const save = () => { try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-meetings.json"), JSON.stringify(report, null, 2)); } catch {} };
async function rpc(method, params) {
  const r = await fetch(mcp.url, { method: "POST", headers: { ...mcp.headers, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return r.json();
}
async function tool(name, input) {
  if (!allowed.includes("mcp__nexus")) { report.calls.push({ name, ok: false, why: "nicht erlaubt" }); save(); return { ok: false, text: "" }; }
  const j = await rpc("tools/call", { name, arguments: input });
  const text = j.result?.content?.[0]?.text ?? "";
  report.calls.push({ name, ok: !j.result?.isError, text: text.slice(0, 400) });
  save();
  return { ok: !j.result?.isError, text };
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

const m = /Besprechungs-ID (\S+?)[,)]/.exec(prompt);
if (!m) { await say("Was soll ich tun?"); finish(false); }
const mid = m[1];
report.promptHasTranscript = /\[\d\d:\d\d:\d\d\]/.test(prompt);
await say("Ich lese die Besprechung. ");
const rd = await tool("meeting_read", { meeting_id: mid });
if (!rd.ok) { await say("Konnte die Besprechung nicht lesen: " + rd.text); finish(false); }
const data = JSON.parse(rd.text);
const tr = String(data.transcript ?? "");
if (/FAKE_FAIL/.test(tr)) { finish(true, "Invalid API key · Please run /login"); }
if (/FAKE_NOSAVE/.test(tr)) { await say("Fertig (ohne zu speichern)."); finish(false); }
const people = data.participants ?? [];
const lines = tr.split("\n").filter(Boolean);
const pick = (re) => lines.filter((l) => re.test(l)).map((l) => l.replace(/^\[[\d:]+\]\s*/, "").replace(/^[^:]+:\s*/, "").trim());
const decisions = pick(/beschlossen|beschluss/i);
const questions = pick(/\?\s*$/);
const tasks = pick(/(übernimmt|kümmert sich|macht)/i).map((txt) => {
  const who = people.find((p) => new RegExp(`\\b${p.split(" ")[0]}\\b`, "i").test(txt)) ?? null;
  const due = /bis (\d{4}-\d{2}-\d{2})/.exec(txt)?.[1];
  return { title: txt.replace(/\s*bis \d{4}-\d{2}-\d{2}/, "").slice(0, 200), assignee: who, ...(due ? { due_date: due } : {}), priority: 2 };
});
report.sent = { decisions: decisions.length, questions: questions.length, tasks: tasks.length };
const sv = await tool("meeting_save_summary", { meeting_id: mid, summary: `Die Runde (${people.join(", ")}) besprach ${lines.length} Beiträge. ${decisions.length} Beschluss(e), ${tasks.length} Aufgabe(n).`, decisions, open_questions: questions, tasks });
await say(sv.ok ? "Zusammenfassung gespeichert." : "Speichern fehlgeschlagen.");
finish(false);
