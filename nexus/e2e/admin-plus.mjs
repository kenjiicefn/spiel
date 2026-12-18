// E2E Admin Plus: node e2e/admin-plus.mjs [baseUrl] [screenshotDir]
// Prüft: Einladungen (Limit/Ablauf/Zähler/Widerruf), Moderation (Regel anlegen, testen, blockiert Nachricht), Audit-Log (Filter, CSV-Link),
// Claude-Gedächtnis & Anweisungen, geplante Aufgaben (Abo-Hinweis), Betrieb, Sicherheit (Benutzername ändern, 2FA + Wiederherstellungscodes, Token-Rechte).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.argv[2] ?? "http://localhost:5524";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (c, m, x = "") => { console.log(c ? "✓" : "✗", m, c ? "" : x); if (!c) failed++; };

const browser = await chromium.launch();
const mk = async () => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" }); const p = await ctx.newPage(); p.on("pageerror", (e) => console.log("PAGEERROR", e.message)); return p; };
const call = (p, path, method = "GET", body) => p.evaluate(async ({ path, method, body }) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => null) };
}, { path, method, body });
const nav = (p, label) => p.locator("nav[aria-label=Bereiche] button", { hasText: label }).first();
async function register(p, user, name) {
  await p.goto(BASE); await p.getByText("Registrieren").click();
  const i = p.locator("form input"); await i.nth(0).fill(user); await i.nth(1).fill(name); await i.nth(2).fill("passwort123");
  await p.getByRole("button", { name: "Weiter" }).click(); await p.getByTitle("Server hinzufügen").waitFor();
}

const a = await mk(), b = await mk();
await register(a, "ap" + rnd, "Anna Admin");
await a.getByTitle("Server hinzufügen").click();
await a.getByText("Community", { exact: true }).click();
await a.locator("input").last().fill("Plus " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const gid = (await call(a, "/guilds")).data[0].id;
const openGuild = async () => { await a.getByText(`Plus ${rnd}`, { exact: true }).first().click(); await a.getByText("Server-Einstellungen").click(); await a.getByRole("dialog", { name: /Server-Einstellungen/ }).waitFor(); };

// ---- Einladungen
await openGuild();
await nav(a, "Einladungen").click();
await a.locator("main h1", { hasText: "Einladungen" }).waitFor();
await a.getByRole("button", { name: "Neuer Link" }).first().click();
await a.getByRole("button", { name: "1×" }).click();
await a.getByRole("button", { name: "1 Tag" }).click();
await a.getByPlaceholder("z. B. Für Kunde Meier").fill("Für Ben");
await a.screenshot({ path: `${SHOTS}/admin-01-einladung-neu.png` });
await a.getByRole("button", { name: /Link erstellen/ }).click();
await a.getByText("Für Ben").waitFor();
check(await a.getByText("0 / 1 Nutzungen").count() === 1, "Einladung mit Limit und Zähler angezeigt");
const inv = (await call(a, `/guilds/${gid}/invites`)).data[0].code;
await register(b, "bp" + rnd, "Ben Besucher");
check((await call(b, `/invites/${inv}`, "POST")).status === 200, "Beitritt per Einladung");
const c2 = await mk(); await register(c2, "cp" + rnd, "Cara");
check((await call(c2, `/invites/${inv}`, "POST")).status === 404, "Limit 1 erreicht: zweiter Beitritt abgelehnt");
await nav(a, "Audit-Log").click(); await nav(a, "Einladungen").click();
await a.getByText("Aufgebraucht").waitFor();
check(true, "Zähler 1 / 1 und Status „Aufgebraucht“");
await a.screenshot({ path: `${SHOTS}/admin-02-einladungen.png` });
a.once("dialog", () => {});
await a.getByRole("button", { name: `Einladung ${inv} widerrufen` }).click();
await a.getByRole("button", { name: "Widerrufen", exact: true }).click();
await a.getByText("Noch keine Einladungen").waitFor();
check(true, "Einladung widerrufen");

// ---- Moderation
await nav(a, "Moderation").click();
await a.locator("main h1", { hasText: "Moderation" }).waitFor();
await a.getByRole("button", { name: /Verbotene Wörter/ }).first().click();
await a.getByPlaceholder("wort1, wort2").fill("Schimpfwort, doof");
await a.getByRole("button", { name: "Regel speichern" }).click();
await a.getByText("Regel gespeichert").waitFor();
await a.getByRole("button", { name: /^Links/ }).first().click();
await a.getByPlaceholder("meine-firma.de, youtube.com").fill("nexus.app");
await a.getByRole("button", { name: "Regel speichern" }).click();
await a.getByText("Erlaubt: nexus.app").waitFor();
await a.getByLabel("Beispiel-Nachricht").fill("Das ist DOOF!");
await a.getByRole("button", { name: "Prüfen" }).click();
await a.getByText(/Würde blockiert: Regel „Verbotene Wörter“/).waitFor();
check(true, "Regel-Test zeigt Blockade");
await a.screenshot({ path: `${SHOTS}/admin-03-moderation.png` });
const bc = (await call(b, "/guilds")).data[0].channels.find((c) => c.name === "allgemein").id;
await call(a, `/guilds/${gid}/members/${(await call(b, "/me")).data.id}`, "PATCH", { roleIds: [] });
const blocked = await call(b, `/channels/${bc}/messages`, "POST", { content: "du bist doof" });
check(blocked.status === 403 && /Auto-Mod/.test(blocked.data.error), "Auto-Mod blockiert die Nachricht", JSON.stringify(blocked));
check((await call(b, `/channels/${bc}/messages`, "POST", { content: "alles gut" })).status === 200, "normale Nachricht geht durch");

// ---- Audit
await nav(a, "Audit-Log").click();
await a.locator("main h1", { hasText: "Audit-Log" }).waitFor();
await a.locator("main button[aria-expanded]", { hasText: "Auto-Mod blockiert" }).first().waitFor();
await a.getByLabel("Nach Aktion filtern").selectOption("automod.block");
await a.waitForTimeout(600);
const n = await a.locator("main button[aria-expanded]").count();
check(n >= 1 && (await a.locator("main button[aria-expanded]", { hasText: "Einladung" }).count()) === 0, "Audit-Filter nach Aktion", String(n));
await a.getByLabel("Audit-Log durchsuchen").fill("gibtsnicht-xyz");
await a.getByText("Nichts gefunden").waitFor();
check(true, "Leerer Zustand bei Suche ohne Treffer");
await a.getByRole("button", { name: "Filter zurücksetzen" }).click();
await a.locator("main button[aria-expanded]").first().click();
await a.screenshot({ path: `${SHOTS}/admin-04-audit.png` });
const csv = await a.evaluate(async (g) => (await fetch(`/api/guilds/${g}/audit-log/export`)).text(), gid);
check(csv.includes("automod.block") && csv.split("\n")[0].includes("Zeit"), "CSV-Export enthält Einträge");

// ---- Claude-Gedächtnis
await nav(a, "Gedächtnis").click();
await a.locator("main h1", { hasText: "Gedächtnis" }).waitFor();
await a.getByLabel("Neuer Eintrag").fill("Antworte immer kurz und duze alle.");
await a.locator("main").getByRole("button", { name: "Hinzufügen", exact: true }).click();
await a.getByText("Antworte immer kurz und duze alle.").waitFor();
await a.locator("main").getByRole("tab", { name: "Gedächtnis", exact: true }).click();
await a.getByLabel("Neuer Eintrag").fill("Hauptkunde ist Meier GmbH.");
await a.locator("main").getByRole("button", { name: "Hinzufügen", exact: true }).click();
await a.getByText("Hauptkunde ist Meier GmbH.").waitFor();
await a.locator("main").getByRole("button", { name: "claude", exact: true }).click();
await a.getByText("Noch nichts hinterlegt").waitFor();
check(true, "Gedächtnis/Anweisungen angelegt, Kanal-Bereich getrennt");
await a.screenshot({ path: `${SHOTS}/admin-05-gedaechtnis.png` });

// ---- Geplante Aufgaben
await nav(a, "Geplante Aufgaben").click();
await a.locator("main h1", { hasText: "Geplante Aufgaben" }).waitFor();
await a.getByText("Dein Claude-Abo ist nicht verbunden").waitFor();
check(true, "Ohne Abo: Hinweis statt Planung");
await a.getByText("Meine Claude-Nutzung").waitFor();
await a.screenshot({ path: `${SHOTS}/admin-06-aufgaben.png` });

// ---- Betrieb
await nav(a, "Betrieb").click();
await a.getByText("Datenbank sichern").waitFor();
check(true, "Betriebs-Hinweise sichtbar");
await a.screenshot({ path: `${SHOTS}/admin-07-betrieb.png` });
await a.keyboard.press("Escape");

// ---- Sicherheit
await a.getByTitle("Einstellungen").click();
await a.getByRole("dialog", { name: "Einstellungen" }).waitFor();
await nav(a, "Mein Account").click();
await a.getByRole("button", { name: "Ändern" }).first().click();
await a.getByLabel("Neuer Benutzername").fill("neu" + rnd);
await a.getByLabel("Passwort zur Bestätigung").fill("passwort123");
await a.getByRole("button", { name: "Speichern" }).click();
await a.getByText("Du kannst ihn wieder ab").waitFor();
check((await call(a, "/me")).data.username === "neu" + rnd, "Benutzername geändert, Sperrfrist angezeigt");
await a.getByRole("button", { name: "2FA einrichten" }).click();
const secret = await a.locator("code").filter({ hasText: /^[A-Z2-7]{16,}$/ }).first().innerText();
const { generate } = createRequire("/home/user/spiel/nexus/apps/server/package.json")("otplib");
await a.getByPlaceholder("123456").fill(await generate({ secret }));
await a.getByRole("button", { name: "Aktivieren" }).click();
await a.getByTestId("recovery-codes").waitFor();
check((await a.getByTestId("recovery-codes").locator("code").count()) === 10, "10 Wiederherstellungscodes angezeigt");
await a.screenshot({ path: `${SHOTS}/admin-08-2fa-codes.png` });
await a.getByRole("button", { name: "Ich habe sie gespeichert" }).click();
await nav(a, "API & Claude-Zugang").click();

await a.getByRole("tab", { name: "Nur lesen" }).click();
await a.getByRole("button", { name: "Token erstellen" }).click();
await a.getByText("wird nur jetzt angezeigt").waitFor();
await a.getByText(/Nur lesen · gültig bis/).waitFor();
check(true, "API-Token mit Rechten und Ablauf");
await a.screenshot({ path: `${SHOTS}/admin-09-token.png` });

// ---- Hell
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.keyboard.press("Escape");
await openGuild(); await nav(a, "Moderation").click(); await a.waitForTimeout(400);
await a.screenshot({ path: `${SHOTS}/admin-10-moderation-hell.png` });
console.log(failed ? `\n${failed} FEHLER` : "\nAlles grün");
await browser.close(); process.exit(failed ? 1 : 0);
