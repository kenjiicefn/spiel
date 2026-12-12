// Navigation-E2E: Onboarding-Karte, Befehlspalette (Strg+K / Strg+P), Alt+↑/↓, Tastenkürzel-Dialog.
// node e2e/nav.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-nav";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });

// Registrieren
await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("nav" + rnd);
await inputs.nth(1).fill("Navi " + rnd);
await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").waitFor();

// Startseite + Onboarding (nicht-modal)
await page.getByText(/Guten (Morgen|Tag|Abend)|Gute Nacht/).first().waitFor();
check(await page.getByTestId("onboarding").isVisible(), "Begrüßungskarte auf der Startseite");
await page.getByRole("button", { name: "Einrichten" }).click();
await page.getByText("Wähle dein Design").waitFor();
await page.getByLabel("Begrüßung ausblenden").click();
await page.getByTestId("onboarding").waitFor({ state: "detached" });
await page.waitForTimeout(400);
const prefs = await page.evaluate(async () => (await (await fetch("/api/me")).json()).prefs);
check(prefs?.onboarded === true, "prefs.onboarded gespeichert");

// Server anlegen
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("Nav " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
check(true, "Server erstellt");

const activeName = () => page.evaluate(() => document.querySelector('[data-channel-id][data-active="true"]')?.textContent?.trim() ?? "");

// Palette: Strg+K → „wiki“ → Enter
await page.keyboard.press("Control+k");
await page.getByTestId("command-palette").waitFor();
await page.screenshot({ path: `${SHOTS}/01-palette.png` });
await page.keyboard.type("wiki");
await page.waitForTimeout(150);
await page.keyboard.press("Enter");
await page.getByTestId("command-palette").waitFor({ state: "detached" });
await page.waitForTimeout(300);
check((await activeName()) === "wiki", "Palette springt zu #wiki");

// Alt+↓ / Alt+↑
await page.keyboard.press("Alt+ArrowDown");
await page.waitForTimeout(300);
check((await activeName()) === "aufgaben", `Alt+↓ wechselt zum nächsten Kanal (${await activeName()})`);
await page.keyboard.press("Alt+ArrowUp");
await page.keyboard.press("Alt+ArrowUp");
await page.waitForTimeout(300);
check((await activeName()) === "datenträger", `Alt+↑ wechselt zurück (${await activeName()})`);

// Palette mit Strg+P, Pfeiltasten, Business-Modul
await page.keyboard.press("Control+p");
await page.getByTestId("command-palette").waitFor();
await page.keyboard.type("aufg");
await page.waitForTimeout(150);
const opts = await page.locator('[role="option"]').allTextContents();
check(opts.length >= 2 && /Aufgaben/.test(opts[0]), "Fuzzy-Suche findet Modul und Kanal „aufgaben“");
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
check(await page.evaluate(() => location.hash.endsWith("/hub:tasks")), "Palette öffnet Business-Modul Aufgaben");

// Aktion: Design umschalten
await page.keyboard.press("Control+k");
await page.keyboard.type("helles design");
await page.waitForTimeout(150);
await page.keyboard.press("Enter");
await page.waitForTimeout(400);
check(await page.evaluate(() => document.documentElement.dataset.theme === "light"), "Aktion „Helles Design“ wirkt");
await page.keyboard.press("Control+k");
await page.keyboard.press("Escape");
await page.getByTestId("command-palette").waitFor({ state: "detached" });
check(true, "Esc schließt die Palette");

// Tastenkürzel-Dialog mit „?“ und Strg+/
await page.locator("body").click({ position: { x: 700, y: 400 } });
await page.keyboard.press("Shift+?");
await page.getByTestId("shortcuts").waitFor();
await page.screenshot({ path: `${SHOTS}/02-shortcuts.png` });
check(await page.getByText("Nächster Kanal").isVisible(), "Tastenkürzel-Dialog mit „?“");
await page.keyboard.press("Escape");
await page.getByTestId("shortcuts").waitFor({ state: "detached" });
await page.keyboard.press("Control+/");
await page.getByTestId("shortcuts").waitFor();
check(true, "Tastenkürzel-Dialog mit Strg+/");
await page.keyboard.press("Escape");

// Schmales Fenster: Mitgliederliste weg, Seitenleiste als Schublade
await page.keyboard.press("Control+k"); await page.keyboard.type("allgemein"); await page.waitForTimeout(150); await page.keyboard.press("Enter");
await page.waitForTimeout(300);
const members = page.locator('aside[aria-label="Mitglieder"]');
check(await members.isVisible(), "Mitgliederliste bei 1440 px sichtbar");
await page.setViewportSize({ width: 640, height: 820 });
await page.waitForTimeout(400);
check(!(await members.isVisible()), "Mitgliederliste unter 900 px ausgeblendet");
await page.getByLabel("Seitenleiste öffnen").click();
await page.waitForTimeout(400);
check(await page.locator('[data-drawer="open"]').isVisible(), "Seitenleiste als Schublade");
await page.screenshot({ path: `${SHOTS}/03-drawer.png` });

await browser.close();
console.log(failed ? `Nav-E2E: ${failed} Fehler` : "Nav-E2E fertig");
process.exit(failed ? 1 : 0);
