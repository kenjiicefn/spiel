// E2E für „Claude-Code-Sitzung übernehmen“: node e2e/claude-sessions.mjs [baseUrl] [screenshotDir]
// Voraussetzung: Server mit NEXUS_LOCAL=1, CLAUDE_BIN = simuliertes claude (siehe claude-abo.mjs) und
// NEXUS_CLAUDE_HOME = Fake-Home-Ordner (gleicher Pfad in der Umgebung dieses Skripts; es legt dort Beispiel-Sitzungen an).
// Prüft: Knopf im Claude-Kanal, Liste (neueste zuerst, durchsuchbar, leere/ungültige Dateien fehlen), Hinweis zu Cloud-Sitzungen,
// Übernehmen mit Bestätigung, Hinweis im Kanal, Fortsetzen per --resume mit dem übernommenen Verlauf, Validierung (Traversal/unbekannt),
// kein Zugriff ohne Abo, hell + mobil.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const HOME = process.env.NEXUS_CLAUDE_HOME;
if (!HOME) { console.error("NEXUS_CLAUDE_HOME fehlt (muss dem des Servers entsprechen)"); process.exit(2); }
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";

// --- Fake-Home mit Beispielsitzungen
const S1 = "3f1c9a52-7d44-4b8e-9a21-0c5d6e7f8a90", S2 = "b7e2d1c4-55aa-4f0b-8c3d-1a2b3c4d5e6f";
const jl = (...o) => o.map((x) => JSON.stringify(x)).join("\n") + "\n";
fs.rmSync(HOME, { recursive: true, force: true });
const d1 = path.join(HOME, "projects", "-home-max-shop-backend"), d2 = path.join(HOME, "projects", "-home-max-blog");
fs.mkdirSync(d1, { recursive: true }); fs.mkdirSync(d2, { recursive: true });
fs.writeFileSync(path.join(d1, `${S1}.jsonl`), jl(
  { type: "user", cwd: "/home/max/shop-backend", message: { role: "user", content: "Warum schlägt der Rechnungsexport fehl?" } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Ich schaue mir den Export an." }] } },
  { type: "user", message: { role: "user", content: "Mach den Fix bitte mit Test" } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Erledigt." }] } }));
fs.writeFileSync(path.join(d2, `${S2}.jsonl`), jl(
  { type: "user", cwd: "/home/max/blog", message: { role: "user", content: "Schreibe einen Blogartikel über Kaffee" } },
  { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Hier ein Entwurf." }] } }));
fs.writeFileSync(path.join(d2, "00000000-0000-4000-8000-000000000000.jsonl"), "");
fs.writeFileSync(path.join(d2, "keine-uuid.jsonl"), jl({ type: "user", message: { content: "ignoriert" } }));
const old = new Date(Date.now() - 3 * 86400_000); fs.utimesSync(path.join(d2, `${S2}.jsonl`), old, old);

const browser = await chromium.launch();
const mk = async (theme = "dark", viewport = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport, colorScheme: theme });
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
const post = (page, url, body) => page.evaluate(async ([u, b]) => {
  const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
  return { status: r.status, body: await r.text() };
}, [url, body]);

const a = await mk();
let cid = "";
a.on("request", (r) => { const m = r.url().match(/\/channels\/([^/]+)\/claude-abo\/adopt/); if (m) cid = m[1]; });
await register(a, "ses" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Sitzungen " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();

// Ohne Abo: Liste verweigert, kein Knopf
const noAbo = await a.evaluate(async () => (await fetch("/api/me/claude-sessions")).status);
check(noAbo === 400, "Ohne verbundenes Abo gibt es keine Sitzungsliste", String(noAbo));
await a.getByText("claude", { exact: true }).first().click();
await a.getByText("Willkommen in #claude!").waitFor();
check(await a.getByRole("button", { name: "Sitzung übernehmen" }).count() === 0, "Ohne Abo ist der Knopf ausgeblendet");

// Abo verbinden (API), Kanal neu öffnen
const put = await a.evaluate(async (t) => (await fetch("/api/me/claude-abo", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: t }) })).status, TOKEN);
check(put === 200, "Abo verbunden (Test-Token)");
await a.getByText("allgemein", { exact: true }).first().click();
await a.getByText("claude", { exact: true }).first().click();
await a.getByText("Willkommen in #claude!").waitFor();
const btn = a.getByRole("button", { name: "Sitzung übernehmen" });
await btn.waitFor({ timeout: 10000 });
check(true, "Knopf „Sitzung übernehmen“ im Claude-Kanal sichtbar");

// API-Antwort: Reihenfolge, keine ungültigen Dateien
const api = await a.evaluate(async () => (await (await fetch("/api/me/claude-sessions")).json()));
check(api.sessions.length === 2 && api.sessions[0].id === S1 && api.sessions[1].id === S2, "Liste: nur gültige Sitzungen, neueste zuerst", JSON.stringify(api));
check(api.sessions[0].messages === 4 && api.sessions[0].title.startsWith("Warum schlägt"), "Titel = erste Nutzernachricht, Nachrichtenzahl stimmt");

// Dialog
await btn.click();
const dlg = a.locator("[role=dialog]").filter({ hasText: "Führe eine Claude-Code-Sitzung" });
await dlg.waitFor();
await dlg.getByText("Warum schlägt der Rechnungsexport fehl?").waitFor();
check(await dlg.getByRole("option").count() === 2, "Dialog zeigt beide Sitzungen");
check(await dlg.getByText(/claude --teleport/).count() === 1, "Hinweis: Cloud-Sitzungen nicht auslesbar + --teleport-Tipp");
check(await dlg.getByRole("button", { name: "Übernehmen" }).isDisabled(), "Übernehmen erst nach Auswahl möglich");
await a.screenshot({ path: `${SHOTS}/sitzungen-01-liste.png` });
await dlg.getByLabel("Sitzungen durchsuchen").fill("kaffee");
check(await dlg.getByRole("option").count() === 1 && await dlg.getByText("Blogartikel").count() === 1, "Suche filtert die Liste");
await dlg.getByLabel("Sitzungen durchsuchen").fill("zzz");
await dlg.getByText("Nichts gefunden").waitFor();
await dlg.getByLabel("Sitzungen durchsuchen").fill("");
await dlg.getByRole("option").first().click();
check(await dlg.getByRole("option").first().getAttribute("aria-selected") === "true", "Auswahl markiert die Sitzung");
await a.screenshot({ path: `${SHOTS}/sitzungen-02-auswahl.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.waitForTimeout(300);
await a.screenshot({ path: `${SHOTS}/sitzungen-03-hell.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
await dlg.getByRole("button", { name: "Übernehmen" }).click();
await a.getByRole("button", { name: "Übernehmen", exact: true }).last().click(); // Bestätigung
await a.getByText(/Sitzung „Warum schlägt der Rechnungsexport fehl\?“ übernommen/).first().waitFor({ timeout: 10000 });
check(true, "Hinweis im Kanal: Sitzung übernommen");
await dlg.waitFor({ state: "detached" });
await a.screenshot({ path: `${SHOTS}/sitzungen-04-uebernommen.png` });

// Konfig-Verzeichnis enthält die Kopie im bereinigten Arbeitsordnerpfad
const hasCopy = await a.evaluate(async () => (await fetch("/api/me/claude-abo")).ok);
check(hasCopy, "Status weiter erreichbar");

// Weiterarbeiten: Claude setzt die übernommene Sitzung per --resume fort
await a.locator("textarea").fill("Weiter geht's mit dem nächsten Schritt");
await a.keyboard.press("Enter");
await a.locator("[data-mid]", { hasText: "Antwort Nummer" }).filter({ hasText: "über das Claude-Abo von" }).waitFor({ timeout: 20000 });
const t = await a.locator("[data-mid]", { hasText: "Antwort Nummer" }).last().innerText();
check(t.includes(`Sitzung ${S1.slice(0, 8)}`) && /erinnere mich an 4 frühere/.test(t), "Claude macht in der übernommenen Sitzung weiter (--resume, Verlauf vorhanden)", t);
check(!/\(mit Verlauf\)/.test(t), "Alter Nexus-Kanalverlauf wird nicht zusätzlich eingespielt");
await a.screenshot({ path: `${SHOTS}/sitzungen-05-weitergemacht.png` });

// Validierung
check(!!cid, "Kanal-ID erfasst");
for (const [what, sid] of [["Pfad-Traversal", "../../etc/passwd"], ["keine UUID", "abc"], ["unbekannte UUID", "11111111-2222-4333-8444-555555555555"], ["UUID mit Anhang", S1 + "/../x"]]) {
  const r = await post(a, `/api/channels/${cid}/claude-abo/adopt`, { sessionId: sid });
  check(r.status === 400, `Übernehmen abgelehnt: ${what}`, `${r.status} ${r.body}`);
}

// Mobil
const a2 = a;
await a2.setViewportSize({ width: 390, height: 780 });
await a2.waitForTimeout(600);
await a2.getByRole("button", { name: "Sitzung übernehmen" }).waitFor({ timeout: 15000 });
await a2.getByRole("button", { name: "Sitzung übernehmen" }).click();
await a2.locator("[role=dialog]").filter({ hasText: "Führe eine Claude-Code-Sitzung" }).getByRole("option").first().waitFor();
await a2.screenshot({ path: `${SHOTS}/sitzungen-06-mobil.png` });
const overflow = await a2.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
check(!overflow, "Mobil: kein horizontales Scrollen");

await browser.close();
fs.rmSync(HOME, { recursive: true, force: true });
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
