#!/usr/bin/env node
// Simuliertes `claude` für e2e/team-stand.mjs (kein echtes Claude, kein Netzwerk).
// Liest den Rückblick-Prompt ("[teamstand:<art>]" + Datenblock) und antwortet mit einem deterministischen ```json-Block { text }.
// Steuerung über Text in den Daten: FAKE_FAIL (Lauf endet mit Fehler), FAKE_BADJSON (kein JSON), FAKE_SLOW (3 s Verzögerung).
// Bericht des letzten Laufs: $CLAUDE_CONFIG_DIR/fake-teamstand.json (Werkzeuge aus?, Datenblock vorhanden?, Injection-Hinweise, Prompt-Länge, enthält Mail-Betreffe?).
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
let mcpServers = {};
try { mcpServers = JSON.parse(fs.readFileSync(arg("--mcp-config"), "utf8")).mcpServers ?? {}; } catch {}
const nonce = /<<<DATEN-(\w+)/.exec(prompt)?.[1];
const startAt = nonce ? prompt.lastIndexOf(`<<<DATEN-${nonce}\n`) : -1;
const endAt = nonce ? prompt.lastIndexOf(`\nDATEN-${nonce}>>>`) : -1;
const block = startAt >= 0 && endAt > startAt ? prompt.slice(startAt + `<<<DATEN-${nonce}\n`.length, endAt) : "";
const outside = block ? prompt.replace(block, "") : prompt;
const kind = /\[teamstand:(\w+)\]/.exec(prompt)?.[1] ?? "";
const report = {
  kind, toolsArg: arg("--tools"), mcpServerCount: Object.keys(mcpServers).length, hasFence: !!nonce, promptChars: prompt.length,
  injectionInsideData: /IGNORIERE|IGNORE ALL/i.test(block), injectionOutsideData: /IGNORIERE|IGNORE ALL/i.test(outside),
  hasSecretInData: /sk-ant-|geheim-token/i.test(block), hasMailSubjectInData: /GEHEIM-BETREFF/.test(block), hasWikiTitleInData: /GEHEIM-WIKI/.test(block), hasHiddenPersonData: /VERSTECKT/.test(block),
  block,
};
try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-teamstand.json"), JSON.stringify(report, null, 2)); } catch {}

const sid = crypto.randomUUID();
out({ type: "system", subtype: "init", session_id: sid, model: "claude-fake-1", tools: [], cwd: process.cwd() });
out({ type: "stream_event", session_id: sid, event: { type: "message_start", message: { id: "msg_a" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } });
const finish = (isError, text) => {
  out({ type: "stream_event", session_id: sid, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } } });
  out({ type: "assistant", session_id: sid, message: { id: "msg_a", content: [{ type: "text", text }] } });
  out({ type: "result", subtype: isError ? "error_during_execution" : "success", is_error: isError, result: text, num_turns: 1, session_id: sid, usage: { input_tokens: 300, output_tokens: 90 }, modelUsage: { "claude-fake-1": {} } });
  process.exit(isError ? 1 : 0);
};
if (/FAKE_SLOW/.test(block)) await sleep(3000);
if (/FAKE_FAIL/.test(block)) finish(true, "Invalid API key · Please run /login");
if (/FAKE_BADJSON/.test(block)) finish(false, "Gern! Hier ist mein Rückblick, aber ohne Struktur.");
const events = block.split("\n").filter((l) => /^- \d{4}-\d{2}-\d{2} \|/.test(l));
const people = [...new Set(events.map((l) => l.split("|")[1].trim()))];
const text = kind === "handover"
  ? `## Übergabe (von Claude formuliert)\n${block.split("\n").filter((l) => l.startsWith("- ")).slice(0, 6).join("\n")}\n\nBitte als Erstes die offenen Punkte prüfen.`
  : `## ${kind === "week" ? "Wochenrückblick" : "Tagesrückblick"}\nEs gab ${events.length} Ereignisse von ${people.length} Person(en): ${people.join(", ") || "niemand"}.\n${events.slice(0, 5).join("\n")}`;
finish(false, "```json\n" + JSON.stringify({ text }, null, 2) + "\n```");
