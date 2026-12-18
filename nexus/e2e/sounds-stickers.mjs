// E2E für Töne & Sticker: node e2e/sounds-stickers.mjs [baseUrl] [screenshotDir]
// Prüft: Nexus-Sticker senden → beim anderen sichtbar, Server lehnt fremde Sticker-URLs ab,
// Soundboard im Call → Event kommt beim anderen an (inkl. Abklingzeit, Server-Validierung),
// Favoriten/Suche im Soundboard, Benachrichtigungston-Auswahl speichert (übersteht Reload),
// Benachrichtigungstöne technisch (Offline-Rendering: Pegel, Länge, kein Clipping).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "camera", "notifications"] });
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
const setTheme = (p, t) => p.evaluate((t) => { document.documentElement.dataset.theme = t; }, t);

const a = await mk(), b = await mk();
await register(a, "sara" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Klang " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const invite = await a.evaluate(async () => {
  const gs = await (await fetch("/api/guilds")).json();
  const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return (await r.json()).code;
});
await register(b, "tim" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
check(true, "Zwei Nutzer im selben Server");

// ---------------------------------------------------------------- Sticker
await a.getByLabel("Sticker", { exact: true }).click();
await a.getByText("mit Nexi").waitFor();
const nexusCount = await a.locator('[data-sticker^="nexus:"]').count();
check(nexusCount >= 24, `Sticker-Tab zeigt das Nexus-Paket (${nexusCount} Sticker)`);
const firstGroup = await a.locator('[aria-label="Sticker"] .section-label').first().innerText();
check(firstGroup.includes("Nexus"), "Gruppe „Nexus“ steht oben", firstGroup);
await a.locator('[data-sticker="nexus:hallo"]').hover();
await a.screenshot({ path: `${SHOTS}/sticker-tab-dark.png` });
await setTheme(a, "light");
await a.waitForTimeout(200);
await a.screenshot({ path: `${SHOTS}/sticker-tab-light.png` });
await setTheme(a, "dark");
await a.getByPlaceholder("Sticker suchen …").fill("kaffee");
check((await a.locator("[data-sticker]").count()) === 1, "Sticker-Suche filtert („kaffee“)");
await a.getByPlaceholder("Sticker suchen …").fill("");
await a.locator('[data-sticker="nexus:hallo"]').click();
const stickerOnB = b.locator('img[src="/stickers/nexus/hallo.svg"]');
await stickerOnB.first().waitFor({ timeout: 8000 }).catch(() => {});
const loaded = await stickerOnB.first().evaluate((img) => img.complete && img.naturalWidth > 0).catch(() => false);
check(loaded, "Sticker kommt beim anderen an und wird angezeigt");
await b.waitForTimeout(400);
await b.screenshot({ path: `${SHOTS}/sticker-empfangen.png` });
// zweiter Sticker von B → bei A
await b.getByLabel("Sticker", { exact: true }).click();
await b.locator('[data-sticker="nexus:deal"]').click();
await a.locator('img[src="/stickers/nexus/deal.svg"]').first().waitFor({ timeout: 8000 }).then(() => check(true, "Sticker auch in Gegenrichtung (Ben → Anna)")).catch(() => check(false, "Sticker in Gegenrichtung"));
const bad = await a.evaluate(async () => {
  const gs = await (await fetch("/api/guilds")).json();
  const ch = gs[0].channels.find((c) => c.type === "text");
  const post = (sticker) => fetch(`/api/channels/${ch.id}/messages`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: "", sticker }) }).then((r) => r.status);
  return [await post({ id: "nexus:hallo", url: "https://example.com/tracker.svg", name: "x" }), await post({ id: "fremd", url: "/api/files/x/y.png", name: "x" }), await post({ id: "nexus:wow", url: "/stickers/nexus/wow.svg", name: "Wow" })];
});
check(bad[0] === 400 && bad[1] === 400 && bad[2] === 200, "Server erlaubt nur eingebaute oder eigene Server-Sticker", JSON.stringify(bad));

// ---------------------------------------------------------------- Soundboard im Call
for (const p of [a, b]) {
  await p.getByText("Allgemein", { exact: true }).click();
  await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
}
await a.getByLabel("Soundboard", { exact: true }).waitFor({ timeout: 20000 });
await b.getByLabel("Soundboard", { exact: true }).waitFor({ timeout: 20000 });
await a.waitForTimeout(1500);
await b.evaluate(() => { window.__sb = []; window.addEventListener("nexus:soundboard", (e) => window.__sb.push(e.detail)); });
await a.getByLabel("Soundboard", { exact: true }).click();
await a.getByRole("dialog", { name: "Soundboard" }).waitFor();
const tiles = await a.locator('[data-sound^="nx:"]').count();
check(tiles >= 40, `Soundboard zeigt ${tiles} mitgelieferte Sounds`);
await a.getByRole("button", { name: "Airhorn für alle abspielen" }).click();
await b.waitForFunction(() => window.__sb?.some((d) => d.url === "/soundboard/airhorn.mp3"), null, { timeout: 8000 }).catch(() => {});
const got = await b.evaluate(() => window.__sb ?? []);
check(got.some((d) => d.url === "/soundboard/airhorn.mp3"), "Soundboard-Sound kommt beim anderen an", JSON.stringify(got));
const pill = await b.getByText(/· Airhorn/).first().isVisible().catch(() => false);
check(pill, "Hinweis „Name · Airhorn“ erscheint im Call");
await b.screenshot({ path: `${SHOTS}/soundboard-hinweis.png` });
// Abklingzeit: sofort zweiter Klick wird nicht gesendet
await a.getByRole("button", { name: "Tada für alle abspielen" }).click();
await a.waitForTimeout(800);
check(!(await b.evaluate(() => window.__sb.some((d) => d.url === "/soundboard/tada.mp3"))), "Abklingzeit verhindert Spam");
check(await a.getByText(/Gleich wieder bereit/).first().isVisible().catch(() => false), "Abklingzeit wird angezeigt");
// Server-Validierung: fremde URL wird nicht verteilt
await a.waitForTimeout(2200);
await a.evaluate(async () => {
  const { getSocket } = await import("/src/api.ts");
  const { useVoice } = await import("/src/voice.ts");
  getSocket().emit("soundboard", { channelId: useVoice.getState().channelId, url: "https://example.com/laut.mp3" });
});
await a.waitForTimeout(1500);
check(!(await b.evaluate(() => window.__sb.some((d) => d.url.includes("example.com")))), "Server verwirft fremde Sound-URLs");
// Favoriten + Suche + Vorhören
await a.locator('[data-sound="nx:kasse"]:visible').first().hover();
await a.getByRole("button", { name: "Cha-Ching zu Favoriten" }).click();
const favs = await a.evaluate(() => JSON.parse(localStorage.getItem("nexus.sb.favs") ?? "[]"));
check(favs.includes("nx:kasse"), "Favorit gespeichert (localStorage)");
await a.getByRole("tab", { name: /Favoriten/ }).click();
check((await a.locator("[data-sound]:visible").count()) === 1, "Favoriten-Filter zeigt nur Favoriten");
await a.getByRole("tab", { name: "Alle" }).click();
await a.locator(`input[placeholder="Sound suchen …"]:visible`).first().fill("geld");
const found = await a.locator("[data-sound]:visible").allInnerTexts();
check(found.some((t) => t.includes("Cha-Ching")), "Suche findet über Stichwörter („geld“ → Cha-Ching)", JSON.stringify(found));
await a.locator(`input[placeholder="Sound suchen …"]:visible`).first().fill("");
const before = await b.evaluate(() => window.__sb.length);
await a.locator('[data-sound="nx:gong"] button').first().click({ button: "right" });
await a.waitForTimeout(700);
check((await b.evaluate(() => window.__sb.length)) === before, "Rechtsklick = Vorhören nur für dich (nichts gesendet)");
await a.locator(`[data-sound="nx:airhorn"]:visible`).first().hover();
await a.screenshot({ path: `${SHOTS}/soundboard-dark.png` });
await setTheme(a, "light");
await a.waitForTimeout(200);
await a.screenshot({ path: `${SHOTS}/soundboard-light.png` });
await setTheme(a, "dark");
await a.keyboard.press("Escape");

// ---------------------------------------------------------------- Benachrichtigungston
await a.getByTitle("Einstellungen").click();
await a.getByRole("dialog", { name: "Einstellungen" }).waitFor();
await a.locator("nav[aria-label=Bereiche] button", { hasText: "Töne" }).first().click();
await a.getByRole("button", { name: "Glas", exact: true }).click();
await a.waitForTimeout(600);
const pref = await a.evaluate(async () => (await (await fetch("/api/me")).json()).prefs?.notifySound);
check(pref === "glass", "Benachrichtigungston „Glas“ gespeichert", pref);
await a.getByText("Benachrichtigungston", { exact: true }).scrollIntoViewIfNeeded();
await a.screenshot({ path: `${SHOTS}/benachrichtigungston.png` });
await a.reload();
await a.getByTitle("Einstellungen").click();
await a.locator("nav[aria-label=Bereiche] button", { hasText: "Töne" }).first().click();
check(await a.getByRole("button", { name: "Glas", exact: true }).getAttribute("aria-pressed") === "true", "Auswahl übersteht Reload");
// alte ID wird abgebildet
await a.evaluate(() => fetch("/api/me", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ prefs: { notifySound: "retro" } }) }));
await a.reload();
await a.getByTitle("Einstellungen").click();
await a.locator("nav[aria-label=Bereiche] button", { hasText: "Töne" }).first().click();
check(await a.getByRole("button", { name: "Kristall", exact: true }).getAttribute("aria-pressed") === "true", "Alte ID „retro“ → „Kristall“");

// Technische Prüfung aller Benachrichtigungstöne (Offline-Rendering)
const report = await a.evaluate(async () => {
  const { NOTIFY_RECIPES } = await import("/src/sound/notify.ts");
  const out = [];
  for (const [id, r] of Object.entries(NOTIFY_RECIPES)) {
    if (id === "none") continue;
    const c = new OfflineAudioContext(1, 44100 * 2.5, 44100);
    const verb = c.createGain(); verb.gain.value = 0; verb.connect(c.destination);
    r({ c, out: c.destination, verb }, 0, 0.6);
    const d = (await c.startRendering()).getChannelData(0);
    let pk = 0, last = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; if (v > 0.001) last = i; }
    out.push({ id, peakDb: Math.round(20 * Math.log10(pk) * 10) / 10, len: Math.round(last / 441) / 100, start: Math.abs(d[0]) });
  }
  return out;
});
for (const r of report) console.log(`   ${r.id.padEnd(8)} Spitze ${r.peakDb} dBFS, hörbar ${r.len} s`);
check(report.every((r) => r.peakDb < -1 && r.peakDb > -30 && r.len >= 0.1 && r.len <= 2 && r.start < 0.001), "Benachrichtigungstöne: kein Clipping, 0,1–2 s, weicher Einsatz", JSON.stringify(report));

await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
