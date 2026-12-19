// E2E für Aufgaben+: Unteraufgaben, Wiederholung, Abhängigkeiten, Labels, Zeit, Sammelbearbeitung, Zeitplan, Ansichten, CSV, Regeln, Vorlagen, Tastatur, Heute.
// node e2e/tasks-plus.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const must = (c, m) => { if (!c) throw new Error(m); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });

const gidOf = () => page.evaluate(() => location.hash.split("/")[1]);
const call = (path, method = "GET", body) => page.evaluate(async ([p, m, b]) => {
  const gid = location.hash.split("/")[1];
  const r = await fetch(`/api/guilds/${gid}${p}`, { method: m, headers: b ? { "Content-Type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined, credentials: "include" });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
}, [path, method, body]);
const all = () => call("/tasks?parent=any");
const byTitle = async (t) => (await all()).find((x) => x.title === t);
const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

try {
  await page.goto(BASE);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill("lea" + rnd);
  await inputs.nth(1).fill("Lea");
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByTitle("Server hinzufügen").click();
  await page.locator("input").last().fill("Plus " + rnd);
  await page.getByRole("button", { name: "Erstellen" }).click();
  await page.getByText("Willkommen in #allgemein!").waitFor();
  await page.getByText("Aufgaben", { exact: true }).first().click();
  await page.getByText("Noch keine Aufgaben").waitFor();
  ok("Server angelegt, Aufgaben leer");

  // --- Grunddaten per API
  const proj = await call("/projects", "POST", { name: "Relaunch", color: "#0a84ff", icon: "🚀" });
  const mk = (b) => call("/tasks", "POST", { project_id: proj.id, ...b });
  const design = await mk({ title: "Design", due_date: addDays(today, 3), start_date: today, priority: 3 });
  const bauen = await mk({ title: "Bauen", due_date: addDays(today, 9), start_date: addDays(today, 4) });
  const launch = await mk({ title: "Launch", due_date: addDays(today, 12) });
  const heute = await mk({ title: "Heute dran", due_date: today, priority: 4 });
  await mk({ title: "Zu spät", due_date: addDays(today, -3) });
  const me = await page.evaluate(async () => (await (await fetch("/api/me", { credentials: "include" })).json()));
  const meId = me.id ?? me.user?.id;
  await call(`/tasks/${heute.id}`, "PATCH", { assignee_id: meId });
  await page.reload();
  await page.getByText("Design").first().waitFor();

  // --- Unteraufgaben-Baum
  const sub = await call(`/tasks/${design.id}/subtasks`, "POST", { title: "Wireframes" });
  await call(`/tasks/${sub.id}/subtasks`, "POST", { title: "Mobile Wireframes" });
  await call(`/tasks/${design.id}/subtasks`, "POST", { title: "Farbkonzept" });
  await call(`/tasks/${design.id}/subtasks`, "POST", { title: "Styleguide", status: "done" });
  await page.locator("[data-task]").filter({ hasText: "Design" }).first().getByRole("button", { name: "Unteraufgaben aufklappen" }).waitFor();
  await page.locator("[data-task]").filter({ hasText: "Design" }).first().getByRole("button", { name: "Unteraufgaben aufklappen" }).click();
  await page.locator('[data-task]', { hasText: "Wireframes" }).first().waitFor();
  ok("Liste: Unteraufgaben aufklappbar");
  await page.locator("[data-task]").filter({ hasText: "Design" }).first().click();
  await page.locator("[data-subtask]").first().waitFor();
  await page.locator('[data-subtask]').filter({ hasText: "Wireframes" }).first().getByRole("button", { name: "Aufklappen" }).click();
  await page.getByText("Mobile Wireframes").waitFor();
  ok("Detail: verschachtelter Unteraufgaben-Baum");

  // --- Abhängigkeiten
  await page.getByRole("button", { name: "Blockierende Aufgabe hinzufügen" }).hover();
  await page.getByRole("button", { name: "Blockierende Aufgabe hinzufügen" }).click();
  await page.getByRole("option").filter({ hasText: "Heute dran" }).waitFor();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape").catch(() => {});
  // über API verdrahten (Bauen blockiert von Design), dann UI prüfen
  await call(`/tasks/${bauen.id}`, "PATCH", { blocked_by: [design.id] });
  await call(`/tasks/${launch.id}`, "PATCH", { blocked_by: [bauen.id] });
  const cyc = await call(`/tasks/${design.id}`, "PATCH", { blocked_by: [launch.id] });
  must(cyc.error && /Zirkul/.test(cyc.error), "Zyklus nicht abgelehnt: " + JSON.stringify(cyc));
  ok("Abhängigkeiten gesetzt, Zyklus abgelehnt");

  // --- Wiederholung + Zeit im Detail von „Heute dran“
  await page.keyboard.press("Escape");
  await page.locator("[data-task]").filter({ hasText: "Heute dran" }).first().click();
  await page.getByRole("button", { name: "Wiederholung ändern" }).click();
  await page.getByRole("option", { name: "Wöchentlich" }).click();
  await page.getByText(/hat Wiederholung geändert/).waitFor();
  await page.getByLabel("Zeit buchen").fill("1h 30m");
  await page.getByLabel("Notiz zur Zeit").fill("Konzept");
  await page.getByRole("button", { name: "Buchen" }).click();
  await page.locator('[data-section="time"]').getByText("1 h 30 min").first().waitFor();
  const st = await byTitle("Heute dran");
  must(st.tracked_minutes === 90 && st.recurrence?.freq === "weekly", "Zeit/Wiederholung nicht gespeichert " + JSON.stringify([st.tracked_minutes, st.recurrence]));
  ok("Wiederholung gesetzt, 1 h 30 min gebucht");
  await page.screenshot({ path: `${SHOTS}/plus-01-detail.png` });
  await page.keyboard.press("Escape");

  // --- Erledigen erzeugt nächste Instanz
  await page.locator("[data-task]").filter({ hasText: "Heute dran" }).first().getByRole("checkbox").click();
  await page.waitForTimeout(1200);
  const inst = (await all()).filter((t) => t.title === "Heute dran");
  must(inst.length === 2 && inst.some((t) => t.status === "todo" && t.due_date === addDays(today, 7)), "Nächste Instanz fehlt: " + JSON.stringify(inst.map((t) => [t.status, t.due_date])));
  ok("Erledigen legt nächste Wiederholung (+7 Tage) an");

  // --- Labels mit Farben
  await page.getByRole("button", { name: "Mehr Optionen" }).click();
  await page.getByRole("option", { name: "Labels verwalten" }).click();
  await page.getByLabel("Neues Label").fill("Kunde");
  await page.getByRole("dialog").getByRole("button", { name: "Anlegen", exact: true }).click();
  await page.getByText("Kunde", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Farbe ändern" }).first().click();
  await page.getByRole("button", { name: "Farbe #ff375f" }).click();
  await page.waitForFunction(async () => { const gid = location.hash.split("/")[1]; const l = await (await fetch(`/api/guilds/${gid}/tasks/labels`)).json(); return l.find((x) => x.label === "Kunde")?.color === "#ff375f"; });
  ok("Label angelegt + Farbe gesetzt");
  await page.keyboard.press("Escape");
  await call(`/tasks/${design.id}`, "PATCH", { labels: ["Kunde"] });

  // --- Tastatur + Sammelbearbeitung
  await page.getByText("Design").first().waitFor();
  await page.locator("body").click({ position: { x: 700, y: 20 } });
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("x");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("x");
  await page.getByText("2 ausgewählt").waitFor();
  ok("Tastatur: ↓ und x wählen Aufgaben aus");
  await page.getByRole("button", { name: "Status für Auswahl" }).click();
  await page.getByRole("option", { name: "In Arbeit" }).click();
  await page.getByText("2 Aufgaben geändert").waitFor();
  const prog = (await all()).filter((t) => t.status === "in_progress" && !t.parent_id);
  must(prog.length === 2, "Bulk-Status: " + prog.length);
  ok("Sammelbearbeitung: Status für 2 Aufgaben");
  await page.getByRole("button", { name: "Label für Auswahl" }).click();
  await page.getByPlaceholder("Neues Label + Enter").fill("Wichtig");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  must((await all()).filter((t) => t.labels.includes("Wichtig")).length === 2, "Bulk-Label");
  await page.screenshot({ path: `${SHOTS}/plus-02-bulk.png` });
  await page.getByRole("button", { name: "Auswahl aufheben" }).click();
  ok("Sammelbearbeitung: Label gesetzt");

  // --- Enter öffnet
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").or(page.locator("textarea[aria-label=Titel]")).first().waitFor();
  await page.keyboard.press("Escape");

  // --- Zeitplan
  await page.getByRole("tab", { name: "Zeitplan" }).click();
  await page.locator('[data-bar]').first().waitFor();
  await page.locator("[data-today-line]").waitFor();
  const nBars = await page.locator("[data-bar]").count();
  must(nBars >= 3, "Zeitplan-Balken: " + nBars);
  // Balken per Drag um 2 Tage verschieben
  const bar = page.locator('[data-bar]').filter({ hasText: /./ }).first();
  const key = await bar.getAttribute("data-bar");
  const before = (await all()).find((t) => t.key === key);
  const box = await bar.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  const after = (await all()).find((t) => t.key === key);
  must(after.due_date !== before.due_date, "Drag verschob nichts");
  ok(`Zeitplan: ${nBars} Balken, Heute-Linie, Drag verschiebt ${key} (${before.due_date} → ${after.due_date})`);
  await page.screenshot({ path: `${SHOTS}/plus-03-timeline.png` });

  // --- Gespeicherte Ansicht
  await page.getByRole("tab", { name: "Liste" }).click();
  await page.getByRole("button", { name: /Priorität/ }).first().click();
  await page.getByRole("option", { name: "Dringend" }).click();
  await page.getByRole("button", { name: "Ansichten" }).click();
  await page.getByRole("button", { name: /Aktuelle Ansicht speichern/ }).click();
  await page.getByLabel("Name").fill("Dringend");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await page.getByText("Ansicht „Dringend“ gespeichert").waitFor();
  await page.reload();
  await page.getByText("Design").first().waitFor();
  await page.getByRole("button", { name: "Ansichten" }).click();
  await page.getByRole("option", { name: "Meine Aufgaben" }).click();
  await page.getByRole("button", { name: "Ansichten" }).or(page.getByRole("button", { name: /Meine Aufgaben/ })).first().click();
  await page.getByRole("option", { name: "Dringend" }).click();
  await page.waitForTimeout(400);
  const rows = await page.locator("[data-task]").count();
  must(rows >= 1 && rows <= 2, "Ansicht „Dringend“ filtert nicht: " + rows);
  ok("Gespeicherte Ansicht überlebt Neuladen und filtert");
  await page.getByRole("button", { name: "Zurücksetzen" }).click();

  // --- CSV
  const csv = await call("/tasks/export");
  must(typeof csv === "string" && csv.includes("Design") && csv.includes("Kürzel;Titel"), "CSV-Export");
  await page.getByRole("button", { name: "Mehr Optionen" }).click();
  await page.getByRole("option", { name: "Import & Export" }).click();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV laden" }).click();
  const d = await dl;
  must(/aufgaben-.*\.csv$/.test(d.suggestedFilename()), "Download-Name " + d.suggestedFilename());
  await page.getByLabel("CSV-Inhalt").fill("Titel;Status;Priorität;Fällig;Projekt;Labels\nImport A;in Arbeit;hoch;+3;CSV-Projekt;a\nImport B;;;;;\n;Erledigt;;;;");
  await page.getByRole("button", { name: "Prüfen" }).click();
  await page.getByText(/2 Aufgaben bereit/).waitFor();
  await page.getByRole("button", { name: "Importieren" }).click();
  await page.getByText("2 Aufgaben importiert").first().waitFor(); // Flake-Fix: „Zeile 4“ steht schon in der Vorprüfung
  await page.getByText("Zeile 4: Titel fehlt").waitFor();
  must((await all()).filter((t) => t.title.startsWith("Import ")).length === 2, "CSV-Import");
  ok("CSV: Export-Download, Import mit Vorprüfung und Fehlerzeile");
  await page.keyboard.press("Escape");

  // --- Regeln
  await page.getByRole("button", { name: "Mehr Optionen" }).click();
  await page.getByRole("option", { name: "Regeln" }).click();
  await page.getByRole("button", { name: "Regel anlegen" }).click();
  await page.getByLabel("Label", { exact: true }).fill("Fertig");
  await page.getByRole("button", { name: "Regel speichern" }).click();
  await page.getByText(/setze das Label „Fertig“/).waitFor();
  await page.keyboard.press("Escape");
  const imp = await byTitle("Import B");
  await call(`/tasks/${imp.id}`, "PATCH", { status: "done" });
  await page.waitForTimeout(500);
  must((await byTitle("Import B")).labels.includes("Fertig"), "Regel setzte Label nicht");
  ok("Regel: Status erledigt → Label „Fertig“ gesetzt");

  // --- Vorlagen
  await page.getByRole("button", { name: "Mehr Optionen" }).click();
  await page.getByRole("option", { name: "Vorlagen" }).click();
  await page.getByRole("button", { name: "Neue Vorlage" }).first().click();
  await page.getByLabel("Name der Vorlage").fill("Onboarding");
  await page.getByRole("dialog").getByRole("textbox", { name: /^Aufgaben/ }).fill("Kickoff | 1\nVertrag | 4\n- Entwurf | 2");
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await page.getByText("Onboarding", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Verwenden" }).click();
  await page.getByLabel("Projektname").fill("Kunde Müller");
  await page.getByRole("button", { name: "Projekt erstellen" }).click();
  await page.getByText(/Projekt „Kunde Müller“ mit 3 Aufgaben erstellt/).waitFor();
  const kick = await byTitle("Kickoff");
  must(kick?.due_date === addDays(today, 1), "Vorlagen-Datum " + kick?.due_date);
  ok("Projektvorlage: Projekt mit 3 Aufgaben und relativen Terminen");
  await page.waitForTimeout(600);

  // --- Kommentar mit @Erwähnung
  await page.locator("[data-task]").filter({ hasText: "Kickoff" }).first().click();
  await page.getByLabel("Kommentar").fill("Danke @le");
  await page.getByRole("listbox", { name: "Erwähnen" }).waitFor();
  await page.keyboard.press("Enter");
  await page.keyboard.type("bitte prüfen");
  await page.keyboard.press("Enter");
  await page.locator(".mention", { hasText: "@Lea" }).first().waitFor();
  ok("Kommentar: @-Autovervollständigung und Hervorhebung");
  await page.keyboard.press("Escape");

  // --- Heute-Dashboard
  await page.getByText("Heute", { exact: true }).first().click();
  await page.getByText("Fokus für heute").waitFor();
  await page.locator('[data-section="overdue"]').waitFor();
  await page.locator('[data-section="week"]').waitFor();
  ok("Heute: Fokus-Liste, Überfälliges und Wochenüberblick");
  await page.screenshot({ path: `${SHOTS}/plus-04-heute.png`, fullPage: true });

  // --- Light + Handy
  await page.getByText("Aufgaben", { exact: true }).first().click();
  await page.getByRole("tab", { name: "Zeitplan" }).click();
  await page.locator("[data-bar]").first().waitFor();
  await page.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/plus-05-timeline-light.png` });
  await page.getByRole("tab", { name: "Liste" }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/plus-06-list-light.png` });
  await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/plus-07-mobile.png` });
  await page.getByRole("tab", { name: "Zeitplan" }).click().catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/plus-08-mobile-timeline.png` });
  ok("Screenshots dark/light/Handy");

  if (errors.length) throw new Error("Seitenfehler: " + errors.join(" | "));
  console.log("\nAlle Aufgaben+-Tests bestanden.");
} catch (e) {
  console.error("FEHLER:", e.message);
  await page.screenshot({ path: `${SHOTS}/plus-fail.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
