// Claude-Schnellaktionen (Assist) in Modulen: Menü, Vorschau, Bearbeiten, Übernehmen/Verwerfen, Fehler, Rechte, Themes, Mobil.
// ACHTUNG: Claude ist ein FAKE (e2e/assist-fake-claude.mjs). Qualität echter Claude-Antworten wird hier NICHT getestet.
// Voraussetzung: Server mit CLAUDE_BIN=e2e/assist-fake-claude.mjs. node e2e/assist.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = await import("node:fs");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-assist";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };
let pages = [];
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/FEHLER-${name}-${i}.png` }).catch(() => {}); } };

const browser = await chromium.launch();
const mk = async (vp = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name); await inputs.nth(1).fill(name.toUpperCase()); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const theme = async (p, t) => { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(700); };
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const api = (p, path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const hub = (p, gid, h) => p.evaluate(async ([gid, h]) => { const { useStore } = await import("/src/store.ts"); useStore.getState().select(gid, "hub:" + h); }, [gid, h]);
const openChannel = (p, cid) => p.evaluate(async (cid) => {
  const { useStore } = await import("/src/store.ts");
  for (let i = 0; i < 60 && !useStore.getState().guilds.some((g) => g.channels.some((c) => c.id === cid)); i++) await new Promise((r) => setTimeout(r, 250));
  const st = useStore.getState(); const g = st.guilds.find((g) => g.channels.some((c) => c.id === cid)); st.select(g.id, cid);
}, cid);
/** Menü öffnen und Eintrag wählen */
async function pick(p, testId, action) {
  await p.getByTestId(testId).first().click();
  await p.getByTestId("assist-popup").waitFor();
  await p.getByTestId(`assist-item-${action}`).click();
}
async function openCompany(p) {
  if (await p.getByTestId("assist-crm").count()) return;
  await hub(p, gid, "crm"); await p.getByRole("tab", { name: "Firmen" }).click();
  await p.getByText("Müller Maschinenbau GmbH").first().click();
  await p.getByTestId("assist-crm").first().waitFor();
}
const dlg = (p) => p.getByTestId("assist-dialog");
const ready = (p) => p.locator('[data-testid="assist-dialog"][data-phase="ready"]').waitFor({ timeout: 25000 });

const a = await mk(), b = await mk();
pages = [a, b];
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Assisthaus " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const guild = (await api(a, "/guilds")).json[0]; const gid = guild.id;
const general = guild.channels.find((c) => c.type === "text").id;
const invite = (await api(a, `/guilds/${gid}/invites`, "POST", {})).json.code;
await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
ok("Zwei Nutzer, Server");

// Anna hat noch kein Abo -> Menü zeigt Hinweis, Einträge deaktiviert
const me = (await api(a, "/me")).json;
const company = (await api(a, `/guilds/${gid}/companies`, "POST", { name: "Müller Maschinenbau GmbH", email: "info@mueller.test", city: "Köln" })).json;
await api(a, `/guilds/${gid}/activities`, "POST", { type: "note", body: "Telefonat: Wartungsvertrag gewünscht.", company_id: company.id });
const task = (await api(a, `/guilds/${gid}/tasks`, "POST", { title: "Angebot nachfassen", description: "ruf an", assignee_id: me.id, due_date: "2026-01-01" })).json;

await step("kein-abo", async () => {
  await hub(a, gid, "crm"); await a.getByRole("tab", { name: "Firmen" }).click();
  await a.getByText("Müller Maschinenbau GmbH").first().click();
  await a.getByRole("heading", { name: "Müller Maschinenbau GmbH" }).waitFor();
  await a.getByTestId("assist-crm").click();
  await a.getByTestId("assist-unavailable").waitFor();
  check(await a.getByTestId("assist-item-crm.summary").isDisabled(), "ohne Abo: Einträge deaktiviert, Hinweis sichtbar");
  await shot(a, "01-kein-abo");
  await a.keyboard.press("Escape");
});

check((await api(a, "/me/claude-abo", "PUT", { token: TOKEN })).status === 200, "Claude-Abo (Fake) verbunden");

await step("crm-summary", async () => {
  await a.reload();
  await hub(a, gid, "crm"); await a.getByRole("tab", { name: "Firmen" }).click();
  await a.getByText("Müller Maschinenbau GmbH").first().click();
  await a.getByRole("heading", { name: "Müller Maschinenbau GmbH" }).waitFor();
  await pick(a, "assist-crm", "crm.summary");
  await dlg(a).waitFor();
  await ready(a);
  check((await dlg(a).locator("textarea").first().inputValue()).includes("Müller Maschinenbau GmbH"), "Kundenzusammenfassung als Vorschau");
  await shot(a, "02-crm-summary-dark");
  await theme(a, "light"); await shot(a, "03-crm-summary-light"); await theme(a, "dark");
  const ta = dlg(a).locator("textarea").first();
  if (await ta.count()) await ta.fill("Bearbeitet: wichtiger Kunde.");
  await a.getByTestId("assist-apply").click();
  await a.getByText("Als Notiz im Verlauf gespeichert").first().waitFor({ timeout: 8000 });
  const acts = (await api(a, `/guilds/${gid}/activities?company_id=${company.id}`)).json;
  check(acts.some((x) => (x.body ?? "").includes("Bearbeitet: wichtiger Kunde.")), "Übernommen: Notiz im Verlauf (bearbeiteter Text)");
});

await step("verwerfen", async () => {
  await pick(a, "assist-crm", "crm.summary"); await dlg(a).waitFor(); await ready(a);
  const n0 = (await api(a, `/guilds/${gid}/activities?company_id=${company.id}`)).json.length;
  await a.getByTestId("assist-discard").click();
  await dlg(a).waitFor({ state: "detached" });
  check((await api(a, `/guilds/${gid}/activities?company_id=${company.id}`)).json.length === n0, "Verwerfen ändert nichts");
});

await step("angebot", async () => {
  await pick(a, "assist-crm", "crm.invoice_draft");
  await dlg(a).waitFor();
  const start = a.getByTestId("assist-start"); if (await start.count()) await start.click();
  await ready(a);
  await shot(a, "04-angebot-vorschau");
  check((await dlg(a).locator("input").count()) >= 3, "Angebotsposten editierbar");
  await a.getByTestId("assist-apply").click();
  await a.waitForTimeout(1500);
  const docs = (await api(a, `/guilds/${gid}/documents`)).json;
  const d = (docs.items ?? docs).find?.((x) => x.company_id === company.id);
  check(d && d.status === "draft", "Angebot als Entwurf angelegt (nicht versendet)");
});

await step("fehler", async () => {
  const bad = (await api(a, `/guilds/${gid}/companies`, "POST", { name: "Fehler AG" })).json;
  await api(a, `/guilds/${gid}/activities`, "POST", { type: "note", body: "FAKE_FAIL", company_id: bad.id });
  await a.reload();
  await hub(a, gid, "crm"); await a.getByRole("tab", { name: "Firmen" }).click();
  await a.getByText("Fehler AG").first().click();
  await a.getByTestId("assist-crm").first().waitFor();
  await pick(a, "assist-crm", "crm.summary");
  await a.getByTestId("assist-error").waitFor({ timeout: 25000 });
  await shot(a, "05-fehler");
  check(await a.getByTestId("assist-retry").isVisible(), "Fehlerzustand mit Wiederholen");
  await a.keyboard.press("Escape");
});

await step("aufgabe", async () => {
  await hub(a, gid, "tasks");
  await a.getByText("Angebot nachfassen").first().click();
  await pick(a, "assist-task", "task.refine");
  await dlg(a).waitFor(); await ready(a);
  await shot(a, "06-task-refine");
  await a.getByTestId("assist-apply").click();
  await a.waitForTimeout(1500);
  const tj = (await api(a, `/guilds/${gid}/tasks/${task.id}`)).json; const t = tj?.task ?? tj;
  check(t && t.description && t.description !== "ruf an", "Aufgabenbeschreibung aktualisiert");
});

await step("wochenplan", async () => {
  await a.keyboard.press("Escape").catch(() => {});
  await hub(a, gid, "tasks");
  await pick(a, "assist-tasks", "task.weekplan");
  await dlg(a).waitFor();
  const start = a.getByTestId("assist-start"); if (await start.count()) await start.click();
  await ready(a);
  await shot(a, "07-wochenplan");
  await a.getByTestId("assist-discard").click();
});

await step("chat", async () => {
  for (const m of ["Wir brauchen einen neuen Lieferanten.", "Lieferant A ist günstiger als B.", "Dann nehmen wir Lieferant A."]) await api(a, `/channels/${general}/messages`, "POST", { content: m });
  await openChannel(a, general);
  await a.waitForTimeout(800);
  await pick(a, "assist-chat", "chat.thread_summary");
  await dlg(a).waitFor();
  const start = a.getByTestId("assist-start"); if (await start.count()) await start.click();
  await ready(a);
  await shot(a, "08-chat-summary");
  const before = (await api(a, `/channels/${general}/messages`)).json?.length ?? 0;
  await a.getByTestId("assist-apply").click();
  await a.waitForTimeout(1500);
  const after = (await api(a, `/channels/${general}/messages`)).json?.length ?? 0;
  check(after === before + 1, "Chat-Zusammenfassung erst nach Klick gepostet");
});

await step("rechte-ben", async () => {
  await hub(b, gid, "crm");
  await b.waitForTimeout(800);
  const r = await api(b, `/guilds/${gid}/assist/run`, "POST", { action: "crm.summary", ref: { company_id: company.id } });
  check(r.status === 400 || r.status === 403, "Ben ohne Abo: Start abgelehnt (" + r.status + ")");
});

await step("tastatur", async () => {
  await openChannel(a, general);
  await a.getByTestId("assist-chat").focus();
  await a.keyboard.press("Enter");
  await a.getByTestId("assist-popup").waitFor();
  await a.keyboard.press("ArrowDown"); await a.keyboard.press("Escape");
  await a.getByTestId("assist-popup").waitFor({ state: "detached" });
  check(await a.getByTestId("assist-chat").evaluate((el) => document.activeElement === el), "Menü per Tastatur, Esc gibt Fokus zurück");
});

await step("mobil", async () => {
  const m = await mk({ width: 390, height: 800 });
  pages = [m];
  await m.goto(BASE);
  // Session von Anna übernehmen: neu einloggen
  await m.getByText(/Anmelden|Login/).first().click().catch(() => {});
  const inputs = m.locator("form input");
  await inputs.nth(0).fill("anna" + rnd); await inputs.nth(1).fill("passwort123");
  await m.getByRole("button", { name: /Anmelden|Weiter/ }).click();
  await m.waitForTimeout(1500);
  await hub(m, gid, "crm"); await m.waitForTimeout(500);
  await m.getByRole("tab", { name: "Firmen" }).click();
  await m.getByText("Müller Maschinenbau GmbH").first().click();
  await m.getByTestId("assist-crm").first().click();
  await m.getByTestId("assist-popup").waitFor();
  await shot(m, "09-mobil-menue");
  await m.getByTestId("assist-item-crm.summary").click();
  await ready(m);
  await shot(m, "10-mobil-vorschau");
  const box = await dlg(m).boundingBox();
  check(box && box.x >= 0 && box.x + box.width <= 391, "Mobil: Dialog passt in den Viewport");
});

await browser.close();
console.log(failed ? `\n${failed} Fehler` : "\nAlles grün");
process.exit(failed ? 1 : 0);
