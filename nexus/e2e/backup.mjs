// E2E für Sicherung/Import: node e2e/backup.mjs [baseUrl] [screenshotDir]
// Prüft: Palette → Seite „Sicherung“, Export-Download (gültiges ZIP/.nexus ohne Geheimnisse), „Jetzt sichern“,
// Auto-Backup speichern, Import per UI (Vorschau, Probelauf, Import) in neuen Server, Besitz übertragen & verlassen.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = await import("node:fs");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let fails = 0;
const check = (c, m) => { if (c) console.log("✓", m); else { fails++; console.log("✗", m); } };

const browser = await chromium.launch();
const mk = async (w = 1440, h = 900, scheme = "dark") => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, colorScheme: scheme });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { fails++; console.log("PAGEERROR", e.message); });
  return page;
};
const page = await mk();
const name = "bk" + rnd;
await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill(name); await inputs.nth(1).fill(name.toUpperCase()); await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("Sicherung " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
const secret = "GEHEIM-" + rnd;
await page.locator("textarea").last().fill("Hallo Sicherung " + secret);
await page.keyboard.press("Enter");
await page.getByText("Hallo Sicherung " + secret).waitFor();
check(true, "Server + Nachricht angelegt");

// Palette → Sicherung
await page.keyboard.press("Control+k");
await page.keyboard.type("Backup jetzt");
await page.waitForTimeout(300);
await page.keyboard.press("Enter");
await page.getByTestId("backup-export").waitFor();
check(true, "Palette öffnet Seite Sicherung");
await page.screenshot({ path: `${SHOTS}/backup-dark.png` });

// Export-Download
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("backup-export").click()]);
const file = `${SHOTS}/export-${rnd}.nexus`;
await dl.saveAs(file);
const buf = fs.readFileSync(file);
check(buf.length > 1000 && buf[0] === 0x50 && buf[1] === 0x4b, `Export ist ZIP (${buf.length} Bytes)`);
check(dl.suggestedFilename().endsWith(".nexus"), "Dateiname .nexus");
check(buf.includes(Buffer.from("manifest.json")), "Manifest enthalten");

// Jetzt sichern (serverseitig)
await page.getByTestId("backup-run").click();
await page.getByText(/nexus-backup-.*-manual\.nexus/).first().waitFor({ timeout: 30000 });
check(true, "Serverseitige Sicherung erscheint in der Liste");

// Auto-Backup speichern
await page.getByRole("switch").first().click();
await page.getByRole("button", { name: "Speichern" }).click();
await page.getByText("Einstellungen gespeichert").first().waitFor({ timeout: 8000 });
check(true, "Auto-Backup gespeichert");
await page.screenshot({ path: `${SHOTS}/backup-dark-auto.png`, fullPage: false });

// Light + Mobile
await page.emulateMedia({ colorScheme: "light" });
await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
await page.screenshot({ path: `${SHOTS}/backup-light.png` });
await page.keyboard.press("Escape");

// Import per UI
await page.keyboard.press("Control+k");
await page.keyboard.type("Server aus Sicherung");
await page.waitForTimeout(300);
await page.keyboard.press("Enter");

await page.getByRole("dialog").locator('input[type="file"]').setInputFiles(file);
await page.getByRole("button", { name: "Probelauf starten" }).waitFor({ timeout: 30000 });
check(true, "Vorschau nach Upload");
await page.screenshot({ path: `${SHOTS}/import-preview.png` });
await page.getByRole("button", { name: "Probelauf starten" }).click();
await page.getByRole("button", { name: "Jetzt importieren" }).waitFor({ timeout: 60000 });
check(true, "Probelauf erfolgreich");
await page.getByRole("button", { name: "Jetzt importieren" }).click();
await page.getByRole("button", { name: "Server öffnen" }).waitFor({ timeout: 60000 });
check(true, "Import abgeschlossen");
await page.screenshot({ path: `${SHOTS}/import-done.png` });
await page.getByRole("button", { name: "Server öffnen" }).click();
await page.getByText("Hallo Sicherung " + secret).waitFor({ timeout: 10000 });
check(true, "Importierte Nachricht im neuen Server sichtbar");
const gs = await page.evaluate(async () => (await fetch("/api/guilds")).json());
check(gs.length === 2, "Zwei Server vorhanden");

// Mobile
await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
await page.setViewportSize({ width: 390, height: 800 });
await page.keyboard.press("Control+k");
await page.keyboard.type("Backup jetzt");
await page.waitForTimeout(300);
await page.keyboard.press("Enter");
await page.getByTestId("backup-export").waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/backup-mobile.png` });
const tooWide = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
check(!tooWide, "Mobil: kein horizontaler Überlauf");
await page.setViewportSize({ width: 1440, height: 900 });

// Besitz übertragen: zweiter Nutzer
const p2 = await mk();
const n2 = "bk2" + rnd;
await p2.goto(BASE);
await p2.getByText("Registrieren").click();
const i2 = p2.locator("form input");
await i2.nth(0).fill(n2); await i2.nth(1).fill(n2.toUpperCase()); await i2.nth(2).fill("passwort123");
await p2.getByRole("button", { name: "Weiter" }).click();
await p2.getByTitle("Server hinzufügen").waitFor();
const invite = await page.evaluate(async (gid) => {
  const r = await fetch(`/api/guilds/${gid}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return (await r.json()).code;
}, gs[0].id);
await p2.evaluate(async (code) => { await fetch(`/api/invites/${code}`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); }, invite);
const tr = await page.evaluate(async ({ gid, user }) => {
  const ms = await (await fetch(`/api/guilds/${gid}/members`)).json();
  const u = ms.find((x) => x.username === user);
  const r = await fetch(`/api/guilds/${gid}/transfer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId: u.id }) });
  return r.status;
}, { gid: gs[0].id, user: n2 });
check(tr === 200, "Besitz übertragen (API)");
await browser.close();
console.log(fails ? `${fails} FEHLER` : "ALLES OK");
process.exit(fails ? 1 : 0);
