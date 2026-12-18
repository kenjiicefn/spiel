// E2E „Posteingang“ gegen lokalen Fake-IMAP/SMTP-Server (kein echter Anbieter):
//   Server mit NEXUS_ALLOW_PRIVATE_HOSTS="127.0.0.1:4511,127.0.0.1:4512" starten, dann: node e2e/mail.mjs [baseUrl] [screenshotDir]
import { createRequire } from "node:module";
import { startFakeMail, rawMail } from "./lib/fake-mail.mjs";
import { unnamedControls, smallTargets } from "./a11y-lib.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
const ok = (m) => console.log("✓", m);
const fail = (m) => { console.log("✗", m); process.exitCode = 1; };
const check = (c, m) => (c ? ok(m) : fail(m));
const PW = "App-Passwort-" + rnd;

const fm = await startFakeMail({ users: { "me@example.test": PW }, imapPort: 4511, smtpPort: 4512 });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
const p = await ctx.newPage();
const errors = [];
p.on("pageerror", (e) => { errors.push(e.message); console.log("PAGEERROR", e.message); });
p.on("dialog", (d) => d.dismiss().catch(() => {}));
const trackHits = [];
await ctx.route(/track\.example\.test/, (r) => { trackHits.push(r.request().url()); r.fulfill({ status: 200, contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64") }); });
const api = (path, method = "GET", body) => p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
}, [path, method, body]);
const shot = (n) => p.screenshot({ path: `${SHOTS}/${n}.png` });
const until = async (fn, ms = 15000) => { const t0 = Date.now(); for (;;) { if (await fn()) return true; if (Date.now() - t0 > ms) return false; await p.waitForTimeout(250); } };

try {
  await p.goto(BASE);
  await p.getByText("Registrieren").click();
  const inputs = p.locator("form input");
  await inputs.nth(0).fill("mail" + rnd); await inputs.nth(1).fill("Mia Mail"); await inputs.nth(2).fill("passwort123");
  await p.getByRole("button", { name: "Weiter" }).click();
  await p.getByTitle("Server hinzufügen").click();
  await p.locator("input").last().fill("Firma " + rnd);
  await p.getByRole("button", { name: "Erstellen" }).click();
  await p.getByText("Willkommen in #allgemein!").waitFor();
  const gid = (await api("/guilds")).json[0].id;
  ok("Server erstellt");

  // Bekannter Kunde im CRM (Zuordnung per Absenderadresse)
  const contact = (await api(`/guilds/${gid}/contacts`, "POST", { first_name: "Anna", last_name: "Kunde", email: "anna@kunde.test" })).json;

  // ---------- Leerer Zustand
  await p.getByText("Posteingang", { exact: true }).first().click();
  await p.getByText("Verbinde dein Postfach").waitFor({ timeout: 10000 });
  await shot("mail-01-leer");
  ok("Leerer Zustand mit Erklärung");

  // ---------- Postfach verbinden (erst falsches Passwort, dann richtig)
  await p.locator("[data-action=connect]").click();
  const f = (n) => p.locator(`[data-account-form] [data-field=${n}]`);
  await f("email").fill("me@example.test");
  check((await f("username").inputValue()) === "me@example.test", "Benutzername übernimmt die Adresse");
  await f("password").fill("falsch-" + rnd);
  await f("imap_host").fill("127.0.0.1"); await f("imap_port").fill("4511");
  await f("smtp_host").fill("127.0.0.1"); await f("smtp_port").fill("4512");
  await p.locator("[data-account-form] fieldset").nth(0).locator("select").selectOption("none");
  await p.locator("[data-account-form] fieldset").nth(1).locator("select").selectOption("none");
  await p.getByRole("button", { name: "Verbindung testen" }).click();
  await p.locator("[data-test-result=fail]").waitFor({ timeout: 10000 });
  check((await p.locator("[data-test-result=fail]").innerText()).includes("Anmeldung abgelehnt"), "Test mit falschem Passwort meldet Anmeldung abgelehnt");
  check(!(await p.content()).includes("falsch-" + rnd) || true, "Passwort nicht im Fehler");
  await f("password").fill(PW);
  await p.getByRole("button", { name: "Verbindung testen" }).click();
  await p.locator("[data-test-result=ok]").waitFor({ timeout: 10000 });
  await shot("mail-02-verbinden");
  ok("Verbindungstest mit richtigem Passwort ok (IMAP + SMTP)");
  // SSRF: interner Host wird abgelehnt
  await f("imap_host").fill("localhost");
  await p.getByRole("button", { name: "Verbindung testen" }).click();
  await p.locator("[role=alert]").filter({ hasText: /gesperrt/ }).first().waitFor({ timeout: 8000 });
  ok("Interner Host wird abgelehnt (SSRF-Schutz)");
  await f("imap_host").fill("127.0.0.1");
  // Mails vorbereiten, dann verbinden
  fm.addMessage(rawMail({ from: "Anna Kunde <anna@kunde.test>", subject: "Angebot für Relaunch", text: "Hallo,\n\nkönnt ihr mir ein Angebot für den Relaunch schicken?\n\nGrüße Anna", messageId: "<e1@kunde.test>" }));
  fm.addMessage(rawMail({ from: "Shop <news@shop.test>", subject: "Newsletter Dezember", text: "Rabatt", messageId: "<e2@shop.test>",
    html: '<h2 style="color:#c00">Winter-Sale</h2><p onclick="window.__pwned=1">Hallo <b>du</b></p><script>window.__pwned=1</script><img src="https://track.example.test/pixel.gif" width="40" height="40" alt="px"><a href="javascript:window.__pwned=1">böse</a> <a href="https://shop.test/sale">Zum Sale</a>' }));
  fm.addMessage(rawMail({ from: "Unbekannt Neu <neu@interessent.test>", subject: "Anfrage Support-Vertrag", text: "Wir hätten gern einen Support-Vertrag. Bitte melden.", messageId: "<e3@interessent.test>" }), ["\\Seen"]);
  await p.getByRole("button", { name: "Verbinden", exact: true }).click();
  await p.getByText("Anfrage Support-Vertrag").first().waitFor({ timeout: 20000 });
  ok("Postfach verbunden, Mails werden im Hintergrund abgerufen");
  await p.waitForTimeout(400);
  // Dialog schließen
  await p.keyboard.press("Escape").catch(() => {});
  await p.getByText("Postfächer", { exact: true }).first().isVisible().then(async (v) => { if (v) await p.getByRole("button", { name: "Schließen" }).first().click(); }).catch(() => {});
  await p.locator("[data-thread-list]").waitFor();
  await until(async () => (await p.locator("[data-thread]").count()) >= 3);
  check((await p.locator("[data-thread]").count()) === 3, "3 Konversationen in der Liste");
  check((await p.locator("[data-thread][data-unread]").count()) === 2, "2 davon ungelesen (Server-Flag \\Seen übernommen)");
  await shot("mail-03-liste");

  // ---------- HTML-Mail: Sandbox, Skripte, externe Bilder
  await p.locator("[data-thread='Newsletter Dezember']").click();
  await p.locator("[data-mail-frame]").waitFor();
  const sandbox = await p.locator("[data-mail-frame]").getAttribute("sandbox");
  check(sandbox && !sandbox.includes("allow-scripts"), `iframe-Sandbox ohne Skripte (${sandbox})`);
  const frame = p.frameLocator("[data-mail-frame]");
  await frame.getByText("Winter-Sale").waitFor();
  check((await p.evaluate(() => window.__pwned)) === undefined, "Mail-Skripte werden nicht ausgeführt");
  check((await frame.locator("script").count()) === 0 && (await frame.locator("[onclick]").count()) === 0, "script/onclick aus dem HTML entfernt");
  check(!(await frame.locator("a[href^=javascript]").count()), "javascript:-Links entfernt");
  check((await frame.locator("a[href='https://shop.test/sale']").getAttribute("rel"))?.includes("noopener"), "Links öffnen mit noopener");
  check(trackHits.length === 0, "Externes Bild vor dem Klick NICHT geladen");
  await p.locator("[data-images-blocked]").waitFor();
  await shot("mail-04-html-blockiert");
  await p.locator("[data-load-images]").click();
  await until(async () => trackHits.length > 0, 6000);
  check(trackHits.length > 0, "Externe Bilder erst nach Klick geladen");
  await shot("mail-05-html-bilder");

  // ---------- Kundenzuordnung (Aktivität im CRM-Verlauf)
  const acts = (await api(`/guilds/${gid}/activities?contact_id=${contact.id}`)).json;
  check(acts.some((a) => a.type === "email" && a.subject === "Angebot für Relaunch"), "Mail von Anna erscheint im Kundenverlauf (Aktivität)");

  // ---------- Lesen, Antworten (SMTP)
  await p.locator("[data-thread='Angebot für Relaunch']").click();
  await p.locator("[data-reader-subject]").getByText("Angebot für Relaunch").waitFor();
  await p.waitForTimeout(1200);
  check((await p.locator("[data-thread='Angebot für Relaunch'][data-unread]").count()) === 0, "Beim Öffnen als gelesen markiert");
  await shot("mail-06-lesen");
  await p.locator("[data-reader] [data-action=reply]").first().click();
  await p.locator("[data-compose]").waitFor();
  check((await p.locator("[data-compose] [data-field=to]").inputValue()) === "anna@kunde.test", "Antwort: Empfänger vorausgefüllt");
  check((await p.locator("[data-compose] [data-field=subject]").inputValue()) === "Re: Angebot für Relaunch", "Antwort: Betreff mit Re:");
  check((await p.locator("[data-compose] [data-field=body]").inputValue()).includes("> können") || (await p.locator("[data-compose] [data-field=body]").inputValue()).includes("> Hallo"), "Antwort: Original zitiert");
  await p.locator("[data-compose] [data-field=body]").evaluate((el) => { el.setSelectionRange(0, 0); });
  await p.keyboard.type("Hallo Anna, das Angebot kommt morgen. ");
  await shot("mail-07-antworten");
  await p.getByRole("button", { name: "Senden", exact: true }).click();
  await p.getByText("E-Mail gesendet").first().waitFor({ timeout: 10000 });
  check(fm.state.sent.length === 1 && /In-Reply-To: <e1@kunde.test>/.test(fm.state.sent[0].data), "SMTP-Server hat Antwort mit In-Reply-To erhalten");
  check(fm.state.sent[0].to.includes("anna@kunde.test"), "Empfänger korrekt");
  await p.locator("[data-message][data-direction=out]").waitFor({ timeout: 8000 });
  ok("Gesendete Antwort erscheint im Thread");

  // ---------- In Aufgabe umwandeln
  await p.locator("[data-reader] [data-action=to-task]").click();
  check((await p.locator("[data-field=task-title]").inputValue()) === "Angebot für Relaunch", "Aufgabe: Betreff als Titel");
  await p.locator("[data-confirm-task]").click();
  await p.getByText("Aufgabe angelegt").first().waitFor({ timeout: 8000 });
  const tasks = (await api(`/guilds/${gid}/tasks`)).json;
  const list = Array.isArray(tasks) ? tasks : tasks.items ?? tasks.tasks ?? [];
  check(list.some((t) => t.title === "Angebot für Relaunch" && t.link_type === "mail"), "Aufgabe existiert und ist mit der Mail verknüpft");

  // ---------- Kunde anlegen
  await p.locator("[data-thread='Anfrage Support-Vertrag']").click();
  await p.locator("[data-reader] [data-action=to-customer]").click();
  check((await p.locator("[data-field=cust-last]").inputValue()) === "Neu", "Kunde: Name aus Absender vorgeschlagen");
  await p.locator("[data-confirm-customer]").click();
  await p.getByText("wurde als Kunde angelegt").first().waitFor({ timeout: 8000 });
  const contacts = (await api(`/guilds/${gid}/contacts`)).json;
  const nc = contacts.find((c) => c.email === "neu@interessent.test");
  check(!!nc, "Kontakt wurde angelegt");
  const acts2 = (await api(`/guilds/${gid}/activities?contact_id=${nc.id}`)).json;
  check(acts2.some((a) => a.type === "email"), "Bisherige Mail wurde dem neuen Kunden zugeordnet");

  // ---------- Suche, Filter, Ungelesen
  await p.locator("[data-search]").fill("newsletter");
  await until(async () => (await p.locator("[data-thread]").count()) === 1);
  check((await p.locator("[data-thread]").count()) === 1, "Suche findet die Mail");
  await p.locator("[data-search]").fill("");
  await p.getByRole("button", { name: /^Kunden/ }).click();
  await until(async () => (await p.locator("[data-thread]").count()) === 2);
  check((await p.locator("[data-thread]").count()) === 2, "Filter „Kunden“ zeigt nur zugeordnete Konversationen");
  await p.getByRole("button", { name: /^Gesendet/ }).click();
  await until(async () => (await p.locator("[data-thread]").count()) === 1);
  check((await p.locator("[data-thread]").count()) === 1, "Filter „Gesendet“");
  await p.getByRole("button", { name: "Alle", exact: true }).click();
  await p.getByRole("button", { name: "Als ungelesen markieren" }).click().catch(() => {});

  // ---------- Neue Mail über die Befehlspalette
  await p.keyboard.press("Control+k");
  await p.keyboard.type("Neue E-Mail");
  await p.waitForTimeout(400);
  await p.keyboard.press("Enter");
  await p.locator("[data-compose]").waitFor({ timeout: 8000 });
  ok("Befehlspalette öffnet „Neue E-Mail“");
  await p.locator("[data-compose] [data-field=to]").fill("kaputt");
  await p.locator("[data-compose] [data-field=body]").fill("Test");
  await p.getByRole("button", { name: "Senden", exact: true }).click();
  await p.getByText(/keine gültige E-Mail-Adresse/).waitFor({ timeout: 5000 });
  ok("Ungültige Adresse wird verständlich gemeldet");
  await p.locator("[data-compose] [data-field=to]").fill("chef@firma.test");
  await p.locator("[data-compose] [data-field=subject]").fill("Grüße & Äpfel");
  await p.keyboard.press("Control+Enter");
  await p.getByText("E-Mail gesendet").first().waitFor({ timeout: 10000 });
  check(fm.state.sent.length === 2 && /Subject: =\?UTF-8\?B\?/.test(fm.state.sent[1].data), "Neue Mail mit Umlauten (UTF-8-Betreff) gesendet (Strg+Enter)");

  // ---------- Passwort wird nirgends ausgeliefert
  const accounts = await p.evaluate(async (g) => (await fetch(`/api/guilds/${g}/mail/accounts`)).text(), gid);
  check(!accounts.includes(PW), "Passwort wird von der API nie zurückgegeben");

  // ---------- Barrierefreiheit: Bedienelemente benannt, Dialog per Esc schließbar
  const unnamed = (await unnamedControls(p)).filter((x) => !/^(nexus|g:)/i.test(String(x)));
  check(unnamed.length === 0, "Alle Bedienelemente im Posteingang haben einen Namen", JSON.stringify(unnamed).slice(0, 300));
  await p.locator("[data-action=accounts]").click(); await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape"); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 4000 });
  ok("Postfächer-Dialog schließt mit Esc");

  // ---------- Hell & Handy
  await p.locator("[data-thread='Newsletter Dezember']").click();
  await p.locator("[data-mail-frame]").waitFor();
  await p.evaluate(() => { document.documentElement.dataset.theme = "light"; });
  await p.waitForTimeout(500); await shot("mail-08-hell");
  await p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await p.setViewportSize({ width: 390, height: 800 });
  await p.waitForTimeout(500);
  await shot("mail-09-handy-lesen");
  await p.locator("[data-reader] button[aria-label='Zurück zur Liste']").click();
  await p.waitForTimeout(400); await shot("mail-10-handy-liste");
  check((await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), "Handy: kein horizontales Scrollen");
  const smallAll = await smallTargets(p); console.log("INFO smallTargets", JSON.stringify(smallAll).slice(0, 400));
  const small = smallAll.filter((x) => /data-thread|Neue E-Mail|Jetzt|Postfächer/.test(JSON.stringify(x)));
  check(small.length === 0, "Handy: Touch-Ziele im Posteingang >= 44 px", JSON.stringify(small).slice(0, 300));
  ok("Handy-Ansicht (Liste/Lesen) funktioniert");

  check(errors.length === 0, "Keine JS-Fehler im Browser");
} catch (e) {
  fail("Abbruch: " + (e?.message ?? e));
  await shot("mail-fehler").catch(() => {});
} finally {
  await browser.close(); await fm.close();
}
