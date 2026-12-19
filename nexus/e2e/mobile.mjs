// Mobil-E2E (iPhone 13 + Pixel 7): Schublade, Tab-Leiste, Bottom-Sheets, Mitglieder-Schublade, kein Horizontal-Scroll, Touch-Ziele.
// node e2e/mobile.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-mobile";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (cond, m) => { console.log(cond ? "✓" : "✗", m); if (!cond) failed++; };

const browser = await chromium.launch();
for (const [label, dev] of [["iPhone 13", devices["iPhone 13"]], ["Pixel 7", devices["Pixel 7"]]]) {
  const tag = label.replace(/\W/g, "").toLowerCase();
  const rnd = Math.random().toString(36).slice(2, 7);
  console.log(`\n== ${label} ==`);
  const ctx = await browser.newContext({ ...dev });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); failed++; });
  const noHScroll = async (where) => {
    const r = await page.evaluate(() => {
      const w = innerWidth;
      const bad = [...document.querySelectorAll("#root *")].filter((e) => {
        const b = e.getBoundingClientRect();
        if (!b.width || (b.right <= w + 1 && b.left >= -1)) return false;
        for (let p = e; p; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.position === "fixed" || p.matches(".nav-drawer,.member-drawer,.scroll-row,.tabbar") || /(auto|scroll|hidden)/.test(cs.overflowX)) return false;
        }
        return true;
      }).slice(0, 3).map((e) => `${e.tagName}.${String(e.className).slice(0, 50)}`);
      return { sw: document.documentElement.scrollWidth, w, bad };
    });
    check(r.sw <= r.w && r.bad.length === 0, `kein Horizontal-Scroll: ${where} (${r.sw}/${r.w}${r.bad.length ? " " + r.bad.join(" | ") : ""})`);
  };

  // viewport-Meta
  await page.goto(BASE);
  const meta = await page.evaluate(() => document.querySelector('meta[name=viewport]')?.content ?? "");
  check(/viewport-fit=cover/.test(meta) && /width=device-width/.test(meta), "viewport-Meta mit viewport-fit=cover");
  await page.screenshot({ path: `${SHOTS}/${tag}-01-login.png` });
  await noHScroll("Login");

  // Registrieren
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill("mob" + rnd); await inputs.nth(1).fill("Mobil " + rnd); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
  await page.getByTestId("onboarding").waitFor();
  check(await page.locator(".tabbar").isVisible(), "Tab-Leiste sichtbar");
  const burger = page.getByLabel("Seitenleiste öffnen");
  const bb = await burger.boundingBox();
  check(bb.width >= 44 && bb.height >= 44, `Burger-Button >= 44 px (${bb.width}x${bb.height})`);
  await noHScroll("Startseite");
  await page.screenshot({ path: `${SHOTS}/${tag}-02-start.png` });
  await page.getByLabel("Begrüßung ausblenden").click();

  // Tab-Ziele
  const tabs = await page.locator(".tabbar button").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
  check(tabs.length === 4 && tabs.every(([w, h]) => w >= 44 && h >= 44), "4 Tabs, alle >= 44 px");
  const bar = await page.locator(".tabbar").boundingBox();
  const vh = await page.evaluate(() => innerHeight);
  check(Math.abs(bar.y + bar.height - vh) <= 1, "Tab-Leiste sitzt unten bündig");

  // Schublade: Server anlegen
  const drawerClosedBox = await page.locator(".nav-drawer").boundingBox();
  check(drawerClosedBox.x + drawerClosedBox.width <= 1, "Schublade zu: außerhalb des Bildschirms");
  await burger.click();
  await page.getByTitle("Server hinzufügen").waitFor({ state: "visible" });
  await page.waitForTimeout(450);
  const drawerBox = await page.locator(".nav-drawer").boundingBox();
  check(drawerBox.x >= -1 && drawerBox.width <= (await page.evaluate(() => innerWidth)), "Schublade offen und im Bild");
  await page.screenshot({ path: `${SHOTS}/${tag}-03-drawer.png` });
  await page.getByTitle("Server hinzufügen").click();
  const dlg = page.getByRole("dialog");
  await dlg.waitFor();
  await page.waitForTimeout(500);
  const db = await dlg.boundingBox();
  const [iw, ih] = await page.evaluate(() => [innerWidth, innerHeight]);
  check(Math.abs(db.x) <= 1 && Math.abs(db.width - iw) <= 2 && Math.abs(db.y + db.height - ih) <= 2, `Modal ist Bottom-Sheet (${Math.round(db.width)}x${Math.round(db.height)} unten bündig)`);
  await page.screenshot({ path: `${SHOTS}/${tag}-04-sheet.png` });
  await page.locator("input").last().fill("Mobil " + rnd);
  await page.getByRole("button", { name: "Erstellen" }).click();
  await page.getByText("Willkommen in #allgemein!").waitFor();
  check(true, "Server per Handy erstellt");
  await page.waitForTimeout(500);

  // Schublade: Kanalwahl schließt sie
  // nach dem Serverwechsel bleibt die Schublade offen (man wählt gleich einen Kanal)
  if ((await page.locator(".nav-drawer").getAttribute("data-open")) !== "true") { await burger.click(); await page.waitForTimeout(450); }
  const rows = await page.locator(".nav-drawer .row-interactive").evaluateAll((els) => els.slice(0, 12).map((e) => e.getBoundingClientRect().height));
  check(rows.length > 3 && rows.every((h) => h >= 44), `Seitenleisten-Zeilen >= 44 px (min ${Math.min(...rows)})`);
  await page.screenshot({ path: `${SHOTS}/${tag}-05-drawer-guild.png` });
  await page.locator('[data-channel-id]', { hasText: "ankündigungen" }).click();
  await page.waitForTimeout(600);
  check((await page.locator(".nav-drawer").boundingBox()).x < -100, "Schublade schließt nach Kanalwahl");

  // Nachricht senden + Layout
  await page.locator("textarea").fill("Hallo vom Handy! Eine längere Zeile, die sauber umbrechen muss und nichts seitlich verschieben darf.");
  await page.keyboard.press("Enter");
  await page.getByText("Hallo vom Handy!").waitFor();
  await page.locator("textarea").fill("x");
  await page.waitForTimeout(300);
  check(await page.locator(".tabbar").getAttribute("data-hidden") === "true", "Tab-Leiste weicht der Tastatur (Eingabe fokussiert)");
  await page.locator("textarea").fill(""); await page.locator("textarea").blur();
  await page.waitForTimeout(300);
  await noHScroll("Chat");
  await page.screenshot({ path: `${SHOTS}/${tag}-06-chat.png` });

  // Mitglieder-Schublade
  await page.getByLabel("Mitgliederliste").click();
  await page.waitForTimeout(500);
  const mb = await page.locator(".member-drawer").boundingBox();
  check(mb.x + mb.width <= iw + 1 && mb.x >= 0 && mb.width > 200, "Mitglieder-Schublade fährt von rechts ein");
  await page.screenshot({ path: `${SHOTS}/${tag}-07-members.png` });
  await page.mouse.click(10, ih / 2);
  await page.waitForTimeout(800);
  check((await page.locator(".member-drawer").boundingBox()).x >= iw - 1, "Mitglieder-Schublade schließt per Tipp daneben");

  // Tabs: Heute, Anrufe, Profil, Chat
  await page.locator('[data-tab="today"]').click();
  await page.getByText(/Guten (Morgen|Tag|Abend)|Gute Nacht/).first().waitFor();
  await page.waitForTimeout(800);
  await noHScroll("Heute");
  await page.screenshot({ path: `${SHOTS}/${tag}-08-today.png` });
  await page.locator('[data-tab="calls"]').click();
  await page.getByText("Sprachkanäle in").waitFor();
  await page.screenshot({ path: `${SHOTS}/${tag}-09-calls.png` });
  await page.getByLabel("Schließen").click();
  await page.locator('[data-tab="me"]').click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${SHOTS}/${tag}-10-profile.png` });
  await page.keyboard.press("Escape");
  await page.locator('[data-tab="chat"]').click();
  await page.waitForTimeout(500);

  // Alle Business-Module ohne Horizontal-Scroll
  for (const m of ["tasks", "crm", "invoices", "calendar", "social", "connectors"]) {
    await page.evaluate((m) => { location.hash = location.hash.replace(/\/[^/]*$/, "/hub:" + m); }, m);
    await page.waitForTimeout(1100);
    await noHScroll("Modul " + m);
  }
  // Befehlspalette
  await page.keyboard.press("Control+k");
  await page.getByTestId("command-palette").waitFor();
  const pb = await page.getByTestId("command-palette").boundingBox();
  check(pb.width <= iw && pb.x >= 0, "Befehlspalette passt auf den Bildschirm");
  await page.screenshot({ path: `${SHOTS}/${tag}-11-palette.png` });
  await page.keyboard.press("Escape");
  await ctx.close();
}
await browser.close();
console.log(failed ? `\n${failed} Fehler` : "\nAlles grün");
process.exit(failed ? 1 : 0);
