// End-to-end check with two users: node e2e/e2e.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);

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
  await inputs.nth(0).fill(name);
  await inputs.nth(1).fill(name.toUpperCase());
  await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}

const a = await mk(), b = await mk();
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Agentur " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
ok("Server erstellt");

const invite = await a.evaluate(async () => {
  const gs = await (await fetch("/api/guilds")).json();
  const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  return (await r.json()).code;
});
await register(b, "ben" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
ok("Zweiter Nutzer per Einladung beigetreten");

await a.locator("textarea").fill("Hallo Ben! **fett** und `code`");
await a.keyboard.press("Enter");
await b.getByText("Hallo Ben!").waitFor({ timeout: 5000 });
ok("Nachricht in Echtzeit beim anderen Nutzer");

await b.getByText("Hallo Ben!").hover();
await b.locator("button", { hasText: "👍" }).first().click();
await a.locator("button", { hasText: "👍" }).filter({ hasText: "1" }).waitFor({ timeout: 5000 });
ok("Reaktion synchronisiert");

fs.writeFileSync("/tmp/nexus-e2e-attachment.txt", "Projektnotizen\n".repeat(1000));
await a.locator('input[type=file]').first().setInputFiles("/tmp/nexus-e2e-attachment.txt");
await a.locator("textarea").fill("Hier die Notizen");
await a.keyboard.press("Enter");
await b.getByText("nexus-e2e-attachment.txt").waitFor({ timeout: 10000 });
ok("Dateianhang hochgeladen und beim anderen sichtbar");

await a.locator("textarea").fill("@Claude fasse den Kanal zusammen");
await a.keyboard.press("Enter");
await a.getByText(/noch nicht eingerichtet|⚠️/).first().waitFor({ timeout: 15000 });
ok("Claude reagiert auf Erwähnung (ohne API-Key: Hinweis)");
await a.screenshot({ path: `${SHOTS}/01-chat.png` });

await a.getByText("aufgaben", { exact: true }).click();
await a.getByRole("button", { name: "Neu", exact: true }).click();
await a.locator("tbody input").first().fill("Landingpage bauen");
await a.locator("tbody input").first().blur();
await a.waitForTimeout(500);
await a.getByRole("button", { name: "Kanban", exact: true }).click();
await a.getByText("Landingpage bauen").waitFor();
ok("Datenbank-Tabelle: Zeile angelegt, Kanban-Ansicht");
await a.screenshot({ path: `${SHOTS}/02-datenbank-kanban.png` });

await a.getByText("datenträger").click();
await a.locator('input[type=file][multiple]').setInputFiles({ name: "bericht.md", mimeType: "text/markdown", buffer: Buffer.from("# Bericht\nAlles gut.") });
await a.getByText("bericht.md").waitFor({ timeout: 10000 });
ok("Datenträger: Datei hochgeladen");
await a.screenshot({ path: `${SHOTS}/03-datentraeger.png` });

await a.getByText("wiki").click();
a.once("dialog", (d) => d.accept("Projektstand"));
await a.getByTitle("Neue Seite").click();
await a.locator("textarea").fill("# Projektstand\n\n- Phase 1 fertig\n- **Nächster Schritt:** Launch");
await a.getByRole("button", { name: "Speichern" }).click();
await a.locator("strong", { hasText: "Nächster Schritt:" }).waitFor();
ok("Wiki-Seite erstellt");
await a.screenshot({ path: `${SHOTS}/04-wiki.png` });

for (const p of [a, b]) {
  await p.getByText("Allgemein", { exact: true }).click();
  await p.getByRole("button", { name: "Sprachkanal beitreten" }).click();
}
await a.waitForFunction(() => document.querySelectorAll("video, .rounded-lg.min-h-40").length >= 2, null, { timeout: 20000 }).catch(() => {});
await a.waitForTimeout(3000);
const tiles = await a.locator(".min-h-40").count();
console.log(tiles >= 2 ? "✓" : "✗", `Voice: ${tiles} Teilnehmer-Kacheln bei Anna`);
await a.getByTitle("Kamera").first().click();
await a.waitForTimeout(3000);
await a.screenshot({ path: `${SHOTS}/05-voice.png` });
const remoteVideo = await b.evaluate(() => [...document.querySelectorAll("video")].some((v) => v.videoWidth > 0));
console.log(remoteVideo ? "✓" : "✗", "Video kommt beim anderen Nutzer an");

await a.getByTitle("Einstellungen").click();
await a.getByText("Darstellung").click();
await a.getByText("Aurora ✦").click();
await a.getByText("API & Claude-Zugang").click();
await a.getByRole("button", { name: "Token erstellen" }).click();
await a.getByText("claude mcp add").waitFor();
ok("API-Token + MCP-Anleitung");
await a.screenshot({ path: `${SHOTS}/06-api-token.png` });

// --- Premium-Profil: Namens-Stil, Profileffekt, Server-Tag
const gid = await a.evaluate(async () => (await (await fetch("/api/guilds")).json())[0].id);
await a.evaluate(async (gid) => fetch(`/api/guilds/${gid}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ tag: "nxs", tagBadge: "⚡" }) }), gid);
await a.getByText("Mein Profil").click();
await a.getByRole("button", { name: "Plakat", exact: true }).click();
await a.getByRole("button", { name: "Neon", exact: true }).first().click();
await a.getByRole("button", { name: /Sterne/ }).click();
await a.locator("select").first().selectOption({ label: `⚡ NXS · Agentur ${rnd}` }).catch(async () => {
  // Gilden-Liste ist evtl. noch alt: Seite neu laden und Einstellungen erneut öffnen
  await a.reload(); await a.getByTitle("Einstellungen").click(); await a.getByText("Mein Profil").click();
  await a.getByRole("button", { name: "Plakat", exact: true }).click(); await a.getByRole("button", { name: "Neon", exact: true }).first().click(); await a.getByRole("button", { name: /Sterne/ }).click();
  await a.locator("select").first().selectOption({ label: `⚡ NXS · Agentur ${rnd}` });
});
await a.getByRole("button", { name: "Änderungen speichern" }).click();
await a.getByText("Gespeichert").first().waitFor();
const me = await a.evaluate(async () => (await fetch("/api/me")).json());
const styleOk = me.name_style?.font === "display" && me.name_style?.effect === "neon" && me.profile_effect === "stars" && me.guild_tag?.tag === "NXS";
console.log(styleOk ? "✓" : "✗", "Profil-Stil, Profileffekt und Server-Tag gespeichert", styleOk ? "" : JSON.stringify({ ns: me.name_style, pe: me.profile_effect, tag: me.guild_tag }));
await a.screenshot({ path: `${SHOTS}/07-profil-premium.png` });

await a.getByText("Meine Statistiken").click();
await a.getByText("Aktiv-Serie").waitFor();
ok("Persönliche Statistiken");
await a.screenshot({ path: `${SHOTS}/08-meine-statistiken.png` });
await a.getByText("Benachrichtigungen").click();
await a.getByRole("button", { name: "Glocke" }).click();
await a.waitForTimeout(300);
const pref = await a.evaluate(async () => (await (await fetch("/api/me")).json()).prefs?.notifySound);
console.log(pref === "chime" ? "✓" : "✗", "Benachrichtigungston gespeichert");
await a.getByLabel("Schließen").click();

// --- Server-Statistiken
await a.getByText(`Agentur ${rnd}`, { exact: true }).first().click();
await a.getByText("Server-Statistiken").click();
await a.getByText("Nachrichten pro Tag").waitFor({ timeout: 10000 });
await a.getByText("Effektivität").waitFor();
const ins = await a.evaluate(async (gid) => (await fetch(`/api/guilds/${gid}/insights?days=7`)).json(), gid);
const insOk = ins.summary.messages >= 2 && ins.summary.members === 2 && ins.daily.length === 7 && ins.productivity.length >= 0;
console.log(insOk ? "✓" : "✗", `Server-Statistiken: ${ins.summary.messages} Nachrichten, ${ins.summary.members} Mitglieder, ${ins.summary.activeMembers} aktiv`);
await a.locator(".viz-root svg[role=img]").first().hover({ position: { x: 300, y: 80 } });
await a.waitForTimeout(200);
await a.screenshot({ path: `${SHOTS}/09-server-statistiken.png`, fullPage: true });
await a.locator(".viz-root").evaluate((el) => el.closest(".overflow-y-auto").scrollBy(0, 1400));
await a.waitForTimeout(200);
await a.screenshot({ path: `${SHOTS}/10-server-statistiken-unten.png` });

// --- Ben sieht Annas Namens-Stil im Chat
await b.reload();
await b.getByText("allgemein", { exact: true }).first().click();
await b.getByText("Hallo Ben!").waitFor();
const benSees = await b.locator(".ns-neon").count();
console.log(benSees > 0 ? "✓" : "✗", "Namens-Stil beim anderen Nutzer sichtbar");

await browser.close();
console.log("E2E fertig");
