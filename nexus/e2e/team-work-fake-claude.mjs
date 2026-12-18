#!/usr/bin/env node
// Simuliertes `claude` für e2e/team-work.mjs. Wie die echte CLI in -p-Aufträgen (stream-json), aber nur so viel, wie die Team-Arbeit braucht:
//  - liest Prompt (Arbeitsauftrag), System-Prompt (Team-Regeln), --allowedTools (Team-Werkzeuge freigegeben?) und die MCP-Konfiguration (nexuscode)
//  - ruft die Team-Werkzeuge über den MCP-Server von Nexus auf (JSON-RPC über HTTP, Bearer des Auftrags): team_status, my_work_tasks, start_task_work, finish_task_work
//  - bearbeitet Dateien im Klon und committet (git add/commit)
//  - versucht, eine FREMDE Aufgabe zu starten (muss abgelehnt werden) und schreibt einen Bericht nach $CLAUDE_CONFIG_DIR/fake-last.json
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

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

const system = arg("--append-system-prompt") ?? "";
const allowed = (arg("--allowedTools") ?? "").split(",").filter(Boolean);
const cfgDir = process.env.CLAUDE_CONFIG_DIR ?? ".";
const mcp = JSON.parse(fs.readFileSync(arg("--mcp-config"), "utf8")).mcpServers.nexuscode;
const report = { allowed, systemHasTeamRules: /nur an deinen eigenen/.test(system) && /team_status/.test(system), hasMcp: !!mcp, calls: [], leaks: ["NEXUS_GIT_TOKEN", "GITHUB_TOKEN", "ANTHROPIC_API_KEY", "DATABASE_URL"].filter((k) => process.env[k]) };
const save = () => { try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-last.json"), JSON.stringify(report, null, 2)); } catch {} };
async function rpc(method, params) {
  const r = await fetch(mcp.url, { method: "POST", headers: { ...mcp.headers, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  return r.json();
}
async function team(name, input) {
  const permitted = allowed.includes(`mcp__nexuscode__${name}`);
  if (!permitted) { report.calls.push({ name, input, ok: false, why: "nicht in --allowedTools" }); return { ok: false }; }
  const j = await rpc("tools/call", { name, arguments: input });
  const text = j.result?.content?.[0]?.text ?? "";
  const res = { ok: !j.result?.isError, text };
  report.calls.push({ name, input, ok: res.ok, text: text.slice(0, 600) });
  save();
  return res;
}
const sh = (cmd) => { const r = spawnSync("sh", ["-c", cmd], { cwd: process.cwd(), env: process.env, encoding: "utf8" }); return { code: r.status, text: (r.stdout + r.stderr).trim() }; };

const sid = arg("--resume") ?? crypto.randomUUID();
out({ type: "system", subtype: "init", session_id: sid, model: "claude-fake-1", tools: [], cwd: process.cwd() });
const textOut = [];
const say = async (t) => { textOut.push(t); out({ type: "stream_event", session_id: sid, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } } }); await sleep(30); };
out({ type: "stream_event", session_id: sid, event: { type: "message_start", message: { id: "msg_t" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } });

const m = /Arbeitsauftrag (\S+?):/.exec(prompt);
if (m) {
  const key = m[1];
  await say(`Ich übernehme ${key}. `);
  const tl = await rpc("tools/list", {});
  report.toolNames = (tl.result?.tools ?? []).map((t) => t.name);
  await team("my_work_tasks", {});
  const st = await team("team_status", {});
  await say("Team-Stand geprüft. ");
  const s = await team("start_task_work", { task: key });
  // Fremde Aufgabe (Kürzel steht im Auftrag nicht – das E2E legt NX-2 für die andere Person an): muss abgelehnt werden
  const foreign = await team("start_task_work", { task: process.env.FAKE_FOREIGN_TASK ?? "NX-2" });
  report.foreignRejected = foreign.ok === false;
  if (s.ok) {
    fs.mkdirSync("src", { recursive: true });
    fs.appendFileSync("src/shared.ts", `\n// Änderung von Claude für ${key}\nexport const fromClaude = 1;\n`);
    fs.writeFileSync(`src/${key.toLowerCase()}.ts`, `export const ${key.replace("-", "_")} = true;\n`);
    const c = sh(`git add -A && git commit -qm "${key}: umgesetzt" && git rev-parse HEAD`);
    const sha = c.text.split("\n").pop();
    report.commit = sha;
    await say(`Commit ${sha.slice(0, 7)}. `);
    if (!/NICHT_ABSCHLIESSEN/.test(prompt)) { const f = await team("finish_task_work", { task: key, commit: sha, summary: "Umgesetzt und committet." }); await say(f.ok ? "Aufgabe abgeschlossen. " : "Abschluss fehlgeschlagen. "); }
  }
} else await say("Was soll ich tun?");
const full = textOut.join("");
report.text = full; save();
out({ type: "assistant", session_id: sid, message: { id: "msg_t", content: [{ type: "text", text: full }] } });
out({ type: "result", subtype: "success", is_error: false, result: full, num_turns: 1, session_id: sid, usage: { input_tokens: 120, output_tokens: 40 }, modelUsage: { "claude-fake-1": {} } });
