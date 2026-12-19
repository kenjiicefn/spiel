#!/usr/bin/env node
// Simuliertes `claude` für e2e/automations-claude.mjs und test/automations-claude-integration.test.ts (kein echtes Claude, kein Netzwerk).
// Liest den Auftrag von stdin und antwortet deterministisch je nach Ausgabeformat:
//   JSON-Bewertung ("label"/"reason") → wählt anhand von Stichwörtern in den DATEN den ersten/zweiten/letzten erlaubten Wert
//   Entwurf  → kurzer Antworttext;  sonst → Text mit Zusammenfassung.
// Steuerung über Text in den Daten: FAKE_AUTH (Abo-Token abgelehnt), FAKE_LIMIT (Nutzungslimit), FAKE_BADJSON (kein JSON), FAKE_SLOW (4 s Verzögerung).
// Bericht aller Aufrufe: $CLAUDE_CONFIG_DIR/fake-flow.json (Argumente, Prompt) – damit prüfen Tests, dass Daten getrennt sind und keine Werkzeuge erlaubt waren.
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
const tok = process.env.CLAUDE_CODE_OAUTH_TOKEN ?? "";
const sid = crypto.randomUUID();
const fmt = arg("--output-format") ?? "text";
if (!tok.startsWith("sk-ant-oat01-test")) { out({ type: "result", subtype: "error_during_execution", is_error: true, result: "Invalid API key · Please run /login", session_id: sid }); process.exit(1); }

const cfgDir = process.env.CLAUDE_CONFIG_DIR ?? ".";
try {
  fs.mkdirSync(cfgDir, { recursive: true });
  const f = path.join(cfgDir, "fake-flow.json");
  const prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : [];
  let mcp = null; try { mcp = JSON.parse(fs.readFileSync(arg("--mcp-config"), "utf8")); } catch {}
  prev.push({ args: args.filter((a, i) => args[i - 1] !== "--append-system-prompt" || false), tools: arg("--tools"), mcpServers: mcp ? Object.keys(mcp.mcpServers ?? {}) : null, system: arg("--append-system-prompt") ?? "", prompt, leaks: ["ANTHROPIC_API_KEY", "DATABASE_URL", "SECRET_KEY"].filter((k) => process.env[k]) });
  fs.writeFileSync(f, JSON.stringify(prev.slice(-50), null, 2));
} catch {}

if (fmt === "json") { out({ type: "result", subtype: "success", is_error: false, result: "OK", num_turns: 1, session_id: sid, usage: { input_tokens: 5, output_tokens: 1 }, modelUsage: { "claude-fake-1": {} } }); process.exit(0); }

const fail = (text) => { out({ type: "result", subtype: "error_during_execution", is_error: true, result: text, session_id: sid }); process.exit(1); };
const data = [...prompt.matchAll(/<<<DATEN-[0-9a-f]+ nr=\d+ feld="[^"]*">>>\n([\s\S]*?)\n<<<ENDE-/g)].map((m) => m[1]).join("\n");
if (/FAKE_AUTH/.test(data)) fail("Invalid API key · Please run /login");
if (/FAKE_LIMIT/.test(data)) fail("Claude usage limit reached");
if (/FAKE_SLOW/.test(data)) await sleep(4000);

let answer;
if (/"label"/.test(prompt)) {
  const labels = [...(prompt.split("Erlaubte Werte")[1] ?? "").matchAll(/^- ([^:\n]+)/gm)].map((m) => m[1].trim());
  if (/FAKE_BADJSON/.test(data)) answer = "Ich würde sagen: " + (labels[0] ?? "?");
  else {
    const hot = /budget|dringend|sofort|eilig|ausfall|zahlung|bis ende/i.test(data), cold = /spam|gewinnspiel|casino|werbung/i.test(data);
    const label = cold ? labels[labels.length - 1] : hot ? labels[0] : labels[Math.min(1, labels.length - 1)];
    answer = JSON.stringify({ label, reason: `Fake-Einschätzung anhand der Daten (${data.length} Zeichen).` });
  }
} else if (/Entwurfstext/.test(prompt)) {
  answer = `Guten Tag,\n\nvielen Dank für Ihre Nachricht. Wir melden uns kurzfristig mit einem Vorschlag.\n\nFreundliche Grüße\nIhr Team`;
} else {
  answer = `Zusammenfassung (Fake): ${data.replace(/\s+/g, " ").slice(0, 120)}`;
}
out({ type: "system", subtype: "init", session_id: sid, model: "claude-fake-1", tools: [], cwd: process.cwd() });
out({ type: "stream_event", session_id: sid, event: { type: "message_start", message: { id: "msg_f" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } });
out({ type: "stream_event", session_id: sid, event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: answer } } });
out({ type: "assistant", session_id: sid, message: { id: "msg_f", content: [{ type: "text", text: answer }] } });
out({ type: "result", subtype: "success", is_error: false, result: answer, num_turns: 1, session_id: sid, usage: { input_tokens: 120, output_tokens: 40 }, modelUsage: { "claude-fake-1": {} } });
process.exit(0);
