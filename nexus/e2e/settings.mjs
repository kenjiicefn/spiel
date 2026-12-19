// E2E für die Einstellungen: node e2e/settings.mjs [baseUrl] [screenshotDir]
// Prüft: Einstellungen öffnen, Suche filtert, Töne (Klangthema/Schalter gespeichert, übersteht Reload),
// Akzentfarbe (setzt --brand, gespeichert), Theme „Automatisch“, Bewegung reduzieren, Esc schließt, Server-Einstellungen.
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

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const me = () => page.evaluate(async () => (await fetch("/api/me")).json());
const nav = (label) => page.locator("nav[aria-label=Bereiche] button", { hasText: label }).first();

// Registrieren + Server anlegen
await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("set" + rnd); await inputs.nth(1).fill("SET" + rnd); await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.getByText("Community", { exact: true }).click();
await page.locator("input").last().fill("Studio " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
check(true, "Server mit Vorlagen-Karte erstellt");

// Einstellungen öffnen + Suche
await page.getByTitle("Einstellungen").click();
await page.getByRole("dialog", { name: "Einstellungen" }).waitFor();
check(await nav("Mein Profil").isVisible(), "Einstellungen geöffnet");
const search = page.getByLabel("Einstellungen durchsuchen");
await search.fill("klingel");
await page.waitForTimeout(150);
const visible = await page.locator("nav[aria-label=Bereiche] button").allInnerTexts();
check(visible.length === 1 && visible[0].includes("Töne"), "Suche filtert (Stichwort „klingel“ → Töne)", JSON.stringify(visible));
await search.press("Enter");
await page.getByText("Klangthema", { exact: true }).waitFor();
check(true, "Enter öffnet den Treffer");
await search.fill("gibtsnicht");
await page.getByText(/Keine Treffer/).waitFor();
check(true, "Leerer Zustand bei keinen Treffern");
await search.press("Escape");
check((await search.inputValue()) === "", "Esc leert zuerst die Suche");

// Töne: Klangthema wählen, Schalter, Lautstärke
await page.getByRole("button", { name: "Arcade" }).click();
await page.waitForTimeout(600);
check((await me()).prefs?.uiSoundTheme === "arcade", "Klangthema „Arcade“ gespeichert");
await page.getByRole("switch", { name: "Oberflächen-Töne" }).click();
await page.waitForTimeout(500);
check((await me()).prefs?.uiSounds === false, "Oberflächen-Töne ausgeschaltet gespeichert");
await page.getByRole("button", { name: "Erwähnung anhören" }).click();
await page.getByRole("button", { name: "Probehören" }).first().click();
check(await page.getByRole("button", { name: "Stopp" }).isVisible(), "Klingelton-Vorschau läuft");
await page.screenshot({ path: `${SHOTS}/s1-toene.png` });
await page.waitForTimeout(3300);
check(await page.getByRole("button", { name: "Stopp" }).count() === 0, "Klingelton stoppt nach 3 s");

// Reload: Auswahl bleibt
await page.reload();
await page.getByTitle("Einstellungen").click();
await nav("Töne").click();
await page.getByText("Klangthema", { exact: true }).waitFor();
check(await page.getByRole("button", { name: "Arcade" }).getAttribute("aria-pressed") === "true", "Klangthema übersteht Reload");
check(await page.getByRole("switch", { name: "Oberflächen-Töne" }).getAttribute("aria-checked") === "false", "Töne-Schalter übersteht Reload");
await page.getByRole("switch", { name: "Oberflächen-Töne" }).click();

// Darstellung: Akzentfarbe
await nav("Darstellung").click();
await page.getByRole("button", { name: "Akzent Orange" }).click();
await page.waitForTimeout(500);
const brand = await page.evaluate(() => document.documentElement.style.getPropertyValue("--brand"));
check(brand === "#f2683f", "Akzentfarbe setzt --brand", brand);
check((await me()).prefs?.accent === "#f2683f", "Akzentfarbe gespeichert");

// Theme „Automatisch“ folgt dem System (Kontext: light)
await page.getByRole("button", { name: /Automatisch/ }).click();
await page.waitForTimeout(500);
check((await me()).app_theme === "auto" && (await page.evaluate(() => document.documentElement.dataset.theme)) === "light", "Theme „Automatisch“ → hell bei hellem System");
await page.emulateMedia({ colorScheme: "dark" });
await page.waitForTimeout(200);
check((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark", "Automatisch wechselt mit dem System auf dunkel");

// Bewegung reduzieren
await page.getByRole("switch", { name: "Bewegung reduzieren" }).click();
await page.waitForTimeout(400);
check((await page.evaluate(() => document.documentElement.dataset.reduceMotion)) === "1" && (await me()).prefs?.reduceMotion === true, "Bewegung reduzieren gesetzt und gespeichert");
await page.screenshot({ path: `${SHOTS}/s2-darstellung.png` });

// Reload: Akzent + reduceMotion bleiben
await page.reload();
await page.getByTitle("Einstellungen").waitFor();
const after = await page.evaluate(() => ({ brand: document.documentElement.style.getPropertyValue("--brand"), rm: document.documentElement.dataset.reduceMotion, theme: document.documentElement.dataset.theme }));
check(after.brand === "#f2683f" && after.rm === "1" && after.theme === "dark", "Akzent, Bewegung und Auto-Theme überstehen Reload", JSON.stringify(after));

// Esc schließt
await page.getByTitle("Einstellungen").click();
await page.getByRole("dialog", { name: "Einstellungen" }).waitFor();
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
check(await page.getByRole("dialog", { name: "Einstellungen" }).count() === 0, "Esc schließt die Einstellungen");

// Server-Einstellungen: Seiten wechseln
await page.getByText(`Studio ${rnd}`, { exact: true }).first().click();
await page.getByText("Server-Einstellungen").click();
await page.getByRole("dialog", { name: /Server-Einstellungen/ }).waitFor();
for (const l of ["Rollen", "Mitglieder", "Claude & Konnektoren", "Automationen", "Statistiken"]) {
  await nav(l).click();
  await page.locator("main h1", { hasText: l === "Statistiken" ? "Server-Statistiken" : l }).waitFor();
}
check(true, "Server-Einstellungen: alle Seiten erreichbar");
await page.screenshot({ path: `${SHOTS}/s3-server-statistiken.png` });
await page.getByLabel("Schließen").click();

await browser.close();
console.log(failed ? `Settings-E2E: ${failed} Fehler` : "Settings-E2E fertig");
process.exit(failed ? 1 : 0);
