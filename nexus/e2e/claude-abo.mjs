// E2E für „Claude über mein Abo“: node e2e/claude-abo.mjs [baseUrl] [screenshotDir]
// Voraussetzung: der Server läuft mit CLAUDE_BIN = simuliertes claude (versteht -p, stream-json, --resume, prüft den Token).
// Prüft: Einstellungsseite (Claude Code gefunden), falscher Token wird abgelehnt, Abo verbinden (Passwortfeld) + Test,
// Antwort im Claude-Kanal streamt live, Folgefrage nutzt --resume, Abbrechen, Neuer Chat, zweite Person ohne Abo bekommt Hinweis,
// Token wird nie im Klartext ausgeliefert, Trennen.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";

const browser = await chromium.launch();
const mk = async (theme = "dark") => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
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
const lastClaude = (page) => page.locator("[data-mid]").filter({ has: page.locator("text=KI") }).last();

// --- Person A: Server anlegen
const a = await mk();
await register(a, "abo" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Abo " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();

// --- Einstellungen → Claude über mein Abo
await a.getByTitle("Einstellungen").click();
await a.getByRole("dialog", { name: "Einstellungen" }).waitFor();
await a.locator("nav[aria-label=Bereiche] button", { hasText: "Claude über mein Abo" }).first().click();
await a.getByRole("heading", { name: "Claude über mein Abo" }).waitFor();
await a.getByText("Version 9.9.9").waitFor({ timeout: 10000 });
check(true, "Einstellungsseite zeigt: Claude Code gefunden");
const field = a.getByLabel("Abo-Token");
check(await field.getAttribute("type") === "password", "Token-Feld ist ein Passwortfeld");
await a.screenshot({ path: `${SHOTS}/abo-01-einstellungen-leer.png` });

await field.fill("sk-ant-api03-" + "y".repeat(40));
await a.getByRole("button", { name: "Verbinden", exact: true }).click();
await a.getByText("Das ist ein API-Key, kein Abo-Token").waitFor();
check(true, "API-Key statt Abo-Token wird verständlich abgelehnt");

await field.fill(TOKEN);
await a.getByRole("button", { name: "Verbinden", exact: true }).click();
await a.getByText("Alles bereit – Claude antwortet über dein Abo.").waitFor({ timeout: 15000 });
check(true, "Abo verbunden und Verbindungstest erfolgreich");
await a.getByText("sk-ant-…Ab12").waitFor();
check(true, "Nur die letzten 4 Zeichen des Tokens werden angezeigt");
const st = await a.evaluate(async () => (await fetch("/api/me/claude-abo")).text());
check(!st.includes("xxxxxxxx") && !st.includes("sk-ant-oat01"), "API liefert den Token nie im Klartext aus");
await a.screenshot({ path: `${SHOTS}/abo-02-einstellungen-verbunden.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.waitForTimeout(300);
await a.screenshot({ path: `${SHOTS}/abo-03-einstellungen-hell.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
await a.keyboard.press("Escape");

// --- Claude-Kanal: Antwort streamt live
await a.getByText("claude", { exact: true }).first().click();
await a.getByText("Willkommen in #claude!").waitFor();
await a.locator("textarea").fill("Hallo Claude, nutze bitte ein Werkzeug");
await a.keyboard.press("Enter");
await a.getByText(/Claude (denkt nach|nutzt|schreibt) …/).first().waitFor({ timeout: 10000 });
check(true, "Live-Status „Claude denkt …“ erscheint");
const msg = lastClaude(a);
await a.waitForFunction(() => /Antwort Nummer 1/.test(document.body.innerText), null, { timeout: 15000 });
await a.getByText("über das Claude-Abo von").first().waitFor({ timeout: 15000 });
const t1 = await msg.innerText();
check(/Antwort Nummer 1/.test(t1) && /MCP-Werkzeuge: \d+/.test(t1), "Antwort gestreamt, Nexus-MCP-Werkzeuge erreichbar", t1);
const sid1 = (t1.match(/Sitzung (\w+)/) ?? [])[1];
await a.screenshot({ path: `${SHOTS}/abo-04-claude-kanal.png` });

// --- Folgefrage nutzt --resume (gleiche Sitzung, erinnert sich)
await a.locator("textarea").fill("Und noch eine Folgefrage");
await a.keyboard.press("Enter");
await a.locator("[data-mid]", { hasText: "Antwort Nummer 2" }).filter({ hasText: "über das Claude-Abo von" }).waitFor({ timeout: 15000 });
const t2 = await a.locator("[data-mid]", { hasText: "Antwort Nummer 2" }).last().innerText();
check(t2.includes(`Sitzung ${sid1}`) && /erinnere mich an 1 frühere/.test(t2), "Folgefrage setzt die Sitzung fort (--resume)", t2);

// --- Abbrechen
await a.locator("textarea").fill("Antworte bitte ganz langsam");
await a.keyboard.press("Enter");
await a.getByRole("button", { name: "Abbrechen" }).first().waitFor({ timeout: 10000 });
await a.waitForFunction(() => /langsam weiter/.test(document.body.innerText), null, { timeout: 10000 });
check(await a.getByRole("button", { name: "Abbrechen" }).count() > 0, "Antwort erscheint live, während Claude noch schreibt (Streaming)");
await a.screenshot({ path: `${SHOTS}/abo-05-streaming.png` });
await a.getByRole("button", { name: "Abbrechen" }).first().click();
await a.getByText("Abgebrochen", { exact: true }).first().waitFor({ timeout: 10000 });
check(true, "Laufende Antwort lässt sich abbrechen");

// --- Neuer Chat
await a.getByRole("button", { name: "Neuer Chat mit Claude" }).click();
await a.getByText(/Neuer Chat mit Claude – gestartet von/).waitFor();
await a.locator("textarea").fill("Neuer Anfang");
await a.keyboard.press("Enter");
await a.waitForFunction(() => /Antwort Nummer 1 in Sitzung/.test([...document.querySelectorAll("[data-mid]")].pop()?.textContent ?? ""), null, { timeout: 15000 });
const t3 = await lastClaude(a).innerText();
check(!t3.includes(`Sitzung ${sid1}`) && !t3.includes("(mit Verlauf)"), "Neuer Chat beginnt eine neue Sitzung ohne alten Verlauf", t3);

// --- Person B ohne Abo bekommt den Hinweis
const invite = await a.evaluate(async () => {
  const gs = await (await fetch("/api/guilds")).json();
  const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return (await r.json()).code;
});
const b = await mk("light");
await register(b, "ohne" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
await b.getByText("claude", { exact: true }).first().click();
await b.getByText("Willkommen in #claude!").waitFor();
await b.waitForTimeout(500);
await b.locator("textarea").fill("Hallo Claude?");
await b.keyboard.press("Enter");
await b.getByRole("button", { name: "Claude über mein Abo einrichten" }).waitFor({ timeout: 15000 }).catch(async (e) => { await b.screenshot({ path: `${SHOTS}/abo-fehler-b.png` }); throw e; });
check(true, "Person ohne Abo bekommt freundlichen Hinweis mit Knopf");
await b.screenshot({ path: `${SHOTS}/abo-06-hinweis-ohne-abo.png` });
await b.getByRole("button", { name: "Claude über mein Abo einrichten" }).click();
await b.getByRole("heading", { name: "Claude über mein Abo" }).waitFor();
check(true, "Knopf öffnet direkt die Einstellungsseite");
await b.keyboard.press("Escape");
// A sieht den Hinweis-Knopf nicht (gilt nur für B)
await a.waitForTimeout(800);
check(await a.getByRole("button", { name: "Claude über mein Abo einrichten" }).count() === 0, "Hinweis-Knopf nur für die betroffene Person");

// --- Trennen
await a.getByTitle("Einstellungen").click();
await a.locator("nav[aria-label=Bereiche] button", { hasText: "Claude über mein Abo" }).first().click();
await a.getByRole("button", { name: "Trennen" }).click();
await a.getByRole("button", { name: "Trennen" }).last().click();
await a.getByLabel("Abo-Token").waitFor({ timeout: 10000 });
const st2 = await a.evaluate(async () => (await fetch("/api/me/claude-abo")).json());
check(st2.account === null, "Trennen löscht den Token");

await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
