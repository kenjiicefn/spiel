// Barrierefreiheits-Prüfung (ohne axe): node e2e/a11y.mjs [baseUrl] [screenshotDir]
// Prüft: Landmarks, Skip-Link, Namen von Bedienelementen, sichtbarer Fokus, Fokusfalle + Fokus-Rückgabe + Esc,
// Live-Regionen (Toasts, neue Nachrichten), prefers-reduced-motion, Kontrast (dark/light, über Screenshot-Pixel),
// Touch-Ziele auf dem Handy und deutsche Beschriftungen in der englischen Oberfläche.
import { createRequire } from "node:module";
import { measureContrast, unnamedControls, smallTargets } from "./a11y-lib.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs"); fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };

const browser = await chromium.launch();
const helperCtx = await browser.newContext(); const helper = await helperCtx.newPage(); await helper.goto("about:blank");
const mkPage = async (opts = {}) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts }); const p = await ctx.newPage(); p.on("pageerror", (e) => console.log("PAGEERROR", e.message)); return p; };

async function register(page, name, url = BASE) {
  await page.goto(url); await page.getByText("Registrieren").click();
  const inputs = page.locator("form input"); await inputs.nth(0).fill(name); await inputs.nth(1).fill(name.toUpperCase()); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const page = await mkPage();
await register(page, "acc" + rnd);
await page.getByTitle("Server hinzufügen").click();
await page.getByText("Business", { exact: false }).first().click().catch(() => {});
await page.locator("input").last().fill("Barrierefrei " + rnd);
await page.getByRole("button", { name: "Erstellen" }).click();
await page.getByText("Willkommen in #allgemein!").waitFor();

// ---------------------------------------------------------------- Landmarks & Skip-Link
const lm = await page.evaluate(() => ({ main: document.querySelectorAll("[role=main], main").length, aside: document.querySelectorAll("aside").length, nav: document.querySelectorAll("nav").length, lang: document.documentElement.lang, h1: document.querySelectorAll("h1").length }));
check(lm.main >= 1 && lm.aside >= 1 && lm.nav >= 1, "Landmarks main/aside/nav vorhanden", JSON.stringify(lm));
check(lm.lang === "de", "html lang gesetzt (de)", lm.lang);
await page.reload(); await page.getByText("Willkommen in #allgemein!").waitFor(); await page.mouse.click(3, 3);
await page.keyboard.press("Tab");
const first = await page.evaluate(() => ({ cls: document.activeElement?.className ?? "", text: document.activeElement?.textContent }));
check(/skip-link/.test(first.cls), "Skip-Link ist das erste Tab-Ziel", JSON.stringify(first));
await page.keyboard.press("Enter");
check(await page.evaluate(() => document.activeElement?.id === "main-content"), "Skip-Link springt zum Hauptinhalt");

// ---------------------------------------------------------------- Namen von Bedienelementen
const views = [["Heute"], ["Aufgaben"], ["Kunden & Deals"], ["Angebote & Rechnungen"], ["Team-Stand"], ["Kalender"], ["Social-Planer"], ["Konnektoren"]];
const unnamed = {};
const goto = async (label) => { await page.locator(`text="${label}"`).first().click().catch(() => {}); await page.waitForTimeout(800); };
unnamed.chat = await unnamedControls(page);
for (const [v] of views) { await goto(v); unnamed[v] = await unnamedControls(page); }
for (const ch of ["datenträger", "wiki", "aufgaben", "allgemein"]) { await page.locator(`[data-channel-id], a, button`).filter({ hasText: new RegExp("^" + ch + "$") }).first().click().catch(() => {}); await page.waitForTimeout(700); unnamed["#" + ch] = await unnamedControls(page); }
for (const [k, v] of Object.entries(unnamed)) check(v.length === 0, `Alle Bedienelemente benannt: ${k}`, v.slice(0, 6).join(" | "));

// ---------------------------------------------------------------- Dialog: Fokusfalle, Esc, Fokus-Rückgabe
await goto("allgemein");
const trigger = page.getByTitle("Einstellungen").first();
await trigger.focus(); await page.keyboard.press("Enter");
await page.getByRole("dialog", { name: "Einstellungen" }).waitFor();
const dlg = await page.evaluate(() => { const d = document.querySelector("[role=dialog]"); return { modal: d?.getAttribute("aria-modal"), inside: d?.contains(document.activeElement), labelled: !!(d?.getAttribute("aria-labelledby") || d?.getAttribute("aria-label")) }; });
check(dlg.modal === "true" && dlg.labelled, "Dialog hat aria-modal und einen Namen", JSON.stringify(dlg));
check(dlg.inside, "Fokus liegt beim Öffnen im Dialog");
let escaped = 0; for (let i = 0; i < 60; i++) { await page.keyboard.press("Tab"); if (!(await page.evaluate(() => document.querySelector("[role=dialog]")?.contains(document.activeElement)))) escaped++; }
check(escaped === 0, "Fokusfalle: 60× Tab bleibt im Dialog", String(escaped));
escaped = 0; for (let i = 0; i < 20; i++) { await page.keyboard.press("Shift+Tab"); if (!(await page.evaluate(() => document.querySelector("[role=dialog]")?.contains(document.activeElement)))) escaped++; }
check(escaped === 0, "Fokusfalle: Shift+Tab bleibt im Dialog", String(escaped));
await page.keyboard.press("Escape"); await page.waitForTimeout(500);
check((await page.locator("[role=dialog]").count()) === 0, "Esc schließt den Dialog");
check(await page.evaluate(() => document.activeElement?.getAttribute("title") === "Einstellungen"), "Fokus kehrt zum auslösenden Knopf zurück", await page.evaluate(() => document.activeElement?.outerHTML?.slice(0, 80)));
// Bestätigungsdialog (confirmDialog) und Befehlspalette
await page.keyboard.press("Control+k"); await page.waitForTimeout(400);
check(await page.evaluate(() => !!document.querySelector("[role=dialog], [role=combobox]")), "Befehlspalette hat Dialog-/Combobox-Rolle");
await page.keyboard.press("Escape"); await page.waitForTimeout(300);

// ---------------------------------------------------------------- Sichtbarer Fokus
await goto("allgemein"); await page.evaluate(() => (document.activeElement)?.blur?.());
let noRing = []; 
for (let i = 0; i < 40; i++) {
  await page.keyboard.press("Tab");
  const r = await page.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; const cs = getComputedStyle(el); const vis = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none"; const field = el.matches("input, textarea, select, [contenteditable]"); return { vis: vis || field, name: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30) }; });
  if (r && !r.vis) noRing.push(r.name);
}
check(noRing.length === 0, "Fokusring sichtbar (40 Tab-Schritte im Chat)", noRing.join(" | "));

// ---------------------------------------------------------------- Live-Regionen
check(await page.evaluate(() => !!document.querySelector(".toast-host[aria-live=polite][role=status]")), "Toast-Bereich ist eine aria-live-Region");
check(await page.evaluate(() => !!document.querySelector("[data-live=polite][role=status]") && !!document.querySelector("[data-live=assertive][role=alert]")), "Globale Live-Regionen (polite/assertive) vorhanden");
const inv = await page.evaluate(async () => { const gs = await (await fetch("/api/guilds")).json(); const r = await fetch(`/api/guilds/${gs[0].id}/invites`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }); return (await r.json()).code; });
const b = await mkPage(); await register(b, "bea" + rnd, `${BASE}/invite/${inv}`); await b.getByRole("button", { name: "Beitreten", exact: true }).click(); await b.getByText("Willkommen in #allgemein!").waitFor();
await goto("allgemein"); await page.waitForTimeout(500);
await b.locator("textarea").fill("Barrierefreie Testnachricht"); await b.keyboard.press("Enter");
await page.waitForFunction(() => /Neue Nachricht von BEA/i.test(document.querySelector("[data-live=polite]")?.textContent ?? ""), null, { timeout: 8000 }).then(() => check(true, "Neue Nachricht wird in der Live-Region angesagt"), () => check(false, "Neue Nachricht wird in der Live-Region angesagt", "keine Ansage"));
await b.context().close();

// ---------------------------------------------------------------- Bewegung reduzieren
const rm = await mkPage({ reducedMotion: "reduce" }); await rm.goto(BASE); await rm.waitForTimeout(800);
const dur = await rm.evaluate(() => { const el = document.querySelector("button, input"); const cs = getComputedStyle(el); return { t: cs.transitionDuration, a: cs.animationDuration }; });
check(/^0(\.00\d+)?s(, 0(\.00\d+)?s)*$/.test(dur.t) , "prefers-reduced-motion: Übergänge praktisch aus", JSON.stringify(dur));
await rm.context().close();

// ---------------------------------------------------------------- Kontrast (dark + light)
const contrastViews = [["Chat", "allgemein"], ["Heute", "Heute"], ["Aufgaben", "Aufgaben"], ["Kunden", "Kunden & Deals"], ["Rechnungen", "Angebote & Rechnungen"], ["Kalender", "Kalender"], ["Konnektoren", "Konnektoren"]];
for (const theme of ["dark", "light"]) {
  await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  const agg = new Map(); let total = 0;
  for (const [name, label] of contrastViews) { await goto(label); await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme); await page.waitForTimeout(900); let r = await measureContrast(page, helper); if (r.fails.length) { await page.waitForTimeout(800); r = await measureContrast(page, helper); } /* Übergangsanimationen abwarten */ if (r.fails.length) await page.screenshot({ path: `${SHOTS}/a11y-fail-${theme}-${name}.png` }); total += r.total; for (const f of r.fails) { const k = `${f.color}|${f.sel}`; if (!agg.has(k)) agg.set(k, { ...f, view: name, n: 0 }); agg.get(k).n++; } }
  const list = [...agg.values()].sort((a, b) => a.ratio - b.ratio);
  if (list.length) console.log("DBG", JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("span")].filter((e) => e.textContent.length === 2 && e.className.includes("tracking-tight")).map((e) => { const r = e.getBoundingClientRect(); return [e.parentElement?.outerHTML.slice(0, 300), r.x, r.y]; }))));
  check(list.length === 0, `Kontrast ${theme}: ${total} Textstellen geprüft, ${list.length} unter Schwelle`, "\n   " + list.slice(0, 12).map((f) => `${f.ratio}<${f.need} "${f.text}" fg=${f.color} bg=${f.bg} ${f.view} ${f.sel}`).join("\n   "));
  await page.screenshot({ path: `${SHOTS}/a11y-${theme}.png` });
}
await page.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

// ---------------------------------------------------------------- Englische Oberfläche: keine deutschen Beschriftungen an Bedienelementen
await page.evaluate(() => localStorage.setItem("nexus.lang", "en")); await page.reload(); await page.waitForTimeout(1500);
check(await page.evaluate(() => document.documentElement.lang === "en"), "html lang wechselt auf en");
const DE = /[äöüßÄÖÜ]|\b(Nachricht|Kanal|Einstellungen|Suche|Schließen|Öffnen|Speichern|Löschen|Abbrechen|Hinzufügen|Erstellen|Aufgabe|Kunden|Rechnung|Termin)\b/;
const germanLabels = {};
for (const [name, label] of [["Chat", null], ["Today", "Today"], ["Tasks", "Tasks"], ["Customers", "Customers & deals"], ["Calendar", "Calendar"]]) {
  if (label) await page.locator(`text="${label}"`).first().click().catch(() => {}); await page.waitForTimeout(700);
  germanLabels[name] = await page.evaluate((src) => { const re = new RegExp(src); const out = []; for (const el of document.querySelectorAll("[aria-label],[title]")) { for (const a of ["aria-label", "title"]) { const v = el.getAttribute(a); if (v && re.test(v) && !/allgemein|ankündigungen|datenträger|Barrierefrei|Produktivität/i.test(v)) out.push(v); } } return out; }, DE.source);
}
for (const [k, v] of Object.entries(germanLabels)) check(v.length === 0, `Englisch: keine deutschen aria-label/title (${k})`, v.slice(0, 5).join(" | "));
await page.evaluate(() => localStorage.removeItem("nexus.lang"));

// ---------------------------------------------------------------- Touch-Ziele auf dem Handy
const m = await mkPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await register(m, "mob" + rnd); await m.getByTitle("Server hinzufügen").first().click({ timeout: 8000 }).catch(async () => { await m.getByLabel("Seitenleiste öffnen").click(); await m.getByTitle("Server hinzufügen").click(); });
await m.locator("input").last().fill("Handy " + rnd); await m.getByRole("button", { name: "Erstellen" }).click(); await m.getByText("Willkommen in #allgemein!").waitFor();
await m.waitForTimeout(800);
const small = {};
small.Chat = await smallTargets(m);
await m.getByLabel("Seitenleiste öffnen").click().catch(() => {}); await m.waitForTimeout(500); small.Seitenleiste = await smallTargets(m);
await m.keyboard.press("Escape");
for (const [k, v] of Object.entries(small)) check(v.length === 0, `Touch-Ziele ≥ 44 px (Handy, ${k})`, v.slice(0, 8).map((s) => `${s.sel} ${s.w}×${s.h}`).join(" | "));
await m.screenshot({ path: `${SHOTS}/a11y-mobile.png` });
await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nA11y-E2E fertig – alles grün"); process.exit(failed ? 1 : 0);
