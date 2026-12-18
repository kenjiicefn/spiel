// Chat-E2E mit zwei Nutzern: node e2e/chat.mjs [baseUrl] [screenshotDir]
// Prüft Gruppierung, Antworten, Reaktion, Emoji-Picker, Slash-Befehle, @-Erwähnung, Entwurf pro Kanal, Bearbeiten (↑), Suche, Löschen.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots/chat";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.error("✗", m); process.exitCode = 1; throw new Error(m); };

const browser = await chromium.launch();
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(name[0].toUpperCase() + name.slice(1, 4));
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const composer = (p) => p.getByRole("textbox", { name: "Nachricht an #allgemein" });
const msg = (p, text) => p.locator("[data-mid]", { hasText: text }).last();

try {
  const a = await mk(), b = await mk();
  globalThis.__pages = [a, b];
  await register(a, "anna" + rnd);
  await a.getByTitle("Server hinzufügen").click();
  await a.locator("input").last().fill("Chat " + rnd);
  await a.getByRole("button", { name: "Erstellen" }).click();
  await a.getByText("Willkommen in #allgemein!").waitFor();
  const invite = await a.evaluate(async () => {
    const gs = await (await fetch("/api/guilds")).json();
    const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    return (await r.json()).code;
  });
  await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
  await b.getByRole("button", { name: "Beitreten", exact: true }).click();
  await b.getByText("Willkommen in #allgemein!").waitFor();
  ok("Zwei Nutzer im selben Server");

  // 1) Gruppierung: zwei Nachrichten direkt hintereinander → die zweite ohne Kopf
  await composer(a).fill("Erste Nachricht");
  await a.keyboard.press("Enter");
  await composer(a).fill("Zweite Nachricht");
  await a.keyboard.press("Enter");
  await b.getByText("Zweite Nachricht").waitFor({ timeout: 5000 });
  if ((await msg(b, "Zweite Nachricht").getAttribute("data-grouped")) !== "1") fail("Zweite Nachricht ist nicht gruppiert");
  if ((await msg(b, "Erste Nachricht").getAttribute("data-grouped")) === "1") fail("Erste Nachricht fälschlich gruppiert");
  ok("Aufeinanderfolgende Nachrichten werden gruppiert");

  // 2) Antworten
  await msg(b, "Zweite Nachricht").hover();
  await msg(b, "Zweite Nachricht").getByRole("button", { name: "Antworten" }).click();
  await b.getByText("Antwort an").waitFor();
  await composer(b).fill("Antwort von Ben");
  await b.keyboard.press("Enter");
  const reply = msg(a, "Antwort von Ben");
  await reply.waitFor({ timeout: 5000 });
  if (!(await reply.textContent()).includes("Zweite Nachricht")) fail("Antwort-Vorschau fehlt");
  ok("Antwort mit Vorschau der Ursprungsnachricht");

  // 3) Reaktion über die Hover-Leiste
  await reply.hover();
  await reply.locator("button", { hasText: "👍" }).first().click();
  await msg(b, "Antwort von Ben").locator("button", { hasText: "👍" }).filter({ hasText: "1" }).waitFor({ timeout: 5000 });
  ok("Reaktion erscheint beim anderen Nutzer");

  // 4) Emoji-Picker mit Suche
  await a.getByRole("button", { name: "Emoji", exact: true }).click();
  await a.getByPlaceholder("Emoji suchen …").fill("rakete");
  await a.locator('[data-emoji="🚀"]').first().click();
  if (!(await composer(a).inputValue()).includes("🚀")) fail("Emoji wurde nicht eingefügt");
  await a.keyboard.press("Escape");
  await composer(a).press("End");
  await composer(a).pressSequentially(" Los geht's");
  await composer(a).press("Enter");
  await b.getByText("Los geht's").waitFor({ timeout: 5000 });
  await a.screenshot({ path: `${SHOTS}/chat-1.png` });
  ok("Emoji-Picker: Suche und Einfügen");

  // 5) Slash-Befehle mit Vorschlagsliste
  await composer(a).fill("/shr");
  await a.getByRole("option", { name: /\/shrug/ }).waitFor();
  await composer(a).press("Tab");
  if ((await composer(a).inputValue()) !== "/shrug ") fail("Slash-Befehl nicht übernommen");
  await composer(a).pressSequentially("passt");
  await composer(a).press("Enter");
  await b.getByText("passt ¯\\_(ツ)_/¯").waitFor({ timeout: 5000 });
  ok("Slash-Befehl /shrug");
  await composer(a).fill("/aufgabe Website testen");
  await composer(a).press("Enter");
  // Aufgabe liegt im Aufgaben-Modul – oder (ohne Modul) wurde an Claude übergeben
  let created = false;
  for (let i = 0; i < 30 && !created; i++) {
    created = await a.evaluate(async () => {
      const gs = await (await fetch("/api/guilds")).json();
      const r = await fetch(`/api/guilds/${gs[0].id}/tasks`);
      const t = r.ok ? await r.text() : "";
      return t.includes("Website testen") || document.body.innerText.includes("leg eine Aufgabe an: Website testen");
    });
    if (!created) await a.waitForTimeout(500);
  }
  if (!created) fail("/aufgabe hat nichts angelegt");
  ok("Slash-Befehl /aufgabe");

  // 6) @-Erwähnung mit Autovervollständigung
  await composer(a).fill("Hallo @be");
  await composer(a).press("End");
  await a.getByRole("option", { name: new RegExp("ben" + rnd) }).waitFor();
  await composer(a).press("Tab");
  await composer(a).pressSequentially("kannst du helfen?");
  await composer(a).press("Enter");
  await msg(b, "kannst du helfen?").locator(".mention").waitFor({ timeout: 5000 });
  ok("Erwähnung per Autovervollständigung");

  // 7) Entwurf bleibt pro Kanal erhalten (Kanalwechsel und Neuladen)
  await composer(a).fill("Mein halber Gedanke");
  await a.getByText("ankündigungen", { exact: true }).first().click();
  await a.getByText("Willkommen in #ankündigungen!").waitFor();
  await a.getByText("allgemein", { exact: true }).first().click();
  await composer(a).waitFor();
  if ((await composer(a).inputValue()) !== "Mein halber Gedanke") fail("Entwurf nach Kanalwechsel verloren");
  await a.reload();
  await composer(a).waitFor();
  if ((await composer(a).inputValue()) !== "Mein halber Gedanke") fail("Entwurf nach Neuladen verloren");
  ok("Entwurf bleibt erhalten");

  // 8) Pfeil hoch bearbeitet die letzte eigene Nachricht
  await composer(a).fill("");
  await composer(a).press("ArrowUp");
  const edit = a.locator("[data-mid] textarea");
  await edit.waitFor();
  await edit.fill("Hallo, kannst du helfen? (korrigiert)");
  await edit.press("Enter");
  await msg(b, "(korrigiert)").getByText("(bearbeitet)").waitFor({ timeout: 5000 });
  ok("Bearbeiten mit ↑ und Hinweis „bearbeitet“");

  // 9) Suche per Tastenkürzel
  await a.locator("body").click({ position: { x: 700, y: 300 } });
  await a.keyboard.press("Control+f");
  await a.keyboard.type("Zweite");
  await a.keyboard.press("Enter");
  await a.getByText(/1 Ergebnis/).waitFor({ timeout: 5000 });
  await a.screenshot({ path: `${SHOTS}/chat-2-suche.png` });
  await a.getByRole("button", { name: "Ausblenden" }).first().click();
  ok("Suche mit ⌘F/Strg+F");

  // 10) Löschen über „Mehr“
  await msg(a, "Erste Nachricht").hover();
  await msg(a, "Erste Nachricht").getByRole("button", { name: "Mehr" }).click();
  await a.getByRole("menuitem", { name: "Löschen" }).click();
  await a.getByRole("button", { name: "Löschen", exact: true }).click();
  await b.getByText("Erste Nachricht").waitFor({ state: "detached", timeout: 5000 });
  ok("Nachricht gelöscht");

  await b.screenshot({ path: `${SHOTS}/chat-3-ben.png` });
  console.log("Chat-E2E erfolgreich");
} catch (e) {
  console.error(e);
  for (const [i, p] of (globalThis.__pages ?? []).entries()) await p.screenshot({ path: `${SHOTS}/fehler-${i}.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
