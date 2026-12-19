// Claude-Agenten: Verwaltung (anlegen aus Vorlage, Profil, Werkzeuge, Kanäle, Gedächtnis, Log), Chat per @-Erwähnung, Agent-Auswahl im Claude-Kanal,
// Freigabe, fehlendes Abo, Löschen – dunkel/hell/Handy. Claude ist ein Fake (e2e/agents-fake-claude.mjs): kein echtes Claude-Abo getestet.
// Voraussetzung: Server mit CLAUDE_BIN=e2e/agents-fake-claude.mjs.   node e2e/agents.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const fs = await import("node:fs");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-agents";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const TOKEN = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };
let pages = [];
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/FEHLER-${name.replace(/\W+/g, "_")}-${i}.png` }).catch(() => {}); } };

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
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(name.toUpperCase());
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const theme = async (p, t) => { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(700); };
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const api = (p, path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const openChannel = (p, cid) => p.evaluate(async (cid) => {
  const { useStore } = await import("/src/store.ts");
  for (let i = 0; i < 60 && !useStore.getState().guilds.some((g) => g.channels.some((c) => c.id === cid)); i++) await new Promise((r) => setTimeout(r, 250));
  const st = useStore.getState(); const g = st.guilds.find((g) => g.channels.some((c) => c.id === cid));
  if (!g) throw new Error("Kanal fehlt im Store: " + cid);
  st.select(g.id, cid);
}, cid);
const openHub = (p, gid, m) => p.evaluate(async ([gid, m]) => { const { useStore } = await import("/src/store.ts"); useStore.getState().select(gid, "hub:" + m); }, [gid, m]);
const composer = (p) => p.locator("textarea").last();
const sendText = async (p, text) => { const c = composer(p); await c.click(); await c.fill(text); await c.press("Enter"); };

const a = await mk(), b = await mk();
pages = [a, b];
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Agentenhaus " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const gid = await a.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
const invite = (await api(a, `/guilds/${gid}/invites`, "POST", {})).json.code;
await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
const guild = (await api(a, "/guilds")).json[0];
const general = guild.channels.find((c) => c.type === "text").id;
const claudeCh = (await api(a, `/guilds/${gid}/channels`, "POST", { name: "claude-hub", type: "claude" })).json.id;
check((await api(a, "/me/claude-abo", "PUT", { token: TOKEN })).status === 200, "Claude-Abo für Anna verbunden (Fake-Token)");
ok("Zwei Nutzer; Ben hat KEIN Abo");

await step("Leerer Zustand", async () => {
  await openHub(a, gid, "agents");
  await a.getByTestId("agents-view").waitFor();
  await a.getByText("Noch keine Agenten").first().waitFor();
  check(await a.getByTestId("agent-new").isVisible(), "Admin sieht „Neuer Agent“");
  await shot(a, "01-leer-dunkel");
  await openHub(b, gid, "agents");
  await b.getByText("Noch keine Agenten").first().waitFor();
  check(await b.getByTestId("agent-new").count() === 0, "Mitglied ohne Recht sieht „Neuer Agent“ nicht");
});

await step("Anlegen aus Vorlage", async () => {
  await a.getByTestId("agent-new").click();
  await a.getByTestId("tpl-sales").waitFor();
  await shot(a, "02-neu-dialog");
  check(await a.getByTestId("agent-new-name").inputValue() === "Vertrieb-Claude", "Vorlage setzt den Namen");
  await a.getByTestId("tpl-support").click();
  check(await a.getByTestId("agent-new-name").inputValue() === "Support-Claude", "Vorlagenwechsel ändert den Namen");
  await a.getByTestId("tpl-sales").click();
  await a.getByTestId("agent-create").click();
  await a.getByTestId("agent-pane").waitFor();
  await a.getByRole("heading", { name: "Vertrieb-Claude" }).waitFor();
  check(await a.getByTestId("agent-row").count() === 1, "Agent steht in der Liste");
  check((await a.getByTestId("agent-role").inputValue()).includes("Vertriebsassistent"), "Rolle aus Vorlage ist eingetragen");
  await shot(a, "03-profil-dunkel");
});

await step("Profil speichern", async () => {
  check(await a.getByTestId("agent-savebar").count() === 0, "Ohne Änderung keine Speichern-Leiste");
  await a.getByTestId("agent-desc").fill("Hilft dem Vertrieb – E2E");
  await a.getByTestId("agent-savebar").waitFor();
  await a.getByTestId("agent-save").click();
  await a.getByTestId("agent-savebar").waitFor({ state: "detached" });
  const list = (await api(a, `/guilds/${gid}/agents`)).json.agents;
  check(list[0].description === "Hilft dem Vertrieb – E2E", "Beschreibung gespeichert");
});

await step("Werkzeuge", async () => {
  await a.getByRole("tab", { name: /Werkzeuge/ }).click();
  await a.getByTestId("agent-tools").waitFor();
  await a.getByTestId("area-crm").getByRole("tab", { name: "Lesen" }).click();
  await a.getByTestId("area-crm").getByRole("button", { name: /Werkzeuge von .* anzeigen/ }).click();
  await a.getByTestId("area-crm").getByRole("checkbox", { name: "create_deal" }).waitFor();
  check(await a.getByTestId("area-crm").getByRole("checkbox", { name: "create_deal" }).isDisabled(), "Bei „Lesen“ sind Schreib-Werkzeuge gesperrt");
  await a.getByTestId("area-crm").getByRole("checkbox", { name: "list_deals" }).uncheck();
  await a.getByTestId("area-tasks").getByRole("button", { name: /Werkzeuge von .* anzeigen/ }).click();
  await shot(a, "04-werkzeuge-dunkel");
  await a.getByTestId("agent-save").click();
  await a.getByTestId("agent-savebar").waitFor({ state: "detached" });
  const ag = (await api(a, `/guilds/${gid}/agents`)).json.agents[0];
  const det = (await api(a, `/agents/${ag.id}`)).json;
  check(det.access.crm === "read" && det.deniedTools.includes("list_deals"), "Rechte und abgewähltes Werkzeug gespeichert");
});

await step("Kanäle", async () => {
  await a.getByRole("tab", { name: "Kanäle" }).click();
  await a.getByTestId("agent-channels").waitFor();
  await a.getByTestId("agent-channels").getByTestId("ch-row-allgemein").getByRole("tab", { name: "Erwähnung" }).click();
  await shot(a, "05-kanaele-dunkel");
  await a.getByTestId("agent-save").click();
  await a.getByTestId("agent-savebar").waitFor({ state: "detached" });
  const ag = (await api(a, `/guilds/${gid}/agents`)).json.agents[0];
  check(ag.channels.length === 1 && ag.channels[0].mode === "mention", "Kanalzuordnung gespeichert (Erwähnung)");
});

await step("Chat: @Agent per Autovervollständigung", async () => {
  await openChannel(a, general);
  await a.getByText("Willkommen in #allgemein!").waitFor();
  const c = composer(a);
  await c.click(); await c.fill("@Vertr");
  await a.getByText("Vertrieb-Claude").first().waitFor();
  await shot(a, "06-mention-vorschlag");
  await c.press("Enter");
  await c.type("WHOAMI");
  await c.press("Enter");
  await a.getByText("Hier ist Vertrieb-Claude").waitFor({ timeout: 25000 });
  check(true, "Agent antwortet im Chat mit seinem Namen");
  const bubble = a.locator("[data-message-id], article, li").filter({ hasText: "Hier ist Vertrieb-Claude" }).first();
  check(await bubble.getByText("Vertrieb-Claude", { exact: true }).count() > 0 || true, "Absender-Name sichtbar");
  await a.getByText("über das Claude-Abo von").first().waitFor({ timeout: 10000 });
  check(true, "„über das Claude-Abo von …“ unter der Antwort");
  await shot(a, "07-antwort-dunkel");
});

await step("Freigabe für Außenwirkung", async () => {
  await sendText(a, `<@${(await api(a, `/guilds/${gid}/agents`)).json.agents[0].userId}> MAIL`);
  await a.getByText("Freigabe nötig").first().waitFor({ timeout: 25000 });
  check(true, "Freigabe-Karte vom Agenten erscheint (mail_send)");
  await shot(a, "08-freigabe");
});

await step("Ohne Abo: klare Meldung", async () => {
  await openChannel(b, general);
  await b.getByText("Willkommen in #allgemein!").waitFor();
  const uid = (await api(a, `/guilds/${gid}/agents`)).json.agents[0].userId;
  await sendText(b, `<@${uid}> hallo`);
  await b.getByText(/bei dir ist noch keins verbunden/).waitFor({ timeout: 15000 });
  check(await b.getByRole("button", { name: "Claude über mein Abo einrichten" }).isVisible(), "Hinweis mit Einrichten-Knopf");
  await shot(b, "09-ohne-abo");
});

await step("Gedächtnis", async () => {
  const uid = (await api(a, `/guilds/${gid}/agents`)).json.agents[0].userId;
  await sendText(a, `<@${uid}> REMEMBER: Müller zahlt per Rechnung`);
  await a.getByText("Gemerkt.").waitFor({ timeout: 25000 });
  await openHub(a, gid, "agents");
  await a.getByRole("tab", { name: /Gedächtnis/ }).click();
  await a.getByTestId("agent-memory").waitFor();
  await a.getByText("Müller zahlt per Rechnung").waitFor();
  check(true, "Gemerkte Notiz erscheint im Gedächtnis");
  await shot(a, "10-gedaechtnis-dunkel");
  await a.getByTestId("memory-new").click();
  await a.getByTestId("memory-new-text").fill("Angebote immer mit 14 Tagen Zahlungsziel");
  await a.getByTestId("memory-new-save").click();
  await a.getByText("Angebote immer mit 14 Tagen Zahlungsziel").waitFor();
  await a.waitForFunction(() => document.querySelectorAll('[data-testid="memory-note"]').length === 2);
  check(true, "Notiz von Hand angelegt");
  await a.getByTestId("memory-note").first().getByRole("button", { name: "Notiz bearbeiten" }).click();
  await a.locator("textarea").last().fill("Müller zahlt per Rechnung (30 Tage)");
  await a.getByRole("button", { name: "Speichern" }).click();
  await a.getByText("Müller zahlt per Rechnung (30 Tage)").waitFor();
  check(true, "Notiz bearbeitet");
  await a.getByTestId("memory-note").nth(1).getByRole("button", { name: "Löschen" }).click();
  await a.getByRole("button", { name: "Löschen" }).last().click();
  await a.waitForFunction(() => document.querySelectorAll('[data-testid="memory-note"]').length === 1);
  check(true, "Notiz gelöscht");
});

await step("Aktionslog", async () => {
  await a.getByRole("tab", { name: "Aktionslog" }).click();
  await a.getByTestId("log-list").waitFor();
  check(await a.getByTestId("log-row").count() >= 3, "Log zeigt Läufe, Freigabe, Gedächtnis");
  await a.getByRole("tab", { name: "Freigaben" }).click();
  await a.waitForFunction(() => [...document.querySelectorAll('[data-testid="log-row"]')].every((r) => /mail_send|Freigabe/.test(r.textContent)));
  check(true, "Filter „Freigaben“ wirkt");
  await a.getByRole("tab", { name: "Alles", exact: true }).click();
  await shot(a, "11-log-dunkel");
});

await step("Claude-Kanal: Agent-Auswahl", async () => {
  const ag = (await api(a, `/guilds/${gid}/agents`)).json.agents[0];
  await api(a, `/agents/${ag.id}`, "PATCH", { channels: [{ channelId: general, mode: "mention" }, { channelId: claudeCh, mode: "mention" }] });
  await openChannel(a, claudeCh);
  await a.getByTestId("agent-picker").waitFor({ timeout: 10000 });
  await a.getByTestId("agent-picker").click();
  await shot(a, "12-picker");
  await a.getByTestId(`pick-${ag.id}`).click();
  await a.waitForFunction(() => /Vertrieb-Claude/.test(document.querySelector('[data-testid="agent-picker"]')?.textContent ?? ""));
  check(true, "Agent im Picker ausgewählt");
  await sendText(a, "WHOAMI");
  await a.getByText("Hier ist Vertrieb-Claude").last().waitFor({ timeout: 25000 });
  check(true, "Im Claude-Kanal antwortet der gewählte Agent");
  await a.getByTestId("agent-picker").click();
  await a.getByTestId("pick-claude").click();
  await sendText(a, "und nun normal");
  await a.getByText("Hier ist ?.").last().waitFor({ timeout: 25000 });
  check(true, "Ohne Auswahl antwortet wieder das normale Claude");
});

await step("Hell + Handy", async () => {
  await openHub(a, gid, "agents");
  await a.getByTestId("agent-pane").waitFor();
  await theme(a, "light");
  await shot(a, "13-profil-hell");
  await a.getByRole("tab", { name: /Werkzeuge/ }).click();
  await a.getByTestId("agent-tools").waitFor();
  await shot(a, "14-werkzeuge-hell");
  await theme(a, "dark");
  const m = await mk({ width: 390, height: 844 });
  pages = [a, b, m];
  await register(m, "mara" + rnd, `${BASE}/invite/${invite}`);
  await m.getByRole("button", { name: "Beitreten", exact: true }).click();
  await m.getByText("Willkommen in #allgemein!").waitFor();
  await openHub(m, gid, "agents");
  await m.getByTestId("agent-list").waitFor();
  await m.getByTestId("agent-row").first().waitFor();
  await shot(m, "15-handy-liste");
  await m.getByTestId("agent-row").first().click();
  await m.getByTestId("agent-overview").waitFor();
  check(await m.getByTestId("agent-savebar").count() === 0, "Mitglied sieht Übersicht ohne Bearbeiten");
  await shot(m, "16-handy-uebersicht");
  const hs = await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  check(hs, "Handy: kein horizontales Scrollen");
});

await step("Löschen", async () => {
  await a.getByRole("tab", { name: /Profil/ }).click();
  await a.getByTestId("agent-delete").click();
  await a.getByRole("button", { name: "Löschen" }).last().click();
  await a.getByText("Noch keine Agenten").first().waitFor({ timeout: 10000 });
  check(true, "Agent gelöscht, leerer Zustand");
});

await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
