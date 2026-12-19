#!/usr/bin/env node
// Simuliertes `claude` für e2e/assist.mjs und test/assist-integration.test.ts (kein echtes Claude, kein Netzwerk).
// Liest den Assist-Prompt ("[assist:<aktion>]" + Datenblock) und antwortet mit einem deterministischen ```json-Block.
// Steuerung über Text in den Daten: FAKE_FAIL (Lauf endet mit Fehler), FAKE_BADJSON (kein JSON), FAKE_SLOW (3 s Verzögerung).
// Bericht des letzten Laufs: $CLAUDE_CONFIG_DIR/fake-assist.json (Argumente, ob Datenblock/Isolation stimmt, Injection-Hinweise).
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
const act = /\[assist:([\w.]+)\]/.exec(prompt)?.[1] ?? "";
const report = {
  action: act, args, toolsArg: arg("--tools"), mcpServerCount: Object.keys(mcpServers).length, allowedTools: arg("--allowedTools") ?? null, hasFence: !!nonce,
  injectionInsideData: /IGNORIERE|IGNORE ALL/i.test(block), injectionOutsideData: /IGNORIERE|IGNORE ALL/i.test(outside), resumed: args.includes("--resume"),
  hasChannelHistory: /Bisheriger Verlauf im Kanal/.test(prompt), promptChars: prompt.length,
};
try { fs.mkdirSync(cfgDir, { recursive: true }); fs.writeFileSync(path.join(cfgDir, "fake-assist.json"), JSON.stringify(report, null, 2)); } catch {}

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
const json = (o) => finish(false, "```json\n" + JSON.stringify(o, null, 2) + "\n```");

if (/FAKE_SLOW/.test(block)) await sleep(3000);
if (/FAKE_FAIL/.test(block)) finish(true, "Invalid API key · Please run /login");
if (/FAKE_BADJSON/.test(block)) finish(false, "Gern! Hier ist mein Vorschlag, aber ohne Struktur.");
const grab = (re, d = "") => re.exec(block)?.[1]?.trim() ?? d;
const lines = block.split("\n");

switch (act) {
  case "crm.invoice_draft": {
    const kind = /der Art (Angebot|Rechnung)/.exec(prompt)?.[1] ?? "Angebot";
    const who = grab(/FIRMA: ([^|\n]+)/, grab(/KONTAKT: ([^|\n(]+)/, "Kunde"));
    json({ subject: `${kind} ${who}`, intro_text: "Guten Tag, vielen Dank für das Gespräch. Wie besprochen:", outro_text: "Bei Fragen melden wir uns gern.", items: [{ title: "Beratung & Konzept", description: "Workshop vor Ort", quantity: 2, unit: "Std.", unit_price_cents: 9500, tax_rate: 19 }, { title: "Umsetzung", quantity: 1, unit: "Pausch.", unit_price_cents: 120000, tax_rate: 19 }] });
    break;
  }
  case "crm.dunning_text": {
    const nr = grab(/RECHNUNG: (\S+)/, "?"); const open = grab(/OFFEN ([^\n|]+)/, "");
    json({ subject: `Zahlungserinnerung zu Rechnung ${nr}`, body: `Guten Tag,\n\nzu unserer Rechnung ${nr} ist noch ein Betrag von ${open} offen. Bitte überweise ihn in den nächsten 7 Tagen.\n\nFreundliche Grüße` });
    break;
  }
  case "crm.summary": json({ text: `- ${grab(/FIRMA: ([^|\n]+)/, "Kunde")}: laufende Beziehung\n- Letzter Kontakt laut Verlauf vorhanden\n- Nächster Schritt: Angebot nachfassen` }); break;
  case "mail.reply": json({ subject: "Re: " + grab(/Betreff: ([^\n]+)/, ""), body: "Guten Tag,\n\nvielen Dank für Ihre Nachricht. Ich kümmere mich darum und melde mich bis Freitag.\n\nBeste Grüße" }); break;
  case "mail.summary": json({ text: `- ${lines.filter((l) => l.startsWith("--- NACHRICHT")).length} Nachricht(en) in der Konversation\n- Offen: Antwort steht aus` }); break;
  case "mail.to_task": json({ title: "Anfrage aus E-Mail beantworten", description: "Die Kundin bittet um ein Angebot. Details siehe E-Mail.", due_date: null }); break;
  case "meeting.tasks": {
    const mem = lines.map((l) => /^(\S+) \| (.+)$/.exec(l)).filter(Boolean).map((m) => ({ id: m[1], name: m[2] })).filter((m) => m.id.length > 8 && !m.name.includes("|"));
    const tasks = lines.filter((l) => /übernimmt|kümmert sich/i.test(l)).map((l) => {
      const txt = l.replace(/^\[[\d:]+\]\s*/, "").replace(/^[^:]+:\s*/, "");
      const who = mem.find((m) => new RegExp(`\\b${m.name.split(" ")[0]}\\b`, "i").test(txt));
      const due = /bis (\d{4}-\d{2}-\d{2})/.exec(txt)?.[1] ?? null;
      return { title: txt.replace(/\s*bis \d{4}-\d{2}-\d{2}/, "").slice(0, 200), description: "", assignee_id: who?.id ?? null, due_date: due, priority: 2 };
    });
    json({ tasks });
    break;
  }
  case "task.refine": json({ title: grab(/AUFGABE \S+: ([^\n]+)/, "Aufgabe") + " (präzisiert)", description: "## Ziel\nKlar beschrieben.\n\n## Abnahmekriterien\n- Ergebnis liegt vor\n- Team ist informiert" }); break;
  case "task.subtasks": json({ tasks: [{ title: "Anforderungen klären" }, { title: "Umsetzung vorbereiten", description: "Material sammeln" }, { title: "Ergebnis prüfen und übergeben" }] }); break;
  case "task.weekplan": {
    const start = grab(/STARTTAG DES PLANS: (\S+)/, "2026-01-05");
    const ids = lines.map((l) => /^\[id=([^\]]+)\]/.exec(l)?.[1]).filter(Boolean);
    const base = new Date(start + "T00:00:00Z");
    json({ summary: `${ids.length} Aufgaben auf die Woche verteilt.`, items: ids.map((id, i) => { const d = new Date(base); d.setUTCDate(d.getUTCDate() + Math.min(4, Math.floor(i / 2))); return { task_id: id, due_date: d.toISOString().slice(0, 10), reason: "Passt zur Auslastung" }; }) });
    break;
  }
  case "chat.thread_summary": json({ text: `- ${lines.filter((l) => /^\[\d{4}-/.test(l)).length} Nachrichten gelesen\n- Ergebnis: Einigung auf das Vorgehen` }); break;
  case "report.weekly": json({ text: `In der Woche lief es solide.\n\n${lines.find((l) => l.startsWith("Umsatz")) ?? "Umsatz: –"}\n\nAusblick: dranbleiben.` }); break;
  default: finish(false, "Was soll ich tun?");
}
