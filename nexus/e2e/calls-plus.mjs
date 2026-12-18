// Calls & Voice: Lobby (Geräte/Mikrofon-Test), Hand heben, Reaktionen, Layouts, Kürzel, Aufnahme-Hinweis,
// Call-Chat, Moderation (Stummschalten/Rechte), Bühne (Sprecher einladen), Link kopieren, Screenshots.
// node e2e/calls-plus.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-calls-plus";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };
let pages = [];
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/FEHLER-${name}-${i}.png` }).catch(() => {}); } };

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required", "--auto-select-desktop-capture-source=Entire screen"] });
const mk = async (vp = { width: 1440, height: 900 }) => {
  const ctx = await browser.newContext({ viewport: vp, permissions: ["microphone", "camera", "notifications", "clipboard-read", "clipboard-write"], acceptDownloads: true });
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
const theme = async (p, t) => { await p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(1000); };
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const api = (p, path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const openChannel = (p, cid) => p.evaluate(async (cid) => {
  const { useStore } = await import("/src/store.ts");
  for (let i = 0; i < 60 && !useStore.getState().guilds.some((g) => g.channels.some((c) => c.id === cid)); i++) await new Promise((r) => setTimeout(r, 250));
  const st = useStore.getState(); const g = st.guilds.find((g) => g.channels.some((c) => c.id === cid));
  if (!g) throw new Error("Kanal fehlt im Store: " + cid + " / " + JSON.stringify(st.guilds.map((g) => g.channels.map((c) => c.id + c.type))));
  st.select(g.id, cid);
}, cid);

const a = await mk(), b = await mk();
pages = [a, b];
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Callhaus " + rnd);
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
const gid = await a.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
const guild = (await api(a, "/guilds")).json[0];
const voiceCh = guild.channels.find((c) => c.type === "voice").id;
const stageCh = (await api(a, `/guilds/${gid}/channels`, "POST", { name: "Bühne", type: "stage" })).json.id;
ok("Zwei Nutzer, Sprach- und Bühnenkanal");
await a.waitForTimeout(800);
await openChannel(a, voiceCh).catch((e) => { console.log("A fail"); throw e; }); await openChannel(b, voiceCh).catch((e) => { console.log("B fail"); throw e; });

await step("Lobby", async () => {
  await a.getByRole("button", { name: "Geräte & Test" }).click();
  await a.getByTestId("lobby-setup").waitFor();
  await a.getByRole("button", { name: "Mikrofon testen" }).click();
  await a.waitForFunction(() => Number(document.querySelector('[data-testid="mic-level"]')?.getAttribute("aria-valuenow")) > 0 || document.querySelector('[data-testid="mic-level"] span[style*="var(--ok)"]'), null, { timeout: 8000 });
  ok("Lobby: Mikrofon-Test zeigt Pegel");
  await a.getByRole("switch", { name: "Rauschunterdrückung" }).click();
  const ns = await a.evaluate(() => localStorage.getItem("nexus.ns"));
  check(ns === "0", "Lobby: Rauschunterdrückung schaltbar (gespeichert)");
  await a.getByRole("switch", { name: "Rauschunterdrückung" }).click();
  await shot(a, "lobby-dark"); await theme(a, "light"); await shot(a, "lobby-light"); await theme(a, "dark");
  await a.getByRole("button", { name: "Test beenden" }).click();
});

await step("Beitritt", async () => {
  for (const p of [a, b]) await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  await a.waitForFunction(() => document.querySelectorAll(".min-h-40, [data-tile]").length >= 2, null, { timeout: 20000 });
  check(await a.getByTestId("call-timer").isVisible(), "Call-Dauer sichtbar");
  ok("Beide im Call");
});

await step("Hand heben", async () => {
  await b.mouse.click(700, 300); // Fokus in die Seite
  await b.keyboard.press("h");
  await a.getByTestId("hand-badge").first().waitFor({ timeout: 8000 });
  ok("Hand heben (Taste H) erscheint beim anderen mit Platznummer");
  await a.getByTestId("btn-people").click();
  await a.getByText(/Hand · 1/).waitFor();
  await shot(a, "teilnehmer-dark"); await theme(a, "light"); await shot(a, "teilnehmer-light"); await theme(a, "dark");
  ok("Teilnehmerliste zeigt Reihenfolge und Rollen");
  check(await a.getByText("Besitzer").first().isVisible(), "Teilnehmerliste zeigt Rolle Besitzer");
  await b.keyboard.press("h");
  await a.getByTestId("hand-badge").first().waitFor({ state: "detached", timeout: 8000 });
  ok("Hand senken");
});

await step("Reaktionen", async () => {
  await b.getByRole("button", { name: "Reaktion senden" }).click();
  await b.getByLabel("Reaktion 🎉").click();
  await a.locator('[data-reaction="🎉"]').first().waitFor({ timeout: 6000 });
  ok("Reaktion schwebt beim anderen");
  await shot(a, "reaktion-dark");
});

await step("Qualität", async () => {
  await a.locator("[data-tile]").first().hover();
  await a.getByRole("button", { name: "Verbindungsdetails" }).first().click();
  await a.getByTestId("quality-details").waitFor();
  await a.waitForTimeout(2500);
  ok("Verbindungsdetails sichtbar: " + (await a.getByTestId("quality-details").innerText()).replace(/\n/g, " | "));
  await a.evaluate(() => document.activeElement?.blur?.());
});

await step("Layout, Kürzel", async () => {
  await a.evaluate(() => document.activeElement?.blur?.());
  await a.keyboard.press("g");
  await a.waitForFunction(() => localStorage.getItem("nexus.callLayout") === "speaker");
  check(await a.locator("[data-tile]").count() >= 2, "Layout Sprecher zeigt Kacheln");
  await shot(a, "layout-sprecher-dark");
  await a.keyboard.press("g");
  check((await a.evaluate(() => localStorage.getItem("nexus.callLayout"))) === "side", "Layout Seitenleiste (Taste G)");
  await a.keyboard.press("g");
  await a.keyboard.press("?");
  await a.getByTestId("shortcut-help").waitFor();
  await a.keyboard.press("Escape");
  await a.getByTestId("shortcut-help").waitFor({ state: "detached" });
  ok("Tastenkürzel-Hilfe (?)");
  await a.keyboard.press("m");
  await a.getByRole("button", { name: "Mikrofon einschalten" }).waitFor();
  await a.keyboard.press("m");
  await a.getByRole("button", { name: "Stummschalten", exact: true }).first().waitFor();
  ok("Taste M schaltet das Mikrofon");
});

await step("Link kopieren", async () => {
  await a.getByRole("button", { name: "Link zum Call kopieren" }).first().click();
  const clip = await a.evaluate(() => navigator.clipboard.readText());
  check(clip.includes("/call/" + voiceCh), "Link zum Call in der Zwischenablage");
});

await step("Aufnahme", async () => {
  await a.getByTestId("btn-more").click();
  await a.getByTestId("btn-rec").click();
  await b.getByTestId("rec-banner").waitFor({ timeout: 8000 });
  ok("Aufnahme-Hinweis erscheint bei allen");
  await a.waitForTimeout(2500);
  const dl = a.waitForEvent("download", { timeout: 10000 });
  await a.getByTestId("btn-rec-stop").click();
  const d = await dl;
  check(/\.(weba|webm)$/.test(d.suggestedFilename()), "Aufnahme wird als Datei geladen: " + d.suggestedFilename());
  await b.getByTestId("rec-banner").waitFor({ state: "detached", timeout: 8000 });
  ok("Hinweis verschwindet nach Ende");
});

await step("Call-Chat", async () => {
  await a.getByTestId("btn-chat").click();
  await b.getByTestId("btn-chat").click();
  await b.locator("textarea").last().waitFor(); await b.waitForTimeout(1200);
  const msg = "Hallo aus dem Call " + rnd;
  const box = a.locator("textarea").last();
  await box.fill(msg); await box.press("Enter");
  await b.getByText(msg).waitFor({ timeout: 8000 }).catch(async (e) => { const api2 = await api(b, `/channels/${voiceCh}/messages`); console.log("API sieht Nachricht:", JSON.stringify(api2.json).includes(msg)); throw e; });
  ok("Call-Chat: Nachricht kommt an");
  await a.getByTestId("btn-chat").click();
  await a.getByTestId("btn-chat").click();
  await a.getByText(msg).waitFor({ timeout: 5000 });
  ok("Call-Chat bleibt nach Schließen/Öffnen stabil");
  await shot(a, "call-chat-dark");
  await a.getByTestId("btn-chat").click(); await b.getByTestId("btn-chat").click();
});

await step("Moderation", async () => {
  const benId = await b.evaluate(async () => (await (await fetch("/api/me")).json()).id);
  const annaId = await a.evaluate(async () => (await (await fetch("/api/me")).json()).id);
  // Mitglied darf nicht moderieren (Server prüft das Recht)
  const f = await api(b, `/channels/${voiceCh}/voice/mute`, "POST", { userId: annaId, muted: true });
  check(f.status === 403, "Server: Mitglied darf andere nicht stummschalten (403)");
  const k = await api(b, `/channels/${voiceCh}/voice/kick`, "POST", { userId: annaId });
  check(k.status === 403, "Server: Mitglied darf niemanden entfernen (403)");
  // Besitzer schaltet Ben stumm
  await a.getByTestId("btn-people").click();
  await a.locator(`[data-roster="${benId}"]`).getByRole("button", { name: "Stummschalten" }).click();
  await b.getByRole("button", { name: "Mikrofon einschalten" }).waitFor({ timeout: 8000 });
  ok("Moderator schaltet Teilnehmer stumm; sein Mikrofon-Knopf folgt");
  await b.getByTestId("btn-people").click();
  check(await b.locator(`[data-roster="${annaId}"]`).getByRole("button", { name: "Aus dem Call entfernen" }).count() === 0, "Mitglied sieht keine Moderationsknöpfe");
  await shot(b, "teilnehmer-mitglied-dark");
  await b.getByTestId("btn-people").click();
    const o = await api(a, `/channels/${voiceCh}/voice/mute`, "POST", { userId: benId, muted: false });
  check(o.status === 400, "Server: fremde Mikrofone lassen sich nicht aus der Ferne einschalten (Datenschutz)");
  await a.getByTestId("btn-people").click();
});

await step("Handy-Layout", async () => {
  const m = await mk({ width: 390, height: 780 });
  await register(m, "cleo" + rnd, `${BASE}/invite/${invite}`);
  await m.getByRole("button", { name: "Beitreten", exact: true }).click();
  await m.getByText("Willkommen in #allgemein!").waitFor();
  await m.waitForTimeout(800);
  await openChannel(m, voiceCh);
  await m.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  await m.waitForFunction(() => document.querySelectorAll("[data-tile]").length >= 2, null, { timeout: 20000 });
  await shot(m, "handy-call-dark");
  const w = await m.evaluate(() => document.documentElement.scrollWidth);
  check(w <= 392, "Handy: kein horizontales Scrollen (" + w + ")");
  const pill = await m.locator(".glass-strong.rounded-full").last().boundingBox();
  check(!pill || (pill.x >= 0 && pill.x + pill.width <= 391), "Handy: Steuerleiste passt in den Bildschirm");
  await m.getByTestId("btn-more").click();
  await shot(m, "handy-mehr-dark");
  await theme(m, "light"); await shot(m, "handy-mehr-light");
  await m.keyboard.press("Escape");
  await m.evaluate(() => document.activeElement?.blur?.());
  await m.getByRole("button", { name: "Auflegen" }).click();
  await m.context().close();
});

await step("Bühne", async () => {
  await a.getByRole("button", { name: "Auflegen" }).click();
  await b.getByRole("button", { name: "Auflegen" }).click();
  await openChannel(a, stageCh); await openChannel(b, stageCh);
  for (const p of [a, b]) await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
  await b.getByTestId("stage-listener-note").waitFor({ timeout: 15000 });
  check(await b.getByRole("button", { name: "Mikrofon einschalten" }).count() === 0 && await b.getByRole("button", { name: "Stummschalten", exact: true }).count() === 0, "Bühne: Zuhörer hat keinen Mikrofon-Knopf");
  await a.getByTestId("stage-listeners").waitFor({ timeout: 8000 });
  check((await a.getByTestId("stage-listeners").innerText()).includes("1 Zuhörer"), "Bühne: Zuhörer-Zahl");
  await b.getByRole("button", { name: "Hand heben" }).last().click();
  await a.getByTestId("btn-people").click();
  await a.getByText(/Hand · 1/).waitFor({ timeout: 8000 });
  await shot(a, "buehne-dark");
  const benId = await b.evaluate(async () => (await (await fetch("/api/me")).json()).id);
  await a.locator(`[data-roster="${benId}"]`).getByRole("button", { name: "Als Sprecher einladen" }).click();
  await b.getByRole("button", { name: /Mikrofon einschalten|Stummschalten/ }).first().waitFor({ timeout: 10000 });
  ok("Bühne: eingeladener Zuhörer wird Sprecher (Mikrofon-Knopf erscheint)");
  await b.getByRole("button", { name: "Mikrofon einschalten" }).click();
  await b.waitForTimeout(1500);
  await a.locator(`[data-roster="${benId}"]`).getByRole("button", { name: "Zum Zuhörer machen" }).click();
  await b.getByTestId("stage-listener-note").waitFor({ timeout: 10000 });
  ok("Bühne: Sprecher wird wieder Zuhörer");
  await theme(a, "light"); await shot(a, "buehne-light"); await theme(a, "dark");
  // Mitglied kann die Bühne nicht verwalten
  const annaId = await a.evaluate(async () => (await (await fetch("/api/me")).json()).id);
  const r = await api(b, `/channels/${stageCh}/voice/stage`, "POST", { userId: annaId, speaker: false });
  check(r.status === 403, "Server: Zuhörer darf die Bühne nicht verwalten (403)");
  const kk = await api(a, `/channels/${stageCh}/voice/kick`, "POST", { userId: benId });
  check(kk.status === 200, "Server: Moderator entfernt Teilnehmer");
  await b.getByRole("button", { name: "Sprachkanal beitreten" }).waitFor({ timeout: 10000 });
  ok("Entfernter Teilnehmer landet wieder in der Lobby");
});

console.log(failed ? `\n${failed} Fehler` : "\nAlles grün");
await browser.close();
process.exit(failed ? 1 : 0);
