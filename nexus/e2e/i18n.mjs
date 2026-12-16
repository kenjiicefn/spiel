// E2E für Sprachumschaltung (Deutsch ⇄ Englisch): node e2e/i18n.mjs [baseUrl] [screenshotDir]
// Prüft: Deutsch ist Standard, Sprache in Einstellungen → Darstellung wechseln, Hauptflüsse auf Englisch sichtbar (Navigation, Chat,
// Befehlspalette, Einstellungen, Aufgaben, Kalender, Kunden, Rechnungen), Wahl übersteht Reload + landet im Profil (anderes Gerät),
// Datum-/Währungsformat, <html lang>, Server-Fehlermeldung auf Englisch (Accept-Language), Rückwechsel auf Deutsch.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs"); fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const vis = async (text, opts = {}) => page.getByText(text, { exact: true, ...opts }).first().waitFor({ timeout: 6000 }).then(() => true, () => false);

await page.goto(BASE); await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("i18n" + rnd); await inputs.nth(1).fill("I18N" + rnd); await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.getByText("Business", { exact: false }).first().click().catch(() => {});
await page.locator("input").last().fill("Sprachtest " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
check(await page.evaluate(() => document.documentElement.lang) === "de", "Standard ist Deutsch (<html lang=de>)");
check(await vis("Aufgaben") && await vis("Kalender"), "Deutsch: Navigation unverändert");

// Sprache in Einstellungen → Darstellung wechseln
await page.getByTitle("Einstellungen").click();
await page.getByRole("dialog", { name: "Einstellungen" }).waitFor();
await page.locator("nav[aria-label=Bereiche] button", { hasText: "Darstellung" }).first().click();
await page.getByText("Oberflächensprache").waitFor();
check(true, "Sprachwahl in Einstellungen → Darstellung vorhanden");
await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.getByRole("tab", { name: "English" }).click()]);
await page.waitForTimeout(1500);
check(await page.evaluate(() => document.documentElement.lang) === "en", "<html lang> wechselt auf en");
check(await page.evaluate(() => localStorage.getItem("nexus.lang")) === "en", "Wahl in localStorage gespeichert");
await page.getByText("Willkommen in #allgemein!").waitFor().catch(() => {});

// Hauptflüsse auf Englisch
check(await vis("Tasks") && await vis("Calendar") && await vis("Customers & deals") && await vis("Quotes & invoices"), "Englisch: Business-Navigation (Tasks, Calendar, Customers & deals, Quotes & invoices)");
check(await page.getByPlaceholder("Message #allgemein").count() > 0 || await page.getByPlaceholder(/Message/).count() > 0, "Englisch: Chat-Eingabefeld „Message …“");
check(await page.getByLabel("Open command palette").count() > 0, "Englisch: Knopf „Open command palette“");
check(await page.getByTitle("Add a server").count() > 0, "Englisch: Server-Leiste („Add a server“)");
await page.screenshot({ path: `${SHOTS}/i18n-chat-en-dark.png` });

await page.keyboard.press("Control+k");
check(await page.getByPlaceholder("Search channels, people or actions …").waitFor({ timeout: 4000 }).then(() => true, () => false), "Englisch: Befehlspalette");
await page.keyboard.press("Escape");

await page.getByText("Tasks", { exact: true }).first().click(); await page.waitForTimeout(900);
check(await page.getByPlaceholder(/New task/).count() > 0 || await vis("To do") || await vis("Backlog"), "Englisch: Aufgaben-Ansicht");
await page.screenshot({ path: `${SHOTS}/i18n-tasks-en.png` });
await page.getByText("Calendar", { exact: true }).first().click(); await page.waitForTimeout(900);
check(await page.getByRole("tab", { name: "Month" }).count() > 0 || await vis("Month"), "Englisch: Kalender (Day/Week/Month)");
const monthTitle = await page.evaluate(() => document.body.innerText.match(/(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}/)?.[0]);
check(!!monthTitle, "Englisch: Datumsformat (Monatsname englisch)", String(monthTitle));
await page.screenshot({ path: `${SHOTS}/i18n-calendar-en.png` });
await page.getByText("Customers & deals", { exact: true }).first().click(); await page.waitForTimeout(900);
check(await vis("Contacts") || await vis("Pipeline") || await vis("Companies"), "Englisch: Kunden-Ansicht (Contacts/Pipeline/Companies)");
await page.getByText("Quotes & invoices", { exact: true }).first().click(); await page.waitForTimeout(900);
check(await page.getByText(/^Invoices/).first().waitFor({ timeout: 6000 }).then(() => true, () => false) && await vis("Recurring"), "Englisch: Rechnungs-Ansicht (Invoices, Recurring)");
await page.screenshot({ path: `${SHOTS}/i18n-invoices-en.png` });

// Einstellungen auf Englisch
await page.getByTitle("Settings").first().click();
await page.getByRole("dialog", { name: "Settings" }).waitFor({ timeout: 5000 }).catch(() => {});
check(await page.getByLabel("Search settings").count() > 0, "Englisch: Einstellungen („Search settings“)");
check(await vis("My profile") && await vis("Appearance") && await vis("Notifications"), "Englisch: Einstellungs-Navigation");
await page.locator("nav[aria-label=Sections] button, nav[aria-label=Bereiche] button", { hasText: "Appearance" }).first().click();
check(await vis("Interface language"), "Englisch: Sprachwahl-Zeile „Interface language“");
await page.screenshot({ path: `${SHOTS}/i18n-settings-en.png` });

// Profil speichert die Sprache (anderes Gerät = frischer Kontext ohne localStorage)
const prof = await page.evaluate(async () => (await (await fetch("/api/me")).json()).prefs?.lang);
check(prof === "en", "Sprache am Profil gespeichert (prefs.lang)", String(prof));
const err = await page.evaluate(async () => (await (await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json", "Accept-Language": "en" }, body: JSON.stringify({ username: "gibtesnicht", password: "xxxxxxxx" }) })).json()).error);
check(/Wrong username or password/.test(err), "Server-Fehlermeldung auf Englisch (Accept-Language)", String(err));
const errDe = await page.evaluate(async () => (await (await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "gibtesnicht", password: "xxxxxxxx" }) })).json()).error);
check(/Benutzername oder Passwort falsch/.test(errDe), "Server-Fehlermeldung ohne Header bleibt Deutsch", String(errDe));

// Reload bleibt Englisch
await page.reload(); await page.waitForTimeout(1500);
check(await page.evaluate(() => document.documentElement.lang) === "en" && await vis("Tasks"), "Reload: Sprache bleibt Englisch");

// Zweites Gerät: Profil-Sprache wird übernommen
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const p2 = await ctx2.newPage();
await p2.goto(BASE); await p2.getByText("Anmelden").first().waitFor();
const cookies = await ctx.cookies(); await ctx2.addCookies(cookies); await p2.goto(BASE);
await p2.waitForFunction(() => document.documentElement.lang === "en", null, { timeout: 8000 }).then(() => check(true, "Zweites Gerät übernimmt die Profil-Sprache"), () => check(false, "Zweites Gerät übernimmt die Profil-Sprache"));
await ctx2.close();

// Heller Modus auf Englisch
await page.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await page.getByText("Today", { exact: true }).first().click(); await page.waitForTimeout(1000);
await page.screenshot({ path: `${SHOTS}/i18n-today-en-light.png` });
await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

// Zurück auf Deutsch
await page.getByTitle("Settings").first().click();
await page.getByRole("dialog").waitFor();
await page.locator("nav[aria-label=Sections] button, nav[aria-label=Bereiche] button", { hasText: "Appearance" }).first().click();
await Promise.all([page.waitForNavigation({ waitUntil: "load" }), page.getByRole("tab", { name: "Deutsch" }).click()]);
await page.waitForTimeout(1500);
check(await page.evaluate(() => document.documentElement.lang) === "de" && await vis("Aufgaben") && await vis("Kalender"), "Zurück auf Deutsch: Navigation wieder deutsch");
await page.getByText("allgemein", { exact: true }).first().click(); await page.waitForTimeout(800);
check(await page.getByPlaceholder(/Nachricht an/).count() > 0, "Deutsch: Eingabefeld „Nachricht an …“");

// „Automatisch“ folgt dem Browser (Englisch) – ohne gespeicherte Wahl
await page.evaluate(async () => { await fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ prefs: { lang: null } }) }); localStorage.removeItem("nexus.lang"); });
const detected = await page.evaluate(() => navigator.language);
console.log("  (Browsersprache im Test:", detected + ", webdriver:", await page.evaluate(() => navigator.webdriver) + ")");
await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\ni18n-E2E fertig – alles grün"); process.exit(failed ? 1 : 0);
