// E2E für Aufgaben & Projekte + Dashboard „Heute“: node e2e/tasks.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });

try {
  await page.goto(BASE);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill("tina" + rnd);
  await inputs.nth(1).fill("Tina");
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByTitle("Server hinzufügen").click();
  await page.locator("input").last().fill("Studio " + rnd);
  await page.getByRole("button", { name: "Erstellen" }).click();
  await page.getByText("Willkommen in #allgemein!").waitFor();
  ok("Nutzer + Server angelegt");

  // Aufgaben öffnen
  await page.getByText("Aufgaben", { exact: true }).first().click();
  await page.getByText("Noch keine Aufgaben").waitFor();
  ok("Aufgaben-Modul: leerer Zustand");

  // Projekt anlegen
  await page.getByRole("button", { name: "Projekt erstellen" }).first().click();
  await page.getByLabel("Name").fill("Relaunch " + rnd);
  await page.getByRole("button", { name: "🎯" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Projekt erstellen" }).click();
  await page.getByText(`Projekt „Relaunch ${rnd}“ erstellt`).waitFor();
  ok("Projekt angelegt");

  // Projekt auswählen, Aufgaben schnell anlegen (C = Fokus auf Schnell-Anlegen)
  await page.getByRole("button", { name: "Projekt wählen" }).click();
  await page.getByRole("option", { name: new RegExp(`Relaunch ${rnd}`) }).click();
  await page.keyboard.press("c");
  await page.keyboard.type("Startseite gestalten");
  await page.keyboard.press("Enter");
  await page.locator("[data-task]").filter({ hasText: "Startseite gestalten" }).waitFor();
  await page.getByLabel("Neue Aufgabe").fill("Texte schreiben");
  await page.keyboard.press("Enter");
  await page.locator("[data-task]").filter({ hasText: "Texte schreiben" }).waitFor();
  ok("Zwei Aufgaben per Schnell-Anlegen (Taste C + Enter)");

  // Board: Aufgabe nach „In Arbeit“ ziehen
  await page.getByRole("tab", { name: "Board" }).click();
  const card = page.locator("[data-card]").filter({ hasText: "Startseite gestalten" });
  await card.waitFor();
  await card.dragTo(page.locator('[data-column="in_progress"]'));
  await page.locator('[data-column="in_progress"] [data-card]').filter({ hasText: "Startseite gestalten" }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(500);
  const st = await page.evaluate(async () => {
    const gid = location.hash.split("/")[1];
    const ts = await (await fetch(`/api/guilds/${gid}/tasks`)).json();
    return ts.find((t) => t.title === "Startseite gestalten")?.status;
  });
  if (st !== "in_progress") throw new Error("Status nach Drag: " + st);
  ok("Board: Drag & Drop nach „In Arbeit“ gespeichert");
  await page.screenshot({ path: `${SHOTS}/tasks-01-board.png` });

  // Liste: abhaken
  await page.getByRole("tab", { name: "Liste" }).click();
  await page.locator("[data-task]").filter({ hasText: "Texte schreiben" }).getByRole("checkbox").click();
  await page.waitForTimeout(900);
  const done = await page.evaluate(async () => {
    const gid = location.hash.split("/")[1];
    const ts = await (await fetch(`/api/guilds/${gid}/tasks`)).json();
    return ts.find((t) => t.title === "Texte schreiben")?.status;
  });
  if (done !== "done") throw new Error("Status nach Abhaken: " + done);
  ok("Liste: Aufgabe abgehakt");

  // Detail: Kommentar + Zuweisung an mich + fällig heute
  await page.locator("[data-task]").filter({ hasText: "Startseite gestalten" }).click();
  await page.getByPlaceholder("Kommentar schreiben …").fill("Erster Entwurf steht 🎉");
  await page.keyboard.press("Enter");
  await page.getByText("Erster Entwurf steht 🎉").waitFor();
  ok("Kommentar geschrieben");
  await page.getByRole("button", { name: /Niemand/ }).first().click();
  await page.getByRole("option", { name: /\(ich\)/ }).click();
  await page.getByText(/hat Zuweisung geändert/).waitFor();
  await page.getByRole("button", { name: /Kein Datum/ }).first().click();
  await page.getByRole("option", { name: /Heute/ }).click();
  await page.getByText(/hat Fälligkeit geändert/).waitFor();
  ok("Detail: Zuweisung + Fälligkeit gesetzt, Verlauf protokolliert");
  await page.screenshot({ path: `${SHOTS}/tasks-02-detail.png` });
  await page.keyboard.press("Escape");

  // Dashboard „Heute“
  await page.getByText("Heute", { exact: true }).first().click();
  await page.getByText("Offene Aufgaben").waitFor();
  await page.getByText("Meine Aufgaben").waitFor();
  await page.getByText("Startseite gestalten").waitFor();
  await page.waitForFunction(() => /\n1\n/.test(document.querySelector('[data-kpi="Offene Aufgaben"]')?.innerText ?? ""), null, { timeout: 5000 }).catch(() => {});
  const kpi = await page.locator('[data-kpi="Offene Aufgaben"]').innerText();
  if (!/\n1\n/.test(kpi)) throw new Error("KPI offene Aufgaben falsch: " + kpi);
  ok("Dashboard zeigt Zahlen + meine Aufgaben");
  await page.screenshot({ path: `${SHOTS}/tasks-03-heute.png` });

  // Abhaken direkt im Dashboard
  await page.getByRole("checkbox", { name: "Als erledigt markieren" }).first().click();
  await page.getByText("Alles erledigt").waitFor({ timeout: 5000 });
  ok("Dashboard: Aufgabe abgehakt");

  if (errors.length) throw new Error("Seitenfehler: " + errors.join(" | "));
  console.log("\nAlle Aufgaben-Tests bestanden.");
} catch (e) {
  await page.screenshot({ path: `${SHOTS}/tasks-fehler.png` }).catch(() => {});
  console.error("✗", e.message);
  process.exitCode = 1;
} finally {
  await browser.close();
}
