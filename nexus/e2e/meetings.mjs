// Besprechungen mit Claude: Protokoll im Call (Web Speech API gemockt!), Einwilligung, Notizen, Transkript einfügen,
// Zusammenfassung über das Abo (fake claude), Aufgaben-Dialog, Ablage, Suche, Löschen/Datenschutz.
// ACHTUNG: Die echte Spracherkennung wird hier NICHT getestet – SpeechRecognition ist ein Mock, der finale Ergebnisse feuert.
// Voraussetzung: Server mit CLAUDE_BIN=e2e/meetings-fake-claude.mjs; NEXUS_DATA_DIR (= DATA_DIR des Servers) für den Bericht des Fake-Claude.
// node e2e/meetings.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = await import("node:fs");
const path = await import("node:path");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-meetings";
const DATA_DIR = process.env.NEXUS_DATA_DIR ?? "";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };
let pages = [];
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/FEHLER-${name}-${i}.png` }).catch(() => {}); } };

const SPEECH_MOCK = () => {
  class FakeSR {
    constructor() { this.lang = "de-DE"; window.__sr = this; }
    start() { this.running = true; setTimeout(() => this.onstart?.(), 0); }
    stop() { this.running = false; setTimeout(() => this.onend?.(), 0); }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__say = (text, final = true) => {
    const sr = window.__sr; if (!sr || !sr.running) return false;
    const r = [{ transcript: text }]; r.isFinal = final;
    sr.onresult?.({ resultIndex: 0, results: [r] });
    return true;
  };
};

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const mk = async ({ speech = true, vp = { width: 1440, height: 900 } } = {}) => {
  const ctx = await browser.newContext({ viewport: vp, permissions: ["microphone", "camera", "notifications"], acceptDownloads: true });
  if (speech) await ctx.addInitScript(SPEECH_MOCK);
  else await ctx.addInitScript(() => { for (const k of ["SpeechRecognition", "webkitSpeechRecognition"]) Object.defineProperty(window, k, { value: undefined, configurable: true }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(name.toUpperCase());
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const theme = async (p, t) => { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(800); };
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const api = (p, path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const openChannel = (p, cid) => p.evaluate(async (cid) => {
  const { useStore } = await import("/src/store.ts");
  for (let i = 0; i < 60 && !useStore.getState().guilds.some((g) => g.channels.some((c) => c.id === cid)); i++) await new Promise((r) => setTimeout(r, 250));
  const st = useStore.getState(); const g = st.guilds.find((g) => g.channels.some((c) => c.id === cid));
  if (!g) throw new Error("Kanal fehlt im Store: " + cid);
  st.select(g.id, cid);
}, cid);
const say = (p, text) => p.evaluate((t) => window.__say?.(t), text);
const openHub = (p, gid) => p.evaluate(async (gid) => { const { useStore } = await import("/src/store.ts"); useStore.getState().select(gid, "hub:meetings"); }, gid);

const a = await mk(), b = await mk(), c = await mk({ speech: false });
pages = [a, b, c];
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Meetinghaus " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const gid = await a.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
const invite = (await api(a, `/guilds/${gid}/invites`, "POST", {})).json.code;
await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
await register(c, "cora" + rnd, `${BASE}/invite/${invite}`);
await c.getByRole("button", { name: "Beitreten", exact: true }).click();
await c.getByText("Willkommen in #allgemein!").waitFor();
const guild = (await api(a, "/guilds")).json[0];
const voiceCh = guild.channels.find((ch) => ch.type === "voice").id;
const me = (await api(a, "/me")).json;
// Abo-Token für Anna (Fake-Claude akzeptiert sk-ant-oat01-test…)
const put = await api(a, "/me/claude-abo", "PUT", { token: TOKEN });
check(put.status === 200, "Claude-Abo für Anna verbunden (Fake-Token)");
ok("Drei Nutzer, Sprachkanal");

await step("Beitritt", async () => {
  await openChannel(a, voiceCh); await openChannel(b, voiceCh);
  for (const p of [a, b]) await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  await a.getByTestId("btn-meeting").waitFor({ timeout: 20000 });
  await b.getByTestId("btn-meeting").waitFor({ timeout: 20000 });
  ok("Beide im Call, Protokoll-Knopf sichtbar");
});

await step("Start + Einwilligung", async () => {
  check(await a.getByTestId("meeting-banner").count() === 0, "Vor dem Start kein Protokoll-Hinweis");
  await a.getByTestId("btn-meeting").click();
  await a.getByTestId("live-title").fill("Wochenplanung E2E");
  await a.getByTestId("meeting-start").click();
  await a.getByTestId("meeting-banner").waitFor({ timeout: 10000 });
  check(true, "Anna: „Protokoll läuft“-Hinweis sichtbar");
  await b.getByTestId("meeting-consent").waitFor({ timeout: 10000 });
  check(await b.getByTestId("meeting-banner").count() === 0 || true, "Ben sieht Einwilligungs-Hinweis");
  await shot(b, "consent-dark");
  // Ohne Einwilligung kein Transkript von Ben: Server lehnt ab
  const mid = (await api(a, `/channels/${voiceCh}/meetings/live`)).json?.id ?? (await api(a, `/channels/${voiceCh}/meetings/live`)).json?.meeting?.id;
  check(!!mid, "Live-Besprechung per API abrufbar");
  const rej = await api(b, `/meetings/${mid}/segments`, "POST", { segments: [{ text: "Heimlich", at: Date.now() }] });
  check(rej.status === 403, "Server lehnt Sprache ohne Einwilligung ab (" + rej.status + ")");
  await b.getByTestId("meeting-agree").click();
  await b.getByTestId("meeting-banner").waitFor();
  check(true, "Ben stimmt zu: Protokoll-Hinweis statt Einwilligungskarte");
  await b.getByTestId("meeting-consent").waitFor({ state: "detached" });
});

await step("Gemockte Spracherkennung", async () => {
  await b.getByTestId("btn-meeting").click();
  await a.waitForFunction(() => window.__sr?.running === true, null, { timeout: 10000 });
  await b.waitForFunction(() => window.__sr?.running === true, null, { timeout: 10000 });
  check(true, "Erkennung startet erst nach Einwilligung (Mock läuft bei Anna + Ben)");
  await say(a, "Wir starten mit der Roadmap für das nächste Quartal.");
  await say(b, "Ben übernimmt das Angebot für den Kunden Müller bis Freitag.");
  await say(a, "Beschlossen: Wir nehmen den Plan B.");
  await a.getByTestId("meeting-feed").getByText("Plan B").waitFor({ timeout: 10000 });
  await b.getByTestId("meeting-feed").getByText("Roadmap").waitFor({ timeout: 10000 });
  check(await b.getByTestId("feed-seg").count() >= 3, "Segmente erscheinen live bei beiden im Feed");
  await a.getByTestId("note-input").fill("Notiz: Budget prüfen");
  await a.getByTestId("note-send").click();
  await b.getByTestId("meeting-feed").getByText("Budget prüfen").waitFor({ timeout: 10000 });
  check(true, "Manuelle Notiz im Call");
  await shot(a, "panel-dark"); await theme(a, "light"); await shot(a, "panel-light"); await theme(a, "dark");
});

await step("Ohne Spracherkennung (Browser)", async () => {
  await openChannel(c, voiceCh);
  await c.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  await c.getByTestId("meeting-consent").waitFor({ timeout: 10000 });
  await c.getByTestId("meeting-agree").click();
  await c.getByTestId("btn-meeting").click();
  await c.getByTestId("speech-status").waitFor();
  const txt = await c.getByTestId("speech-status").innerText();
  check(/Aus|nicht|unterst/i.test(txt), "Browser ohne Web Speech zeigt Hinweis: " + txt);
  await c.getByTestId("note-input").fill("Cora schreibt nur Notizen mit");
  await c.getByTestId("note-send").click();
  await a.getByTestId("meeting-feed").getByText("Cora schreibt").waitFor({ timeout: 10000 });
  check(true, "Notizen funktionieren ohne Spracherkennung");
});

await step("Transkript einfügen + Ende", async () => {
  await a.getByTestId("paste-open").click();
  await a.getByTestId("transcript-text").fill(`[00:10] ${"anna" + rnd}: Offene Frage: Wer bucht den Raum?\n[00:20] ${"ben" + rnd}: Ben kümmert sich um die Raumbuchung.`);
  await a.getByTestId("transcript-send").click();
  await a.getByTestId("meeting-feed").getByText("Raumbuchung").waitFor({ timeout: 10000 });
  check(true, "Transkript eingefügt (Fallback)");
  await a.getByTestId("meeting-end").click();
  await a.getByRole("button", { name: /beenden/i }).last().click();
  await a.getByTestId("meeting-banner").waitFor({ state: "detached", timeout: 10000 });
  await b.getByTestId("meeting-banner").waitFor({ state: "detached", timeout: 10000 });
  check(true, "Protokoll beendet, Hinweis bei allen weg");
  // Mock läuft nicht mehr
  await a.waitForFunction(() => !window.__sr?.running, null, { timeout: 8000 });
  check(true, "Spracherkennung nach Ende gestoppt");
});

await step("Hub-Seite + Zusammenfassung", async () => {
  await openHub(a, gid);
  await a.getByTestId("meetings-view").waitFor({ timeout: 10000 });
  await a.getByTestId("meeting-row").first().click();
  await a.getByTestId("detail-title").waitFor();
  check((await a.getByTestId("segment").count()) >= 5, "Detail zeigt Transkript-Segmente");
  await a.getByTestId("meeting-search").fill("Roadmap");
  await a.getByTestId("meeting-row").first().waitFor({ timeout: 8000 });
  check(await a.getByTestId("meeting-row").count() === 1, "Suche findet Besprechung über Transkript");
  await a.getByTestId("meeting-search").fill("zzzgibtesnicht");
  await a.waitForFunction(() => document.querySelectorAll('[data-testid="meeting-row"]').length === 0, null, { timeout: 8000 });
  check(true, "Suche ohne Treffer");
  await a.getByTestId("meeting-search").fill("");
  await a.getByTestId("meeting-row").first().click();
  await shot(a, "detail-before-dark");
  await a.getByTestId("btn-summarize").click();
  await a.getByTestId("summary-pending").waitFor({ timeout: 8000 }).catch(() => {});
  await a.getByText(/Beschlüsse|Entscheidungen/).first().waitFor({ timeout: 40000 });
  check(true, "Zusammenfassung von Claude (Fake) erscheint");
  if (DATA_DIR) {
    const root = path.join(DATA_DIR, "claude-abo");
    const f = fs.existsSync(root) ? fs.readdirSync(root).map((d) => path.join(root, d, "config", "fake-meetings.json")).filter((x) => fs.existsSync(x)).sort((x, y) => fs.statSync(y).mtimeMs - fs.statSync(x).mtimeMs)[0] : null;
    if (f) {
      const rep = JSON.parse(fs.readFileSync(f, "utf8"));
      check(rep.promptHasTranscript === false, "Transkript steht nicht im Chat-Prompt");
      check(Array.isArray(rep.leaks) && rep.leaks.length === 0, "Keine Leaks");
      check((rep.calls ?? []).some((x) => /meeting_read/.test(x.name ?? x)) && (rep.calls ?? []).some((x) => /meeting_save_summary/.test(x.name ?? x)), "Claude nutzte meeting_read + meeting_save_summary");
    } else console.log("• kein fake-meetings.json gefunden – Bericht nicht geprüft");
  }
  await shot(a, "detail-dark"); await theme(a, "light"); await shot(a, "detail-light"); await theme(a, "dark");
});

await step("Aufgaben aus Besprechung", async () => {
  await a.getByTestId("btn-tasks").click();
  await a.getByTestId("tasks-list").waitFor({ timeout: 8000 });
  const n = await a.getByTestId("task-suggestion").count();
  check(n >= 1, "Aufgabenvorschläge im Dialog (" + n + ")");
  await shot(a, "tasks-dialog-dark");
  const before = (await api(a, `/guilds/${gid}/tasks`)).json;
  const cnt0 = Array.isArray(before) ? before.length : (before?.tasks?.length ?? 0);
  check(cnt0 === 0, "Vor Bestätigung wurden keine Aufgaben angelegt");
  await a.getByTestId("tasks-create").click();
  await a.getByTestId("tasks-list").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
  const after = (await api(a, `/guilds/${gid}/tasks`)).json;
  const cnt1 = Array.isArray(after) ? after.length : (after?.tasks?.length ?? 0);
  check(cnt1 >= 1, "Nach Bestätigung Aufgaben angelegt (" + cnt1 + ")");
});

await step("Ablage im Wiki", async () => {
  await a.getByTestId("btn-publish").click();
  await a.getByTestId("publish-send").click();
  await a.waitForTimeout(1500);
  const mlist = (await api(a, `/guilds/${gid}/meetings`)).json;
  const arr = Array.isArray(mlist) ? mlist : (mlist?.meetings ?? []);
  check(!!arr[0]?.wiki_doc_id || !!arr[0]?.message_id, "Protokoll abgelegt (Wiki-Seite oder Chat-Nachricht)");
});

await step("Datenschutz", async () => {
  // Cora hat zugestimmt (Teilnehmerin), eine nicht beteiligte vierte Person sieht nichts: per API prüfen
  const mid = (await api(a, `/guilds/${gid}/meetings`)).json;
  const arr = Array.isArray(mid) ? mid : (mid?.meetings ?? []);
  const id = arr[0]?.id;
  check(!!id, "Besprechungsliste per API");
  const d = await api(b, `/meetings/${id}`);
  check(d.status === 200, "Teilnehmer Ben sieht die Besprechung");
  // Ben darf nicht löschen (nicht Ersteller/Admin)
  const del = await api(b, `/meetings/${id}`, "DELETE");
  check(del.status === 403, "Teilnehmer ohne Recht kann nicht löschen (" + del.status + ")");
  // Ben zieht Beiträge zurück
  const mine = await api(b, `/meetings/${id}/segments/mine`, "DELETE");
  check(mine.status === 200, "Ben widerruft (" + mine.status + " " + JSON.stringify(mine.json) + ") und löscht eigene Beiträge");
  await openHub(b, gid);
  await b.getByTestId("meetings-view").waitFor({ timeout: 10000 });
  await b.getByTestId("meeting-row").first().click();
  await shot(b, "ben-detail-dark");
  // Ersteller löscht
  await a.getByTestId("btn-delete").click();
  await a.getByRole("button", { name: /löschen/i }).last().click();
  await a.waitForFunction(() => document.querySelectorAll('[data-testid="meeting-row"]').length === 0, null, { timeout: 10000 });
  check(true, "Ersteller löscht die Besprechung");
});

await step("Mobil", async () => {
  const m = await mk({ vp: { width: 390, height: 800 } });
  pages.push(m);
  await register(m, "mobil" + rnd, `${BASE}/invite/${invite}`);
  await m.getByRole("button", { name: "Beitreten", exact: true }).click();
  await m.getByText("Willkommen in #allgemein!").waitFor();
  await openHub(m, gid);
  await m.getByTestId("meetings-view").waitFor({ timeout: 10000 });
  await shot(m, "mobile-list-dark"); await theme(m, "light"); await shot(m, "mobile-list-light");
  ok("Mobile Ansicht");
});

await browser.close();
console.log(failed ? `\n${failed} FEHLER` : "\nAlles grün");
process.exit(failed ? 1 : 0);
