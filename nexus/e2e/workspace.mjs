// Arbeitsbereich & Calls: Datenbank-Ansichten, Datenträger, Wiki, Direktanruf (Klingeln/Ablehnen/Annehmen), Call-Kacheln.
// node e2e/workspace.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-workspace";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };
let pages = [];
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/FEHLER-${name}-${i}.png` }).catch(() => {}); } };

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--auto-select-desktop-capture-source=Entire screen"] });
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera", "notifications", "clipboard-read", "clipboard-write"], acceptDownloads: true });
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
const theme = async (p, t) => { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(450); };
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });

const a = await mk(), b = await mk();
pages = [a, b];
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Werkstatt " + rnd);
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

// ------------------------------------------------------------------ Datenbank
await step("Datenbank", async () => {
  await a.getByText("aufgaben", { exact: true }).click();
  await a.getByText("Noch keine Einträge").waitFor();
  ok("Datenbank: leerer Zustand");
  for (const [i, t] of ["Website relaunchen", "Angebot schreiben", "Rechnung prüfen"].entries()) {
    await a.getByRole("button", { name: "Neu", exact: true }).click();
    await a.locator("tbody tr[data-row]").nth(i).waitFor();
    const inp = a.locator("tbody tr[data-row]").nth(i).locator("input").first();
    await inp.fill(t); await inp.press("Enter");
    await a.waitForTimeout(250);
  }
  await a.locator('tbody select[aria-label="Status"]').nth(0).selectOption("In Arbeit");
  await a.locator('tbody select[aria-label="Status"]').nth(1).selectOption("Offen");
  await a.waitForTimeout(600);
  check(await a.locator("tbody tr[data-row]").count() === 3, "Datenbank: 3 Zeilen inline angelegt");
  // Sortieren per Spaltenkopf
  await a.locator("thead button", { hasText: "Titel" }).click();
  const first = await a.locator("tbody tr[data-row]").first().locator("input").first().inputValue();
  check(first === "Angebot schreiben", "Datenbank: Sortierung nach Titel");
  // Filter-Chip
  await a.getByRole("button", { name: "Filter", exact: true }).click();
  const pop = a.locator("select.field");
  await pop.nth(0).selectOption({ label: "Status" });
  await pop.nth(2).selectOption("Offen");
  await a.getByRole("button", { name: "Filter anwenden" }).click();
  await a.waitForTimeout(300);
  check(await a.locator("tbody tr[data-row]").count() === 1, "Datenbank: Filter-Chip filtert");
  await theme(a, "dark"); await shot(a, "db-tabelle-filter-dark");
  await a.getByRole("button", { name: "Filter entfernen" }).click();
  // Auswahl + CSV
  await a.getByRole("checkbox", { name: "Alle auswählen" }).click();
  await a.getByText("3 ausgewählt").waitFor();
  const [dl] = await Promise.all([a.waitForEvent("download"), a.getByRole("button", { name: "CSV", exact: true }).click()]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  check(csv.includes("Titel;Status") && csv.includes("Website relaunchen"), "Datenbank: CSV-Export der Auswahl");
  await a.getByRole("button", { name: "Auswahl aufheben" }).click();
  // Detail-Sheet
  await a.locator("tbody tr[data-row]").first().hover();
  await a.locator("tbody tr[data-row]").first().getByRole("button", { name: "Öffnen" }).click();
  await a.getByText("Eintrag", { exact: true }).waitFor();
  await theme(a, "light"); await a.waitForTimeout(400); await shot(a, "db-sheet-light");
  await a.keyboard.press("Escape");
  // Kanban + Drag & Drop
  await a.getByRole("button", { name: "Kanban", exact: true }).click();
  await a.getByText("Website relaunchen").waitFor();
  await a.getByText("Website relaunchen").dragTo(a.getByText("Erledigt", { exact: true }));
  await a.waitForTimeout(1200);
  const status = await a.evaluate(async () => {
    const gs = await (await fetch("/api/guilds")).json();
    const ch = gs[0].channels.find((c) => c.name === "aufgaben");
    const t = await (await fetch(`/api/channels/${ch.id}/table`)).json();
    const r = await (await fetch(`/api/tables/${t.id}/rows`)).json();
    return r.rows.find((x) => x.data.title === "Website relaunchen")?.data.status;
  });
  check(status === "Erledigt", "Kanban: Karte per Drag & Drop verschoben");
  await shot(a, "db-kanban-light");
  await a.getByRole("button", { name: "Kalender", exact: true }).click();
  await a.getByRole("button", { name: "Heute", exact: true }).waitFor();
  ok("Kalender-Ansicht");
  await a.getByRole("button", { name: "Galerie", exact: true }).click();
  await a.locator("button.surface", { hasText: "Angebot schreiben" }).waitFor();
  ok("Galerie-Ansicht");
  await theme(a, "dark"); await shot(a, "db-galerie-dark");
  await a.getByRole("button", { name: "Tabelle", exact: true }).click();
});

// ------------------------------------------------------------------ Datenträger
const png = Buffer.from(await a.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 480; c.height = 320; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 480, 320); gr.addColorStop(0, "#7c6cff"); gr.addColorStop(1, "#22c3ee");
  g.fillStyle = gr; g.fillRect(0, 0, 480, 320); g.fillStyle = "#fff"; g.font = "bold 64px sans-serif"; g.fillText("Logo", 160, 180);
  return c.toDataURL("image/png").split(",")[1];
}), "base64");
await step("Datenträger", async () => {
  await a.getByText("datenträger").click();
  await a.getByText("Euer Datenträger ist leer").waitFor();
  ok("Datenträger: leerer Zustand mit Drop-Zone");
  await a.locator("input[type=file][multiple]").setInputFiles([
    { name: "logo.png", mimeType: "image/png", buffer: png },
    { name: "notizen.txt", mimeType: "text/plain", buffer: Buffer.from("Hallo Team\nZeile 2") },
    { name: "zahlen.csv", mimeType: "text/csv", buffer: Buffer.from("a;b\n1;2") },
  ]);
  await a.getByText("zahlen.csv").waitFor({ timeout: 10000 });
  await a.getByText("logo.png").waitFor();
  ok("Datenträger: 3 Dateien hochgeladen (Raster)");
  await a.locator("[draggable]", { hasText: "logo.png" }).click();
  await a.getByRole("dialog", { name: /Vorschau logo.png/ }).waitFor();
  await a.keyboard.press("ArrowRight");
  await a.getByRole("dialog", { name: /Vorschau notizen.txt/ }).waitFor();
  await a.getByText("Hallo Team").waitFor();
  ok("Lightbox: Bild-Vorschau und Blättern zur Text-Vorschau");
  await shot(a, "dateien-lightbox");
  await a.keyboard.press("Escape");
  await a.getByRole("button", { name: "Neuer Ordner" }).click();
  await a.getByLabel("Name des Ordners").fill("Verträge");
  await a.getByRole("button", { name: "Anlegen" }).click();
  await a.locator("nav[aria-label=Pfad]").getByText("Verträge").waitFor();
  await a.locator("input[type=file][multiple]").setInputFiles({ name: "vertrag.txt", mimeType: "text/plain", buffer: Buffer.from("Vertrag") });
  await a.getByText("vertrag.txt").waitFor({ timeout: 10000 });
  await a.locator("nav[aria-label=Pfad]").getByText("Datenträger").click();
  await a.getByText("Verträge", { exact: true }).waitFor();
  ok("Ordner angelegt, Datei darin, Breadcrumbs");
  await a.locator("[draggable]", { hasText: "notizen.txt" }).dragTo(a.locator("button", { hasText: "Verträge" }));
  await a.waitForTimeout(800);
  check(await a.locator("[draggable]", { hasText: "notizen.txt" }).count() === 0, "Datei per Drag & Drop in Ordner verschoben");
  await a.locator("[draggable]", { hasText: "logo.png" }).click({ modifiers: ["Control"] });
  await a.getByText(/1 ausgewählt/).waitFor();
  ok("Mehrfachauswahl");
  await theme(a, "light"); await shot(a, "dateien-raster-light");
  await a.getByRole("button", { name: "Auswahl aufheben" }).click();
  await a.getByRole("tab", { name: /Liste/ }).click();
  await a.locator("table").getByText("zahlen.csv").waitFor();
  ok("Listenansicht");
  await theme(a, "dark"); await shot(a, "dateien-liste-dark");
  await a.getByRole("tab", { name: /Raster/ }).click();
});

// ------------------------------------------------------------------ Wiki
await step("Wiki", async () => {
  await a.getByText("wiki", { exact: true }).click();
  await a.getByText("Euer Wiki ist noch leer").waitFor();
  await a.getByTitle("Neue Seite").first().click();
  await a.getByLabel("Seitentitel").fill("Handbuch");
  await a.locator("textarea").fill("Einleitung\n\n## Ablauf\n\nText\n\n## Checkliste\n\n- [ ] Vertrag senden\n- [ ] Kickoff\n\n### Details\n\nmehr");
  await a.locator("textarea").press("Control+End");
  await a.getByRole("button", { name: "Fett" }).click();
  await a.getByText("Gespeichert").waitFor({ timeout: 6000 });
  ok("Wiki: Autosave mit Anzeige");
  await shot(a, "wiki-editor-dark");
  await a.getByRole("button", { name: "Speichern" }).click();
  await a.getByText("Auf dieser Seite").waitFor();
  ok("Wiki: Inhaltsverzeichnis aus Überschriften");
  await a.locator('article input[type="checkbox"]').first().click();
  await a.waitForTimeout(700);
  const content = await a.evaluate(async () => {
    const gs = await (await fetch("/api/guilds")).json();
    const ch = gs[0].channels.find((c) => c.name === "wiki");
    const ds = await (await fetch(`/api/channels/${ch.id}/docs`)).json();
    return (await (await fetch(`/api/docs/${ds[0].id}`)).json()).content;
  });
  check(content.includes("- [x] Vertrag senden"), "Wiki: Aufgabe im Lesemodus abgehakt und gespeichert");
  await theme(a, "light"); await shot(a, "wiki-lesen-light");
  await a.locator("nav").getByText("Handbuch").hover();
  await a.getByRole("button", { name: "Unterseite anlegen" }).first().click();
  await a.getByLabel("Seitentitel").waitFor();
  await a.getByLabel("Seitentitel").fill("Handbuch/Onboarding");
  await a.locator("textarea").fill("Willkommen!");
  await a.getByRole("button", { name: "Speichern" }).click();
  await a.locator("nav").getByText("Onboarding").waitFor();
  ok("Wiki: Unterseite im Seitenbaum");
  await theme(a, "dark");
});

// ------------------------------------------------------------------ Direktanruf
async function mountIncoming(p) {
  await p.evaluate(async () => {
    const src = await (await fetch("/src/main.tsx")).text();
    const rd = src.match(/"(\/node_modules\/\.vite\/deps\/react-dom_client\.js[^"]*)"/)[1];
    const v = rd.split("?")[1];
    const RD = await import(rd); const createRoot = RD.createRoot ?? RD.default.createRoot;
    const RM = await import(`/node_modules/.vite/deps/react.js?${v}`); const React = RM.createElement ? RM : RM.default;
    const IC = await import("/src/call/IncomingCall.tsx");
    const el = document.createElement("div"); document.body.appendChild(el);
    createRoot(el).render(React.createElement(IC.default));
  });
}
await step("Direktanruf", async () => {
  const benId = await b.evaluate(async () => (await (await fetch("/api/me")).json()).id);
  const dmId = await a.evaluate(async (id) => (await (await fetch("/api/dms", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userIds: [id] }) })).json()).id, benId);
  await a.waitForTimeout(800);
  await a.evaluate(async (id) => { const m = await import("/src/call/calls.ts"); await m.startDmCall(id); }, dmId);
  await a.getByText("Rufe an …").waitFor({ timeout: 10000 });
  await b.getByText("Eingehender Anruf").waitFor({ timeout: 10000 });
  ok("Direktanruf: Anrufer sieht „Rufe an“, Angerufener klingelt");
  await shot(b, "call-eingehend-dark");
  await theme(b, "light"); await shot(b, "call-eingehend-light"); await theme(b, "dark");
  await b.getByRole("button", { name: "Ablehnen" }).click();
  await a.getByText(/hat den Anruf abgelehnt/).waitFor({ timeout: 8000 });
  await a.getByText("Rufe an …").waitFor({ state: "detached", timeout: 5000 });
  ok("Direktanruf: Ablehnen beendet das Klingeln beim Anrufer");
  await a.waitForTimeout(1500);
  await a.evaluate(async (id) => { const m = await import("/src/call/calls.ts"); await m.startDmCall(id); }, dmId);
  await b.getByRole("button", { name: "Annehmen" }).click({ timeout: 10000 });
  await a.getByText("Rufe an …").waitFor({ state: "detached", timeout: 10000 });
  const inCall = await b.evaluate(async () => { const v = await import("/src/voice.ts"); return !!v.useVoice.getState().room; });
  check(inCall, "Direktanruf: Annehmen verbindet beide");
  for (const p of [a, b]) await p.evaluate(async () => { const v = await import("/src/voice.ts"); await v.leaveVoice(); }).catch(() => {});
});

// ------------------------------------------------------------------ Sprachkanal
await step("Sprachkanal", async () => {
  for (const p of [a, b]) await p.evaluate(async () => { const gs = await (await fetch("/api/guilds")).json(); const { useStore } = await import("/src/store.ts"); useStore.getState().select(gs[0].id); });
  for (const p of [a, b]) {
    await p.getByText("Allgemein", { exact: true }).click();
    await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  }
  await a.waitForTimeout(3000);
  check(await a.locator(".min-h-40").count() >= 2, "Call: Kacheln für beide Teilnehmer");
  await a.getByRole("button", { name: "Stummschalten", exact: true }).last().click();
  await a.getByRole("button", { name: "Mikrofon einschalten" }).waitFor();
  ok("Call: Stummschalten über die Steuerleiste");
  await a.getByRole("button", { name: "Kamera einschalten" }).click();
  await b.waitForFunction(() => [...document.querySelectorAll("video")].some((v) => v.videoWidth > 0), null, { timeout: 15000 });
  ok("Call: Kamera kommt beim anderen an");
  await a.getByRole("button", { name: "Hintergrund-Effekte" }).click();
  await a.getByText("Video-Hintergrund").waitFor();
  await shot(a, "call-effekte-dark");
  await a.keyboard.press("Escape"); await a.mouse.click(700, 200);
  // Bildschirm teilen (falls der Browser es ohne Dialog erlaubt)
  const shared = await b.evaluate(async () => { const v = await import("/src/voice.ts"); try { await v.toggleScreen("720p30"); return true; } catch { return false; } });
  if (shared) {
    await a.waitForTimeout(3000);
    await theme(a, "light"); await shot(a, "call-bildschirm-light"); await theme(a, "dark");
    ok("Call: Bildschirmfreigabe groß mit Teilnehmerleiste");
  } else console.log("– Bildschirmfreigabe im Headless-Browser nicht verfügbar (übersprungen)");
  await b.hover("body");
  await theme(a, "dark"); await shot(a, "call-kacheln-dark");
  await a.getByRole("button", { name: "Auflegen" }).click();
  await a.getByRole("button", { name: "Sprachkanal beitreten" }).waitFor();
  ok("Call: Verlassen");
  await theme(a, "light"); await shot(a, "call-lobby-light");
});

await browser.close();
console.log(failed ? `✗ ${failed} Fehler` : "Workspace-E2E fertig");
process.exit(failed ? 1 : 0);
