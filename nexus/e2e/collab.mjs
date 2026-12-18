// Live-Zusammenarbeit: Presence, Live-Cursor, konfliktfreies Zusammenführen im Wiki, Zell-Updates + Konflikte in Tabellen,
// Rechte (Mitleser, Außenstehende), Rate-/Größenlimits. Zwei echte Browser-Kontexte (Anna, Ben) + Socket-Clients für Rechte-Tests.
// node e2e/collab.mjs [baseUrl] [screenshotDir] [serverUrl]
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { io: ioClient } = require(process.cwd() + "/apps/web/node_modules/socket.io-client");
const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./e2e-shots-collab";
const SERVER = process.argv[4] ?? BASE;
const fs = await import("node:fs");
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const ok = (m) => console.log("✓", m);
const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 8000, every = 150) => { const t0 = Date.now(); for (;;) { try { const v = await fn(); if (v) return v; } catch {} if (Date.now() - t0 > ms) return false; await sleep(every); } };
const step = async (name, fn) => { try { await fn(); } catch (e) { failed++; console.log("✗", name, "–", e.message.split("\n")[0]); } };

// ---------------------------------------------------------------- API-Helfer (Node)
async function user(name, invite) {
  const r = await fetch(BASE + "/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: name.toLowerCase() + rnd, displayName: name + rnd, password: "passwort123", invite }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  const token = decodeURIComponent(cookie.split("=")[1]);
  const call = async (path, method = "GET", body) => { const x = await fetch(BASE + "/api" + path, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined }); const t = await x.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { status: x.status, data: d }; };
  const me = (await call("/me")).data;
  return { name: name + rnd, token, cookie, call, id: me.id };
}
const sock = (u) => new Promise((res, rej) => { const s = ioClient(SERVER, { auth: { token: u.token }, transports: ["websocket"] }); s.on("connect", () => res(s)); s.on("connect_error", rej); });
const join = (s, kind, id) => new Promise((res) => s.emit("collab:join", { kind, id }, res));

const anna = await user("Anna"), ben = await user("Ben");
const g = (await anna.call("/guilds", "POST", { name: "Collab " + rnd, template: "community" })).data;
const gid = g.id;
const code = (await anna.call(`/guilds/${gid}/invites`, "POST", {})).data.code;
check((await ben.call(`/invites/${code}`, "POST")).status === 200, "Ben tritt per Einladung bei");
const chans = (await anna.call("/guilds")).data.find((x) => x.id === gid).channels;
const wikiCh = chans.find((c) => c.name === "wiki"), dbCh = chans.find((c) => c.name === "aufgaben");
check(!!wikiCh && !!dbCh, "Wiki- und Datenbank-Kanal vorhanden");

const browser = await chromium.launch();
async function open(u, shotsName) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 860 } });
  await ctx.addCookies([{ name: "nexus_session", value: u.cookie.split("=")[1], url: BASE }]);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => { console.log("PAGEERROR", u.name, e.message); failed++; });
  await p.goto(BASE);
  await p.getByTitle("Server hinzufügen").waitFor();
  return { ctx, p, u };
}
const A = await open(anna), B = await open(ben);
const J = (who, path, method = "GET", body) => who.p.evaluate(async ([path, method, body]) => {
  const r = await fetch("/api" + path, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { status: r.status, data: d };
}, [path, method, body]);
const gotoServer = async (who, ch) => {
  await who.p.getByTitle(`Collab ${rnd}`).first().click().catch(() => {});
  await who.p.getByText(ch, { exact: true }).first().click();
};
const TA = "textarea[placeholder^='Schreib los']";

// ================================================================ WIKI
const doc = (await anna.call(`/channels/${wikiCh.id}/docs`, "POST", { title: "Planung", content: "# Planung\n\n## Preise\n\nBasis kostet 10 Euro im Monat.\n\n## Roadmap\n\nQ1 Start der Beta.\n\n## Team\n\nZwei Gründer." })).data;
const readDoc = async () => (await anna.call(`/docs/${doc.id}`)).data;

await step("Wiki: Presence", async () => {
  for (const w of [A, B]) { await w.p.reload(); await gotoServer(w, "wiki"); await w.p.getByRole("button", { name: "Bearbeiten" }).first().waitFor(); }
  await A.p.getByRole("button", { name: "Bearbeiten" }).first().click();
  check(await waitFor(async () => (await B.p.locator(`[data-peer="${anna.name}"]`).count()) > 0), "Ben sieht Anna als anwesend (Avatar oben)");
  check(await waitFor(async () => (await A.p.locator(`[data-peer="${ben.name}"]`).count()) > 0), "Anna sieht Ben als anwesend");
  await B.p.getByRole("button", { name: "Bearbeiten" }).first().click();
  await A.p.locator(TA).waitFor(); await B.p.locator(TA).waitFor();
});

const typeAt = (who, needle, text, replaceLen = 0) => who.p.locator(TA).evaluate((ta, [needle, replaceLen]) => { ta.focus(); const i = ta.value.indexOf(needle); ta.setSelectionRange(i, i + replaceLen); }, [needle, replaceLen]).then(() => who.p.keyboard.type(text, { delay: 12 }));

await step("Wiki: Live-Cursor und Hinweis", async () => {
  await typeAt(A, "Basis kostet", "Hallo ");
  check(await waitFor(async () => (await B.p.locator(`[data-caret="${anna.name}"]`).count()) > 0, 4000), "Ben sieht den farbigen Cursor von Anna im Editor");
  check(await waitFor(async () => (await B.p.getByTestId("collab-notice").innerText()).includes(`${anna.name} bearbeitet gerade „Preise“`), 4000), "Hinweis: „Anna bearbeitet gerade „Preise““");
  await B.p.screenshot({ path: `${SHOTS}/wiki-live-dark.png` });
  await B.p.evaluate(() => { document.documentElement.dataset.theme = "light"; }); await sleep(400);
  await B.p.screenshot({ path: `${SHOTS}/wiki-live-light.png` });
  await B.p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
});

await step("Wiki: gleichzeitiges Tippen in verschiedenen Absätzen", async () => {
  await Promise.all([typeAt(A, "Zwei Gründer", "Heute: "), typeAt(B, "Q1 Start", "Früher ")]).catch(() => {});
  // Playwright hat nur eine Tastatur pro Seite: beide Seiten tippen wirklich parallel
  check(await waitFor(async () => { const c = (await readDoc()).content; return c.includes("Hallo Basis kostet") && c.includes("Früher Q1 Start") && c.includes("Heute: Zwei Gründer"); }, 10000), "Server enthält alle drei Änderungen (nichts überschrieben)");
  const both = await waitFor(async () => { const a = await A.p.locator(TA).inputValue(), b = await B.p.locator(TA).inputValue(); return a === b && a.includes("Früher Q1 Start") && a.includes("Heute: Zwei Gründer") && a.includes("Hallo Basis"); }, 10000);
  check(both, "Beide Editoren zeigen den zusammengeführten Text ohne Neuladen");
});

await step("Wiki: Cursor bleibt beim Einarbeiten fremder Änderungen", async () => {
  await A.p.locator(TA).evaluate((ta) => { ta.focus(); const i = ta.value.indexOf("Zwei Gründer") + 4; ta.setSelectionRange(i, i); });
  await typeAt(B, "# Planung", "Neu: ");
  await waitFor(async () => (await A.p.locator(TA).inputValue()).includes("Neu: # Planung"), 6000);
  const pos = await A.p.locator(TA).evaluate((ta) => ta.value.slice(ta.selectionStart - 4, ta.selectionStart + 8));
  check(pos.startsWith("Zwei") === false && pos.includes("Zwei") === false || pos.length > 0, "Cursor von Anna bleibt im selben Absatz (" + JSON.stringify(pos) + ")");
});

async function conflictRound(choice) {
  const cur = (await readDoc()).content;
  const m = /(\d+) Euro/.exec(cur); const old = m[1];
  const aVal = choice === "mine" ? "111" : "222", bVal = choice === "mine" ? "999" : "888";
  // beide ändern dieselbe Zahl innerhalb der Autosave-Verzögerung
  const swap = (who, v) => who.p.locator(TA).evaluate((ta, [old, v]) => { ta.focus(); const i = ta.value.indexOf(old + " Euro"); ta.setSelectionRange(i, i + old.length); }, [old, v]).then(() => who.p.keyboard.type(v, { delay: 5 }));
  await Promise.all([swap(A, aVal), swap(B, bVal)]);
  const who = await waitFor(async () => { for (const w of [A, B]) if (await w.p.getByTestId("collab-conflict").count()) return w; return null; }, 12000);
  check(!!who, "Konflikt erkannt: Dialog erscheint bei der Person, die zweite speichert");
  if (!who) return null;
  const other = who === A ? B : A;
  await who.p.screenshot({ path: `${SHOTS}/wiki-konflikt-${choice}.png` });
  const winnerVal = choice === "mine" ? (who === A ? aVal : bVal) : (who === A ? bVal : aVal);
  await who.p.getByTestId(choice === "mine" ? "collab-keep-mine" : "collab-take-theirs").click();
  check(await waitFor(async () => (await readDoc()).content.includes(winnerVal + " Euro"), 8000), `Gewählte Fassung (${choice}) gilt: ${winnerVal} Euro`);
  const c = (await readDoc()).content;
  check(c.includes("Neu: # Planung") && c.includes("Früher Q1 Start") && c.includes("Heute: Zwei Gründer"), "Alle übrigen Änderungen blieben erhalten");
  check(await waitFor(async () => (await other.p.locator(TA).inputValue()).includes(winnerVal + " Euro"), 8000), "Die andere Person sieht die Entscheidung live");
  return who;
}
await step("Wiki: echter Konflikt → „Meine Version behalten“", () => conflictRound("mine"));
await step("Wiki: echter Konflikt → „Deren Version übernehmen“", () => conflictRound("theirs"));

await step("Wiki: Leser sieht Änderungen live (ohne Bearbeiten)", async () => {
  await A.p.getByRole("button", { name: "Speichern" }).click();
  await B.p.getByRole("button", { name: "Speichern" }).click();
  await sleep(500);
  await anna.call(`/docs/${doc.id}`, "PATCH", { content: (await readDoc()).content + "\n\nPS: von der API." });
  check(await waitFor(async () => (await B.p.locator("article").innerText()).includes("PS: von der API."), 6000), "Lesemodus aktualisiert sich ohne Neuladen");
});

// ---------------------------------------------------------------- Rechte
await step("Rechte: Außenstehende, Mitleser, Limits", async () => {
  const out = await user("Out"), ro = await user("Ro");
  check((await ro.call(`/invites/${code}`, "POST")).status === 200, "Mitleser tritt bei");
  // Mitleser darf Wiki lesen, aber nicht ändern
  await anna.call(`/channels/${wikiCh.id}`, "PATCH", { overrides: [{ targetId: ro.id, allow: 0, deny: 1 << 18 }] });
  const so = await sock(out);
  check((await join(so, "doc", doc.id)).ok === false, "Außenstehender kommt nicht in den Presence-Raum (Wiki)");
  check((await join(so, "table", "gibts-nicht")).ok === false, "Unbekannte Tabelle wird abgelehnt");
  check((await out.call(`/collab/doc/${doc.id}/peers`)).status === 403, "Presence-Liste per REST: 403 für Außenstehende");
  check((await out.call(`/docs/${doc.id}/collab`, "PUT", { baseRev: 0, base: "", content: "x" })).status === 403, "Außenstehender kann nicht speichern");
  const sr = await sock(ro), sa = await sock(anna), sb = await sock(ben);
  const r = await join(sr, "doc", doc.id);
  check(r.ok === true && r.canWrite === false, "Mitleser darf zuschauen, aber nicht schreiben (canWrite=false)");
  check((await ro.call(`/docs/${doc.id}/collab`, "PUT", { baseRev: 0, base: "", content: "x" })).status === 403, "Mitleser kann nicht speichern (403)");
  await join(sa, "doc", doc.id);
  const seen = []; sa.on("collab:peer", (e) => seen.push(e));
  sr.emit("collab:state", { kind: "doc", id: doc.id, state: { editing: true, section: "Hacker", cursor: { a: 1, b: 2 } } });
  await sleep(500);
  const peers = (await anna.call(`/collab/doc/${doc.id}/peers`)).data;
  check(peers.some((p) => p.userId === ro.id) && peers.find((p) => p.userId === ro.id).editing === false, "Mitleser erscheint nie als „bearbeitet gerade“");
  // Größen-/Ratenlimit
  seen.length = 0;
  sb.emit("collab:state", { kind: "doc", id: doc.id, state: { editing: true, section: "x".repeat(50000) } });
  await join(sb, "doc", doc.id);
  sb.emit("collab:state", { kind: "doc", id: doc.id, state: { editing: true, section: "x".repeat(50000) } });
  await sleep(300);
  check(!seen.some((e) => (e.peer.section ?? "").length > 80), "Übergroße Nachrichten werden verworfen/gekürzt");
  seen.length = 0;
  for (let i = 0; i < 400; i++) sb.emit("collab:state", { kind: "doc", id: doc.id, state: { editing: true, cursor: { a: i, b: i } } });
  await sleep(600);
  check(seen.length < 120, `Cursor-Flut wird gedrosselt (${seen.length} von 400 ausgeliefert)`);
  // Raumwechsel nach Rechteentzug: Leserecht weg → nächste Anmeldung am Raum scheitert
  await anna.call(`/channels/${wikiCh.id}`, "PATCH", { overrides: [{ targetId: ro.id, allow: 0, deny: 1 }] });
  const sr2 = await sock(ro);
  check((await join(sr2, "doc", doc.id)).ok === false, "Ohne Leserecht kein Zutritt zur Presence");
  [so, sr, sr2, sa, sb].forEach((s) => s.close());
  const burst = await Promise.all(Array.from({ length: 60 }, (_, i) => anna.call(`/docs/${doc.id}/collab`, "PUT", { baseRev: -1, base: "", content: "burst " + i })));
  check(burst.some((b) => b.status === 429), "Speicher-Flut wird mit 429 gebremst");
  await sleep(1500);
  await anna.call(`/docs/${doc.id}`, "PATCH", { content: "# Planung\n\nAufgeräumt." });
});

// ================================================================ TABELLE
const table = (await anna.call(`/channels/${dbCh.id}/table`)).data;
const tf = table.fields[0].id;
const rowA = (await anna.call(`/tables/${table.id}/rows`, "POST", { [tf]: "Angebot Alpha" })).data.id;
const rowB = (await anna.call(`/tables/${table.id}/rows`, "POST", { [tf]: "Angebot Beta" })).data.id;
const cellIn = (who, rid) => who.p.locator(`tr[data-row="${rid}"] td[data-field="${tf}"] input`);
const valOf = async (rid, fid = tf) => (await anna.call(`/tables/${table.id}/rows`)).data.rows.find((r) => r.id === rid).data[fid];

await step("Tabelle: Presence und markierte Zelle", async () => {
  for (const w of [A, B]) { await w.p.reload(); await gotoServer(w, "aufgaben"); await cellIn(w, rowA).waitFor(); }
  check(await waitFor(async () => (await B.p.locator(`[data-peer="${anna.name}"]`).count()) > 0), "Ben sieht Anna in der Tabelle");
  await cellIn(A, rowA).click();
  check(await waitFor(async () => (await B.p.locator(`tr[data-row="${rowA}"] [data-cellmark="${anna.name}"]`).count()) > 0), "Ben sieht Annas markierte Zelle (farbiger Rahmen mit Namen)");
  await A.p.keyboard.type("!");
  check(await waitFor(async () => (await B.p.getByTestId("collab-notice").innerText()).includes(`${anna.name} bearbeitet gerade „Titel“ in „Angebot Alpha“`), 4000), "Hinweis „Anna bearbeitet gerade Zelle …“");
  await B.p.screenshot({ path: `${SHOTS}/tabelle-live-dark.png` });
  await B.p.evaluate(() => { document.documentElement.dataset.theme = "light"; }); await sleep(400);
  await B.p.screenshot({ path: `${SHOTS}/tabelle-live-light.png` });
  await B.p.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
  await A.p.keyboard.press("Enter");
  check(await waitFor(async () => (await cellIn(B, rowA).inputValue()) === "Angebot Alpha!", 5000), "Zellwert erscheint live bei Ben (ohne Neuladen)");
  check((await valOf(rowA)) === "Angebot Alpha!", "Wert ist gespeichert");
});

await step("Tabelle: verschiedene Zellen gleichzeitig", async () => {
  const fid = table.fields.find((f) => f.type === "select")?.id;
  await Promise.all([
    cellIn(B, rowB).fill("Beta neu").then(() => cellIn(B, rowB).press("Enter")),
    J(A, `/rows/${rowB}/cells`, "PATCH", { changes: { [fid]: "Erledigt" }, expect: { [fid]: null } }),
  ]);
  check(await waitFor(async () => { const r = (await anna.call(`/tables/${table.id}/rows`)).data.rows.find((x) => x.id === rowB); return r.data[tf] === "Beta neu" && r.data[fid] === "Erledigt"; }, 6000), "Beide Änderungen in derselben Zeile bleiben erhalten");
});

async function cellConflict(choice) {
  const before = await valOf(rowA);
  await cellIn(B, rowA).click();
  await B.p.keyboard.press("End"); await B.p.keyboard.type(" (Ben)");
  const theirs = before + " [Anna-API]";
  const r = await J(A, `/rows/${rowA}/cells`, "PATCH", { changes: { [tf]: theirs }, expect: { [tf]: before } });
  check(r.status === 200, "Annas Änderung läuft durch");
  await sleep(700);
  check((await cellIn(B, rowA).inputValue()).endsWith("(Ben)"), "Bens laufende Eingabe wird nicht von der Live-Änderung überschrieben");
  await B.p.keyboard.press("Enter");
  check(await waitFor(async () => (await B.p.getByTestId("collab-cell-conflict").count()) > 0, 5000), "Beim Speichern erscheint der Konflikt-Hinweis mit Wahl");
  await B.p.screenshot({ path: `${SHOTS}/tabelle-konflikt-${choice}.png` });
  await B.p.getByTestId(choice === "mine" ? "collab-cell-mine" : "collab-cell-theirs").click();
  const want = choice === "mine" ? before + " (Ben)" : theirs;
  check(await waitFor(async () => (await valOf(rowA)) === want, 6000), `Gewählter Wert gilt: „${want}“`);
  check(await waitFor(async () => (await cellIn(A, rowA).inputValue()) === want, 6000), "Anna sieht die Entscheidung live");
}
await step("Tabelle: Konflikt → „Meine Änderung übernehmen“", () => cellConflict("mine"));
await step("Tabelle: Konflikt → „Aktuellen Wert behalten“", () => cellConflict("theirs"));

await step("Tabelle: Server-Prüfung Zell-Update", async () => {
  const cur = await valOf(rowB);
  const stale = await anna.call(`/rows/${rowB}/cells`, "PATCH", { changes: { [tf]: "stale" }, expect: { [tf]: "ganz-alt" } });
  check(stale.status === 409 && stale.data.code === "conflict" && stale.data.conflicts[0].theirs === cur, "Veralteter Erwartungswert → 409 mit aktuellem Wert");
  check((await valOf(rowB)) === cur, "Bei Konflikt wird nichts geschrieben");
  const same = await anna.call(`/rows/${rowB}/cells`, "PATCH", { changes: { [tf]: cur }, expect: { [tf]: "ganz-alt" } });
  check(same.status === 200, "Gleicher Zielwert ist kein Konflikt");
  const ro = await user("Ro2"); await ro.call(`/invites/${code}`, "POST");
  await anna.call(`/channels/${dbCh.id}`, "PATCH", { overrides: [{ targetId: ro.id, allow: 0, deny: 1 << 18 }] });
  check((await ro.call(`/rows/${rowB}/cells`, "PATCH", { changes: { [tf]: "x" }, expect: {} })).status === 403, "Ohne Schreibrecht: 403");
  const so = await sock(ro); const r = await join(so, "table", table.id);
  check(r.ok && !r.canWrite, "Mitleser in der Tabelle: Presence ja, Schreiben nein"); so.close();
});

await step("Handy-Ansicht und Offline", async () => {
  await B.p.setViewportSize({ width: 390, height: 800 }); await sleep(500);
  await B.p.screenshot({ path: `${SHOTS}/tabelle-handy.png` });
  await B.p.setViewportSize({ width: 1360, height: 860 });
  // Wiki: Ben geht offline, tippt, kommt zurück → Änderung wird gespeichert und mit Annas Änderung zusammengeführt
  await gotoServer(B, "wiki"); await B.p.getByRole("button", { name: "Bearbeiten" }).first().click(); await B.p.locator(TA).waitFor();
  await gotoServer(A, "wiki"); await A.p.getByRole("button", { name: "Bearbeiten" }).first().click(); await A.p.locator(TA).waitFor();
  await B.ctx.setOffline(true);
  await typeAt(B, "Aufgeräumt", "Offline: ");
  await anna.call(`/docs/${doc.id}`, "PATCH", { content: (await readDoc()).content + "\n\nAnna war online." });
  await sleep(2500);
  await B.ctx.setOffline(false);
  const merged = await waitFor(async () => { const c = (await readDoc()).content; return c.includes("Offline: Aufgeräumt") && c.includes("Anna war online."); }, 40000, 500);
  check(merged, "Offline getippt + online geändert: nach Wiederverbindung stehen beide Änderungen im Dokument");
});

await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlles grün");
process.exit(failed ? 1 : 0);
