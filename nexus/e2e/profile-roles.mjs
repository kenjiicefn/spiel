// E2E für „Mein Profil“ und den Rollen-Editor: node e2e/profile-roles.mjs [baseUrl] [screenshotDir]
// Profil: Entwurf + Speichern-Leiste (Zurücksetzen, Strg+S), Markdown-Vorschau, Avatar per Datei → Zuschnitt-Dialog, Stil-Kacheln, Server-Tag.
// Rollen: Vorlagen, Aussehen (Name, Farbe, erwähnbar), Berechtigungen (Suche, Alle löschen), Mitglieder hinzufügen/entfernen,
// Reihenfolge per Tastatur, Hierarchie-Regeln auf dem Server (kein Bearbeiten/Vergeben über der eigenen höchsten Rolle).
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

const browser = await chromium.launch();
const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const a = await ctxA.newPage(), b = await ctxB.newPage();
for (const p of [a, b]) p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const call = (p, path, method = "GET", body) => p.evaluate(async ({ path, method, body }) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => null) };
}, { path, method, body });
const nav = (p, label) => p.locator("nav[aria-label=Bereiche] button", { hasText: label }).first();

async function register(p, user, name) {
  await p.goto(BASE);
  await p.getByText("Registrieren").click();
  const inputs = p.locator("form input");
  await inputs.nth(0).fill(user); await inputs.nth(1).fill(name); await inputs.nth(2).fill("passwort123");
  await p.getByRole("button", { name: "Weiter" }).click();
  await p.getByTitle("Server hinzufügen").waitFor();
}

// ---------------------------------------------------------------- Setup
await register(a, "pr" + rnd, "Paula Richter");
await a.getByTitle("Server hinzufügen").click();
await a.getByText("Community", { exact: true }).click();
await a.locator("input").last().fill("Firma " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const gid = (await call(a, "/guilds")).data[0].id;
await call(a, `/guilds/${gid}`, "PATCH", { tag: "FRM", tagBadge: "🏢" });
const code = (await call(a, `/guilds/${gid}/invites`, "POST", {})).data.code;
await register(b, "br" + rnd, "Ben Roth");
const joined = await call(b, `/invites/${code}`, "POST");
check(joined.status === 200, "Zweites Mitglied tritt per Einladung bei");
const bId = (await call(b, "/me")).data.id;
await a.reload();

// ---------------------------------------------------------------- Profil
await a.getByTitle("Einstellungen").click();
await a.locator("main h1", { hasText: "Mein Profil" }).waitFor();
check(await a.getByText("Live-Vorschau").isVisible(), "Profil: Live-Vorschau sichtbar");
const nameInput = a.getByLabel("Anzeigename");
await nameInput.fill("Paula R.");
const bar = a.getByRole("region", { name: "Ungespeicherte Änderungen" });
await bar.waitFor();
check(await a.locator("aside[aria-label=Vorschau]").getByText("Paula R.").first().isVisible(), "Vorschau zeigt neuen Namen sofort");
await bar.getByRole("button", { name: "Zurücksetzen" }).click();
await a.waitForTimeout(400);
check((await nameInput.inputValue()) === "Paula Richter" && (await bar.count()) === 0, "Zurücksetzen verwirft den Entwurf");

await nameInput.fill("Paula R.");
await a.getByRole("button", { name: "they/them" }).click();
await a.getByLabel("Über mich").fill("Ich leite **Vertrieb** und *Support*.");
check(await a.locator(".md strong", { hasText: "Vertrieb" }).first().isVisible(), "Über mich: Markdown-Vorschau rendert fett");
check(await a.getByText(`${"Ich leite **Vertrieb** und *Support*.".length}/190`).isVisible(), "Über mich: Zeichenzähler");

// Avatar per Datei → Zuschnitt-Dialog
const png = await a.evaluate(() => { const c = document.createElement("canvas"); c.width = 400; c.height = 260; const x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, 400, 260); g.addColorStop(0, "#ff7e5f"); g.addColorStop(1, "#6a3df0"); x.fillStyle = g; x.fillRect(0, 0, 400, 260); x.fillStyle = "#fff"; x.font = "bold 120px sans-serif"; x.fillText("PR", 110, 170); return c.toDataURL("image/png").split(",")[1]; });
await a.getByRole("button", { name: "Avatar hochladen" }).locator("xpath=..").locator("input[type=file]").setInputFiles({ name: "paula.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
await a.getByText("Avatar zuschneiden").waitFor();
check(true, "Avatar: Zuschnitt-Dialog öffnet");
await a.getByRole("slider", { name: "Zoom" }).fill("180");
await a.screenshot({ path: `${SHOTS}/pr1-zuschnitt.png` });
await a.getByRole("button", { name: "Übernehmen" }).click();
await a.getByText("Avatar zuschneiden").waitFor({ state: "detached" });

// Stil
await a.getByRole("button", { name: "Theme Polarlicht" }).click();
await a.getByRole("button", { name: "Rund", exact: true }).click();
await a.getByRole("button", { name: "Farbverlauf", exact: true }).click();
await a.getByRole("button", { name: "Deko Gold" }).click();
await a.getByRole("button", { name: "Profileffekt Herzen" }).click();
await a.getByRole("button", { name: "Namensschild Ozean" }).click();
await a.getByRole("button", { name: "Status-Emoji wählen" }).click();
await a.getByRole("button", { name: "Emoji 🎧" }).click();
await a.getByRole("button", { name: /In Meetings/ }).click();
await a.getByLabel("Server-Tag").selectOption({ label: `🏢 FRM · Firma ${rnd}` }).catch(async () => {
  await a.reload(); await a.getByTitle("Einstellungen").click(); await a.locator("main h1", { hasText: "Mein Profil" }).waitFor();
  await a.getByLabel("Anzeigename").fill("Paula R."); await a.getByLabel("Server-Tag").selectOption({ label: `🏢 FRM · Firma ${rnd}` });
});
await a.locator("main .overflow-y-auto").first().evaluate((el) => el.scrollTo(0, 0));
await a.screenshot({ path: `${SHOTS}/pr2-profil.png` });
await a.keyboard.press("Control+s");
await a.getByText("Gespeichert").first().waitFor();
await a.waitForTimeout(400);
const me = (await call(a, "/me")).data;
check(me.display_name === "Paula R." && me.pronouns === "they/them" && me.bio.includes("**Vertrieb**"), "Identität + Über mich gespeichert (Strg+S)", JSON.stringify({ n: me.display_name, p: me.pronouns }));
check(!!me.avatar_url && me.avatar_url.endsWith(".png"), "Zugeschnittener Avatar hochgeladen", me.avatar_url);
check(me.profile_theme?.primary === "#00c2a8" && me.name_style?.font === "rounded" && me.name_style?.effect === "gradient" && me.avatar_decoration === "#f0b232" && me.profile_effect === "hearts" && me.nameplate === "ocean",
  "Stil-Kacheln gespeichert", JSON.stringify({ t: me.profile_theme, ns: me.name_style, d: me.avatar_decoration, e: me.profile_effect, np: me.nameplate }));
check(me.custom_status === "In Meetings" && me.status_emoji === "📞" && me.guild_tag?.tag === "FRM", "Status und Server-Tag gespeichert", JSON.stringify({ s: me.custom_status, e: me.status_emoji, t: me.guild_tag }));
await a.waitForTimeout(500);
check((await a.getByRole("region", { name: "Ungespeicherte Änderungen" }).count()) === 0, "Leiste verschwindet nach dem Speichern");
await a.keyboard.press("Escape");

// ---------------------------------------------------------------- Rollen
await a.getByText(`Firma ${rnd}`, { exact: true }).first().click();
await a.getByText("Server-Einstellungen").click();
await nav(a, "Rollen").click();
await a.locator("main h1", { hasText: "Rollen" }).waitFor();
const createFrom = async (label) => {
  await a.getByRole("button", { name: "Rolle erstellen" }).click();
  await a.getByRole("menuitem", { name: new RegExp(label) }).click();
  await a.waitForTimeout(500);
};
await createFrom("Moderator");
await createFrom("Team");
await createFrom("Gast");
let roles = (await call(a, `/guilds/${gid}`)).data.roles;
const byName = (n) => roles.find((r) => r.name === n);
check(byName("Moderator") && byName("Team") && byName("Gast"), "Rollen aus Vorlagen erstellt");
check(byName("Gast").position < byName("Team").position && byName("Team").position < byName("Moderator").position, "Neue Rollen landen unten in der Hierarchie");
check(byName("Moderator").hoist && byName("Moderator").mentionable && (byName("Moderator").permissions & (1 << 16)) !== 0, "Vorlage setzt Rechte und Optionen");

// Aussehen: Gast bearbeiten
await a.getByRole("tab", { name: "Aussehen" }).click();
await a.getByLabel("Rollenname").fill("Gäste");
await a.getByRole("button", { name: "Rollenfarbe: #1abc9c" }).click();
await a.getByRole("switch", { name: "Erwähnbar" }).click();
check(await a.getByText("@Gäste", { exact: false }).first().isVisible(), "Vorschau zeigt Erwähnung der Rolle");
await a.getByRole("button", { name: "Icon 🧪" }).click();
await a.screenshot({ path: `${SHOTS}/pr3-rollen-aussehen.png` });
await a.getByRole("button", { name: "Änderungen speichern" }).click();
await a.getByText("Gespeichert").first().waitFor();
await a.waitForTimeout(300);
roles = (await call(a, `/guilds/${gid}`)).data.roles;
const gast = roles.find((r) => r.name === "Gäste");
check(gast && gast.color === "#1abc9c" && gast.mentionable === true && gast.icon === "🧪", "Aussehen gespeichert (Name, Farbe, erwähnbar, Icon)", JSON.stringify(gast));

// Berechtigungen
await a.getByRole("tab", { name: /Berechtigungen/ }).click();
await a.getByLabel("Berechtigung suchen").fill("claude");
check(await a.getByRole("switch", { name: "Claude nutzen" }).isVisible() && (await a.getByRole("switch", { name: "Kanäle verwalten" }).count()) === 0, "Berechtigungen: Suche filtert");
await a.getByRole("switch", { name: "Claude nutzen" }).click();
await a.getByLabel("Berechtigung suchen").fill("");
await a.screenshot({ path: `${SHOTS}/pr4-rollen-rechte.png` });
await a.getByRole("button", { name: "Änderungen speichern" }).click();
await a.getByText("Gespeichert").first().waitFor();
await a.waitForTimeout(300);
roles = (await call(a, `/guilds/${gid}`)).data.roles;
check((roles.find((r) => r.name === "Gäste").permissions & (1 << 17)) !== 0, "Recht „Claude nutzen“ gespeichert");
await a.getByRole("button", { name: "Alle löschen" }).click();
await a.getByRole("button", { name: "Änderungen speichern" }).click();
await a.waitForTimeout(700);
roles = (await call(a, `/guilds/${gid}`)).data.roles;
check(roles.find((r) => r.name === "Gäste").permissions === 0, "„Alle löschen“ entfernt alle Rechte");

// Mitglieder: Ben bekommt „Team“
await a.getByRole("button", { name: "Rolle Team" }).click();
await a.getByRole("tab", { name: /Mitglieder/ }).click();
await a.getByRole("button", { name: "Mitglieder hinzufügen" }).first().click();
await a.getByRole("dialog", { name: "Mitglieder hinzufügen" }).getByText("Ben Roth").click();
await a.waitForTimeout(700);
let mem = (await call(a, `/guilds/${gid}/members`)).data.find((m) => m.id === bId);
const teamId = roles.find((r) => r.name === "Team").id;
check(mem.role_ids.includes(teamId), "Mitglied zur Rolle hinzugefügt");
await a.keyboard.press("Escape");
await a.waitForTimeout(600);
check(await a.getByRole("dialog", { name: "Mitglieder hinzufügen" }).count() === 0 && await a.getByRole("dialog", { name: /Server-Einstellungen/ }).count() === 1, "Esc schließt erst den Hinzufügen-Dialog");
await a.screenshot({ path: `${SHOTS}/pr5-rollen-mitglieder.png` });
await a.getByRole("button", { name: "Entfernen" }).first().click();
await a.waitForTimeout(700);
mem = (await call(a, `/guilds/${gid}/members`)).data.find((m) => m.id === bId);
check(!mem.role_ids.includes(teamId), "Mitglied aus Rolle entfernt");

// Reihenfolge per Tastatur: Gäste eins nach oben (über Team)
await a.getByRole("button", { name: "Rolle Gäste" }).focus();
await a.keyboard.press("Alt+ArrowUp");
await a.waitForTimeout(800);
roles = (await call(a, `/guilds/${gid}`)).data.roles;
check(roles.find((r) => r.name === "Gäste").position > roles.find((r) => r.name === "Team").position, "Reihenfolge per Alt+↑ gespeichert");

// ---------------------------------------------------------------- Hierarchie (Server)
const mod = roles.find((r) => r.name === "Moderator"), team = roles.find((r) => r.name === "Team"), gaeste = roles.find((r) => r.name === "Gäste");
const admin = roles.find((r) => r.name === "Admin");
await call(a, `/guilds/${gid}/roles/${mod.id}`, "PATCH", { permissions: mod.permissions | (1 << 4) | (1 << 5) });
await call(a, `/guilds/${gid}/roles/${mod.id}/members/${bId}`, "PUT");
check((await call(b, `/guilds/${gid}/roles/${admin.id}`, "PATCH", { name: "gehackt" })).status === 403, "Hierarchie: höhere Rolle nicht bearbeitbar");
check((await call(b, `/guilds/${gid}/roles/${mod.id}`, "PATCH", { name: "Ober-Mod" })).status === 403, "Hierarchie: eigene höchste Rolle nicht bearbeitbar");
check((await call(b, `/guilds/${gid}/roles/${admin.id}/members/${bId}`, "PUT")).status === 403, "Hierarchie: höhere Rolle nicht selbst vergeben");
check((await call(b, `/guilds/${gid}/members/${bId}`, "PATCH", { roleIds: [mod.id, admin.id] })).status === 403, "Hierarchie: auch nicht über die Mitglieder-Route");
check((await call(b, `/guilds/${gid}/roles/${team.id}`, "PATCH", { permissions: 1 << 15 })).status === 403, "Keine Rechte vergeben, die man selbst nicht hat");
check((await call(b, `/guilds/${gid}/roles/${team.id}`, "PATCH", { name: "Team ✓" })).status === 200, "Niedrigere Rolle bearbeitbar");
const order = [admin.id, mod.id, team.id, gaeste.id];
check((await call(b, `/guilds/${gid}/roles/order`, "PUT", { order: [admin.id, team.id, mod.id, gaeste.id] })).status === 403, "Reihenfolge: nichts über die eigene Rolle schieben");
check((await call(b, `/guilds/${gid}/roles/order`, "PUT", { order })).status === 200, "Reihenfolge unterhalb der eigenen Rolle erlaubt");
check((await call(b, `/guilds/${gid}/roles/${admin.id}`, "DELETE")).status === 403, "Höhere Rolle nicht löschbar");

// Ben sieht im Editor „Nur ansehen“ für Admin
await b.reload();
await b.getByRole("button", { name: `Firma ${rnd}`, exact: true }).click();
await b.getByText(`Firma ${rnd}`, { exact: true }).first().click();
await b.getByText("Server-Einstellungen").click();
await nav(b, "Rollen").click();
await b.getByRole("button", { name: "Rolle Admin" }).click();
await b.getByText("Nur ansehen.").waitFor();
check(true, "Editor zeigt höhere Rolle schreibgeschützt");
await b.screenshot({ path: `${SHOTS}/pr6-rollen-gesperrt.png` });

// Hell
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.getByRole("button", { name: "Rolle Moderator" }).click();
await a.getByRole("tab", { name: "Aussehen" }).click();
await a.waitForTimeout(300);
await a.screenshot({ path: `${SHOTS}/pr7-rollen-hell.png` });

await browser.close();
console.log(failed ? `Profil/Rollen-E2E: ${failed} Fehler` : "Profil/Rollen-E2E fertig");
process.exit(failed ? 1 : 0);
