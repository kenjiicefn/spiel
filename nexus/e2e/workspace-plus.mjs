// Workspace Plus: Formeln/Rollups/Relationen, gespeicherte Ansichten, Gruppierung, Formular + öffentlicher Link,
// Wiki-Versionen/Kommentare/Vorlagen/Slash-Menü, Datei-Freigabe, Papierkorb, Speicher.
// node e2e/workspace-plus.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-workspace-plus";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0, page;
const ok = (m) => console.log("✓", m);
const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) failed++; };
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); await page.screenshot({ path: `${SHOTS}/FEHLER-${name}.png` }).catch(() => {}); } };
const shot = (n) => page.screenshot({ path: `${SHOTS}/${n}.png` });
const theme = async (t) => { await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await page.waitForTimeout(400); };
const J = (path, method = "GET", body) => page.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { status: r.status, data: d };
}, [path, method, body]);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
page = await ctx.newPage();
page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
await page.goto(BASE);
await page.getByText("Registrieren").click();
const inputs = page.locator("form input");
await inputs.nth(0).fill("plus" + rnd); await inputs.nth(1).fill("PLUS" + rnd); await inputs.nth(2).fill("passwort123");
await page.getByRole("button", { name: "Weiter" }).click();
await page.getByTitle("Server hinzufügen").click();
await page.locator("input").last().fill("Plus " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();
const gs = (await J("/guilds")).data; const g = gs[0];
const ch = (n) => g.channels.find((c) => c.name === n);

// ---------------- Datenbank
let tid;
await step("DB-Setup", async () => {
  const dbCh = ch("aufgaben");
  const full = (await J(`/channels/${dbCh.id}/table`)).data;
  tid = full.id;
  const tf = full.fields[0].id;
  const fields = [...full.fields,
    { id: "fpreis", name: "Preis", type: "number" },
    { id: "fmenge", name: "Menge", type: "number" },
    { id: "fsumme", name: "Summe", type: "formula", formula: "{Preis} * {Menge}" }];
  const up = await J(`/tables/${tid}`, "PATCH", { fields });
  check(up.status === 200, "Formelfeld wird gespeichert (" + up.status + ")");
  const bad = await J(`/tables/${tid}`, "PATCH", { fields: [...fields, { id: "fx", name: "Zyklus", type: "formula", formula: "{Zyklus} + 1" }] });
  check(bad.status === 400, "Zyklische Formel wird abgelehnt");
  for (const [n, p, m] of [["A", 10, 2], ["B", 5, 4], ["C", 7, 1]]) await J(`/tables/${tid}/rows`, "POST", { [tf]: n, fpreis: p, fmenge: m });
  const rows = (await J(`/tables/${tid}/rows`)).data;
  const sums = rows.rows.map((r) => r.computed?.fsumme).sort((x, y) => x - y);
  check(JSON.stringify(sums) === "[7,20,20]", "Formel berechnet Summe pro Zeile: " + sums);
});
await step("DB-UI", async () => {
  await page.getByText("aufgaben", { exact: true }).click();
  await page.getByText("Summe").first().waitFor();
  ok("Formelspalte sichtbar");
  await page.getByText("140").first().waitFor({ timeout: 1500 }).catch(() => {});
  await page.getByRole("tab", { name: /Formular/ }).click().catch(async () => { await page.getByText("Formular", { exact: true }).first().click(); });
  await page.waitForTimeout(500);
  await shot("db-formular-dark");
  ok("Formular-Ansicht öffnet");
  await page.getByText("Tabelle", { exact: true }).first().click().catch(() => {});
  await page.waitForTimeout(300);
  await shot("db-tabelle-dark");
  await theme("light"); await shot("db-tabelle-light"); await theme("dark");
});
await step("Formular-Link", async () => {
  const f = await J(`/tables/${tid}/form`, "PUT", { enabled: true, title: "Anfrage", description: "Sag uns, was du brauchst.", fieldIds: [(await J(`/tables/${tid}`)).data?.fields?.[0]?.id ?? "title"], requiredIds: [], submitLabel: "Senden" });
  check(f.status < 300, "Formular aktivierbar");
  const fpath = f.data.path;
  check(!!fpath, "Formular-Link vorhanden");
  const html = await (await fetch(BASE + fpath)).text();
  check(html.includes("Anfrage"), "Öffentliches Formular liefert HTML");
  const np = await ctx.newPage(); await np.goto(BASE + fpath); await np.screenshot({ path: `${SHOTS}/public-form.png` }); await np.close();
  const miss = await fetch(`${BASE}/api/public/forms/nope-${rnd}`);
  check(miss.status === 404, "Unbekannter Formular-Token: 404");
});
await step("Ansicht+Import+Export", async () => {
  const v = await J(`/tables/${tid}/views`, "POST", { name: "Teuer", config: { view: "table", filters: [], sort: null } });
  check(v.status < 300, "Ansicht speichern (" + v.status + ")");
  const imp = await J(`/tables/${tid}/import`, "POST", { csv: "Titel;Preis;Menge\n=cmd|x;3,5;2\nNeu;9;1" });
  check(imp.status === 200, "CSV-Import (" + imp.status + ")");
  const txt = (await J(`/tables/${tid}/export`)).data;
  check(typeof txt === "string" && txt.includes("'=cmd") && !/(^|;|\n)=cmd/.test(txt), "CSV-Export entschärft Formeln");
});

// ---------------- Wiki
let did;
await step("Wiki", async () => {
  await page.getByText("wiki", { exact: true }).click();
  await page.getByText("Euer Wiki ist noch leer").waitFor();
  await page.getByTitle("Neue Seite").first().click();
  await page.getByLabel("Seitentitel").fill("Plus-Seite");
  await page.locator("textarea").first().click();
  await page.keyboard.type("/");
  await page.getByText("Überschrift 1").first().waitFor({ timeout: 4000 });
  await shot("wiki-slash-dark");
  ok("Slash-Menü erscheint");
  await page.keyboard.press("Escape");
  await page.locator("textarea").first().fill("# Plus\n\nErste Fassung [[Zweite]]");
  await page.waitForTimeout(1800);
  await page.locator("textarea").first().fill("# Plus\n\nZweite Fassung");
  await page.waitForTimeout(1800);
  const wch = ch("wiki");
  const docs = (await J(`/channels/${wch.id}/docs`)).data;
  did = docs[0].id;
  const vs = (await J(`/docs/${did}/versions`)).data;
  check(vs.length >= 1, "Wiki-Versionen werden automatisch angelegt (" + vs.length + ")");
  const c = await J(`/docs/${did}/comments`, "POST", { body: "Gut so" });
  check(c.status < 300, "Kommentar anlegen");
  await page.getByLabel(/Versionen/).first().click().catch(() => page.getByTitle(/Versionen/).first().click());
  await page.waitForTimeout(600);
  await shot("wiki-versionen-dark");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Speichern" }).click();
  await page.getByRole("button", { name: "Bearbeiten", exact: true }).waitFor();
  const dl = page.waitForEvent("download", { timeout: 4000 });
  await page.getByLabel("Als Markdown exportieren").click().catch(() => page.getByTitle("Als Markdown exportieren").click());
  check((await dl).suggestedFilename().endsWith(".md"), "Markdown-Export lädt .md");
});

// ---------------- Dateien
await step("Dateien", async () => {
  await page.getByText("datenträger").click();
  await page.getByText("Euer Datenträger ist leer").waitFor();
  await page.locator("input[type=file][multiple]").first().setInputFiles({ name: "notiz.txt", mimeType: "text/plain", buffer: Buffer.from("Das Mondfinsternis-Protokoll") });
  await page.getByText("notiz.txt").first().waitFor();
  ok("Datei hochgeladen");
  let fid; for (let i = 0; i < 40 && !fid; i++) { fid = (await J(`/guilds/${g.id}/files?folder=/`)).data.files?.[0]?.id; if (!fid) await page.waitForTimeout(250); }
  const sh = await J(`/files/${fid}/shares`, "POST", { password: "geheim1", maxDownloads: 2 });
  check(sh.status < 300 && sh.data.path, "Freigabelink erstellt");
  const pub = await fetch(BASE + sh.data.path); const html = await pub.text();
  check(pub.status === 200 && /Passwort/i.test(html) && !html.includes("Mondfinsternis"), "Öffentliche Seite fragt Passwort, leakt nichts");
  const trav = await fetch(`${BASE}/api/public/share/..%2F..%2Fetc%2Fpasswd`);
  check(trav.status === 404 || trav.status === 400, "Pfadtraversal im Token: " + trav.status);
  const s = await J(`/guilds/${g.id}/files?folder=/&q=Mondfinsternis`);
  check(s.data.files.length === 1, "Volltextsuche findet Inhalt");
  await page.getByText("notiz.txt").first().hover();
  await page.getByLabel("Teilen").first().click();
  await page.getByText("Datei teilen").waitFor();
  await shot("files-share-dark");
  ok("Teilen-Dialog");
  await page.keyboard.press("Escape");
  await page.getByText("notiz.txt").first().hover();
  await page.getByLabel("Löschen").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Löschen", exact: true }).click();
  await page.getByText("Euer Datenträger ist leer").waitFor();
  await page.getByLabel(/Papierkorb/).click();
  await page.getByText("notiz.txt").waitFor();
  await shot("files-trash-dark");
  await page.getByRole("button", { name: "Wiederherstellen" }).click();
  await page.keyboard.press("Escape");
  await page.getByText("notiz.txt").first().waitFor();
  ok("Papierkorb: gelöscht und wiederhergestellt");
  await page.getByLabel("Speicher").click();
  await page.getByText("Wofür euer Datenträger Platz braucht").waitFor();
  await shot("files-storage-dark");
  ok("Speicher-Übersicht");
});

await browser.close();
console.log(failed ? `\n${failed} Fehler` : "\nAlles grün");
process.exit(failed ? 1 : 0);
