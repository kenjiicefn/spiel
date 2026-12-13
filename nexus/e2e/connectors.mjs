// E2E Konnektoren & Social-Planer: node e2e/connectors.mjs [baseUrl] [screenshotDir]
// Katalog filtern/suchen, generischen Webhook anlegen, Test-Ereignis → Nachricht im Kanal,
// Social-Post anlegen → im Kalender sichtbar, Freigabe durch zweite Person (mit Benachrichtigung).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-connectors";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };

const browser = await chromium.launch();
const mk = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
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
const hub = (page, label) => page.getByTestId("hub-nav").getByText(label, { exact: true }).click();

let a, b;
try {
  a = await mk(); b = await mk();
  await register(a, "cora" + rnd);
  await a.getByTitle("Server hinzufügen").click();
  await a.locator("input").last().fill("Laden " + rnd);
  await a.getByRole("button", { name: "Erstellen" }).click();
  await a.getByText("Willkommen in #allgemein!").waitFor();
  const invite = await a.evaluate(async () => {
    const gs = await (await fetch("/api/guilds")).json();
    const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    return (await r.json()).code;
  });
  await register(b, "dirk" + rnd, `${BASE}/invite/${invite}`);
  await b.getByRole("button", { name: "Beitreten", exact: true }).click();
  await b.getByText("Willkommen in #allgemein!").waitFor();
  check(true, "Zwei Personen im Server");

  // ---------------------------------------------------------- Katalog
  await hub(a, "Konnektoren");
  await a.getByText("Verbinde Nexus mit deinen Tools").waitFor({ timeout: 10000 });
  const total = await a.getByTestId(/^provider-/).count();
  check(total >= 150, `Katalog zeigt ${total} Dienste`);
  const ids = await a.evaluate(() => [...document.querySelectorAll('[data-testid^="provider-"]')].map((e) => e.getAttribute("data-testid")));
  check(new Set(ids).size === ids.length, "Jeder Dienst erscheint genau einmal");
  // Beliebt + Verbindungsart
  await a.getByRole("tab", { name: "Beliebt" }).click();
  await a.waitForFunction(() => !document.querySelector('[data-testid="provider-hetzner"]'), null, { timeout: 5000 }).catch(() => {});
  const popular = await a.getByTestId(/^provider-/).count();
  check(popular >= 15 && popular < 60 && await a.getByTestId("provider-stripe").isVisible(), `„Beliebt“ zeigt ${popular} Dienste`);
  await a.getByRole("tab", { name: "Alle" }).click();
  await a.getByRole("group", { name: "Verbindungsart" }).getByRole("button", { name: /^API-Schlüssel/ }).click();
  await a.waitForFunction(() => !document.querySelector('[data-testid="provider-github"]'), null, { timeout: 5000 }).catch(() => {});
  check(await a.getByTestId("provider-lexoffice").isVisible() && !(await a.getByTestId("provider-github").isVisible().catch(() => false)), "Filter „API-Schlüssel“ greift");
  await a.getByRole("group", { name: "Verbindungsart" }).getByRole("button", { name: "Alle Arten" }).click();
  // Suche über Kategorie/Schlüsselwörter
  await a.getByPlaceholder("Dienst suchen …").fill("versand");
  await a.waitForFunction(() => document.querySelectorAll('[data-testid^="provider-"]').length < 30, null, { timeout: 5000 }).catch(() => {});
  check(await a.getByTestId("provider-dhl").isVisible() && await a.getByTestId("provider-sendcloud").isVisible(), "Suche „versand“ findet DHL und Sendcloud");
  await a.screenshot({ path: `${SHOTS}/c0-suche.png` });
  // Detail mit Ereignis-Vorschau
  await a.getByPlaceholder("Dienst suchen …").fill("paypal");
  await a.getByTestId("provider-paypal").click();
  await a.getByTestId("event-preview").waitFor();
  check(await a.getByText("Geheimer Schlüssel in der Webhook-URL").first().isVisible(), "Detail zeigt Prüfverfahren und Beispiel-Nachricht");
  await a.screenshot({ path: `${SHOTS}/c0-detail.png` });
  await a.keyboard.press("Escape");
  await a.getByPlaceholder("Dienst suchen …").fill("");
  await a.getByRole("tab", { name: "Zahlungen" }).click();
  await a.waitForFunction(() => !document.querySelector('[data-testid="provider-shopify"]'), null, { timeout: 5000 }).catch(() => {});
  check(await a.getByTestId("provider-stripe").isVisible() && !(await a.getByTestId("provider-shopify").isVisible().catch(() => false)), "Kategorie „Zahlungen“ filtert");
  await a.getByRole("tab", { name: "Alle" }).click();
  await a.getByPlaceholder("Dienst suchen …").fill("gmail");
  await a.waitForFunction(() => document.querySelectorAll('[data-testid^="provider-"]').length < 4, null, { timeout: 5000 }).catch(() => {});
  check(await a.getByTestId("provider-google").isVisible() && (await a.getByTestId(/^provider-/).count()) < 4, "Suche „gmail“ findet Google Workspace");
  await a.getByPlaceholder("Dienst suchen …").fill("");
  await a.screenshot({ path: `${SHOTS}/c1-katalog.png` });

  // ---------------------------------------------------------- Generischer Webhook
  await a.getByTestId("provider-webhook").click();
  await a.getByText("Eingehende Webhooks").waitFor();
  await a.getByRole("button", { name: "Webhook anlegen" }).click();
  await a.getByPlaceholder("z. B. Website-Formular").fill("Kontaktformular");
  await a.getByRole("button", { name: "Anlegen", exact: true }).click();
  await a.getByTestId("hook-item").waitFor();
  const url = await a.getByTestId("hook-url").textContent();
  check(/\/api\/hooks\/[a-z0-9]+$/.test(url ?? ""), `Webhook-URL angezeigt (${url})`);
  await a.getByRole("button", { name: "Testen" }).click();
  await a.getByText(/Test-Ereignis in #allgemein gepostet/).waitFor({ timeout: 8000 });
  await a.getByTestId("event-log").getByText("Test-Ereignis aus Nexus").waitFor({ timeout: 8000 });
  check(true, "Test-Ereignis verarbeitet und im Ereignisprotokoll");
  await a.screenshot({ path: `${SHOTS}/c2-webhook.png` });
  // echte, extern signierte Anfrage (wie ein fremdes System)
  const ext = await a.evaluate(async (u) => {
    const hid = u.split("/").pop();
    const { secret } = await (await fetch(`/api/integrations/hooks/${hid}/secret`)).json();
    const body = JSON.stringify({ event: "lead.created", title: "Neue Anfrage über die Website", text: "Bitte um Rückruf", name: "Mia Muster" });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))].map((x) => x.toString(16).padStart(2, "0")).join("");
    const ok = await fetch(`/api/hooks/${hid}`, { method: "POST", headers: { "content-type": "application/json", "x-nexus-signature": sig }, body });
    const bad = await fetch(`/api/hooks/${hid}`, { method: "POST", headers: { "content-type": "application/json", "x-nexus-signature": "deadbeef" }, body });
    return [ok.status, bad.status];
  }, url);
  check(ext[0] === 200 && ext[1] === 401, `Signierte Anfrage angenommen (${ext[0]}), falsche Signatur abgelehnt (${ext[1]})`);
  await a.keyboard.press("Escape");
  await a.getByText("allgemein", { exact: true }).first().click();
  await a.getByText("Test-Ereignis aus Nexus").first().waitFor({ timeout: 8000 });
  await b.getByText("Neue Anfrage über die Website").first().waitFor({ timeout: 8000 });
  check(true, "Webhook-Nachrichten erscheinen im Kanal (auch beim Kollegen in Echtzeit)");
  await a.screenshot({ path: `${SHOTS}/c3-chat.png` });

  // ---------------------------------------------------------- Social-Planer
  await hub(b, "Social-Planer");
  await hub(a, "Social-Planer");
  await a.getByRole("button", { name: "Beitrag erstellen" }).click();
  await a.getByPlaceholder(/Arbeitstitel/).fill("Sommer-Teaser " + rnd);
  await a.waitForTimeout(300);
  if ((await a.getByPlaceholder(/Arbeitstitel/).inputValue()) !== "Sommer-Teaser " + rnd) await a.getByPlaceholder(/Arbeitstitel/).fill("Sommer-Teaser " + rnd);
  await a.getByLabel("Beitragstext").fill("Bald ist es so weit ☀️ Unser Sommer-Drop kommt! #sommer #launch");
  await a.getByRole("group", { name: "Plattformen" }).getByText("X", { exact: true }).click();
  const when = new Date(); when.setDate(when.getDate() + 1); when.setHours(10, 30, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  await a.locator('input[type="datetime-local"]').fill(`${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}T10:30`);
  const counters = await a.getByTestId("char-counters").textContent();
  check(/X.*\/280/.test(counters) && /Instagram.*\/2200/.test(counters), "Zeichenzähler je Plattform");
  await a.getByTestId("preview").waitFor();
  await a.getByRole("button", { name: "Beitrag anlegen" }).click();
  await a.getByText("Beitrag erstellt").waitFor({ timeout: 8000 });
  await a.screenshot({ path: `${SHOTS}/c4-editor.png` });
  await a.getByRole("button", { name: "Freigabe anfordern" }).click();
  await a.getByText(/Freigabe angefordert/).first().waitFor({ timeout: 8000 });
  // Kollege bekommt Benachrichtigung
  await b.getByText(/bittet um Freigabe/).first().waitFor({ timeout: 8000 });
  check(true, "Freigabe angefordert, Kollege benachrichtigt");
  await a.getByRole("button", { name: "Schließen", exact: true }).last().click();
  // im Kalender sichtbar (ggf. nächster Monat)
  const dayKey = `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
  if (!(await a.locator(`[data-date="${dayKey}"]`).count()) || when.getMonth() !== new Date().getMonth()) {
    if (!(await a.locator(`[data-date="${dayKey}"]`).getByText("Sommer-Teaser " + rnd).count())) await a.getByRole("button", { name: "Weiter" }).click();
  }
  await a.locator(`[data-date="${dayKey}"]`).getByText("Sommer-Teaser " + rnd).waitFor({ timeout: 5000 });
  check(true, "Beitrag im Kalender am geplanten Tag");
  await a.screenshot({ path: `${SHOTS}/c5-kalender.png` });

  // Kollege gibt frei
  await b.getByRole("tab", { name: /Liste/ }).click();
  await b.getByTestId("list-row").filter({ hasText: "Sommer-Teaser " + rnd }).click();
  await b.getByTestId("approval-box").getByRole("button", { name: "Freigeben" }).click();
  await b.getByText("Freigegeben ✓").first().waitFor({ timeout: 8000 });
  await a.getByText(/hat „Sommer-Teaser .*“ freigegeben/).first().waitFor({ timeout: 8000 });
  check(true, "Kollege hat freigegeben, Anfragende wurde benachrichtigt");
  await b.screenshot({ path: `${SHOTS}/c6-freigabe.png` });
  const st = await a.evaluate(async () => {
    const gs = await (await fetch("/api/guilds")).json();
    const ps = await (await fetch(`/api/guilds/${gs[0].id}/social/posts`)).json();
    return ps[0]?.status;
  });
  check(st === "geplant", `Status nach Freigabe: ${st}`);
  await a.getByRole("tab", { name: /Board/ }).click();
  await a.getByTestId("col-geplant").getByText("Sommer-Teaser " + rnd).waitFor();
  check(true, "Board zeigt Beitrag in „Geplant“");
  await a.screenshot({ path: `${SHOTS}/c7-board.png` });
} catch (e) {
  console.log("✗ Abbruch:", e.message.split("\n")[0]);
  await a?.screenshot({ path: `${SHOTS}/fehler-a.png` }).catch(() => {});
  await b?.screenshot({ path: `${SHOTS}/fehler-b.png` }).catch(() => {});
  failed++;
}
await browser.close();
console.log(failed ? `${failed} Fehler` : "Alles grün");
process.exit(failed ? 1 : 0);
