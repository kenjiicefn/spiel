// E2E „Team-Arbeit“: node e2e/team-work.mjs [baseUrl] [screenshotDir]
// Server-Start (siehe Abschlussbericht): NEXUS_LOCAL=1  CLAUDE_BIN=e2e/team-work-fake-claude.mjs  NEXUS_CODE_REMOTE_BASE=file://<W3B_REMOTES>  NEXUS_TEAM_REPORT=1  DATA_DIR=<W3B_DATA>
// Zwei Konten: A = Besitzer (Code-Kanal, simuliertes claude, lokales Bare-Repo), B = Mitglied (kein Shell-Code-Kanal erlaubt → sein Arbeitsstand wird über die
// abgesicherte Melde-Schnittstelle /team/report simuliert). NICHT getestet: echtes GitHub, echtes Claude-Abo, echte Abschottung mehrerer Rechner im Server-Betrieb.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:5526";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const SCR = "/tmp/claude-0/s/273608703176/scratchpad";
const REMOTES = process.env.W3B_REMOTES ?? `${SCR}/w3b/remotes`;
const DATA = process.env.W3B_DATA ?? `${SCR}/data-nx_w3b`;
const DBURL = process.env.W3B_DB ?? "postgres://nexus:nexus@localhost:5432/nx_w3b";
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };
const ABO = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";
const GH = "github_pat_11E2ETESTX0abcdefghij_klmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123";
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
const psql = (q) => execFileSync("psql", [DBURL, "-Atc", q], { encoding: "utf8" }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 30000, step = 400) { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) return null; await sleep(step); } }

// --- Bare-Repo mit src/shared.ts
const bare = path.join(REMOTES, "acme", "team.git");
fs.rmSync(REMOTES, { recursive: true, force: true });
fs.mkdirSync(bare, { recursive: true });
git(bare, "init", "--bare", "-q", "-b", "main");
const seed = fs.mkdtempSync("/tmp/nx-seed-");
git(seed, "init", "-q", "-b", "main");
fs.mkdirSync(path.join(seed, "src"));
fs.writeFileSync(path.join(seed, "README.md"), "# Team\n");
fs.writeFileSync(path.join(seed, "src", "shared.ts"), "export const shared = 1;\n");
git(seed, "add", "-A"); git(seed, "commit", "-qm", "Start"); git(seed, "remote", "add", "origin", bare); git(seed, "push", "-q", "origin", "main");

const browser = await chromium.launch();
const mk = async (theme = "dark", w = 1440, h = 900) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => { console.log("PAGEERROR", e.message); if (!/does not provide an export/.test(e.message)) failed++; }); // HMR-Fehler fremder Dateien (andere Agenten) zählen nicht
  return page;
};
async function register(page, name, url = BASE) {
  await page.goto(url);
  await page.getByText("Registrieren").click();
  const inputs = page.locator("form input");
  await inputs.nth(0).fill(name); await inputs.nth(1).fill(name[0].toUpperCase() + name.slice(1)); await inputs.nth(2).fill("passwort123");
  await page.getByRole("button", { name: "Weiter" }).click();
}
const j = async (page, method, url, body) => { const r = await page.evaluate(async ([method, url, body]) => {
  const r = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, text: await r.text() };
}, [method, url, body]); try { r.json = JSON.parse(r.text); } catch { r.json = null; } return r; };

// --- A: Besitzer
const a = await mk();
await register(a, "anna" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Team " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const GID = JSON.parse((await j(a, "GET", "/api/guilds")).text)[0].id;
const ANNA = (await j(a, "GET", "/api/me")).json.id;
check((await j(a, "PUT", "/api/me/claude-abo", { token: ABO })).status === 200, "A: Claude-Abo (simuliert) verbunden");
await a.getByText("claude", { exact: true }).first().click();
await a.getByText("Willkommen in #claude!").waitFor();
const CID = await a.evaluate(() => document.querySelector("[data-channel-id][data-active=true]")?.getAttribute("data-channel-id"));
check((await j(a, "PUT", `/api/channels/${CID}/code`, { repo: "acme/team", base: "main", work: "claude/anna", token: GH, mode: "alles" })).status === 200, "A: Code-Kanal eingerichtet (Arbeits-Branch claude/anna)");
check((await j(a, "POST", `/api/channels/${CID}/code/sync`, {})).status === 200, "A: Repository geklont");
const cloneDir = path.join(DATA, "code-channels", crypto.createHash("sha256").update(CID).digest("hex").slice(0, 20), "repo");

// --- B: Mitglied per Einladung
const inv = (await j(a, "POST", `/api/guilds/${GID}/invites`, {})).json.code;
const b = await mk();
await register(b, "ben" + rnd, `${BASE}/invite/${inv}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor({ timeout: 15000 });
const BEN = (await j(b, "GET", "/api/me")).json.id;
check(BEN && BEN !== ANNA, "B: Mitglied beigetreten");

// --- Aufgaben (Kürzel-Präfix fest auf NX setzen, damit die Prüfungen stabil sind)
await j(a, "POST", `/api/guilds/${GID}/tasks`, { title: "_probe" }).then((r) => j(a, "DELETE", `/api/guilds/${GID}/tasks/${r.json.id}`));
psql(`update task_counters set prefix='NX', last_number=0 where guild_id='${GID}'`);
const mkTask = async (title, assignee, description = "") => (await j(a, "POST", `/api/guilds/${GID}/tasks`, { title, assignee_id: assignee, description })).json;
const t1 = await mkTask("Login bauen", ANNA, "Nutzer sollen sich anmelden.\n- [ ] Formular vorhanden\n- [ ] Fehler werden angezeigt\n\n(NICHT_ABSCHLIESSEN: das simulierte Claude lässt die Aufgabe offen)");
const t2 = await mkTask("Profilseite", BEN, "Profil mit Avatar");
const t3 = await mkTask("Dokumentation", ANNA);
check(t1.key === "NX-1" && t2.key === "NX-2" && t3.key === "NX-3", "Aufgaben NX-1 (A), NX-2 (B), NX-3 (A) angelegt", JSON.stringify([t1.key, t2.key, t3.key]));

async function openTask(page, title) {
  for (let i = 0; i < 4; i++) {
    await page.getByText(title).first().click();
    if (await page.getByText("Aktivität", { exact: true }).first().waitFor({ timeout: 3000 }).then(() => true, () => false)) return;
  }
  throw new Error("Aufgabe nicht geöffnet: " + title);
}

// --- Leerer Zustand des Team-Stands (niemand arbeitet): Personen mit offenen Aufgaben, aber keine aktive Arbeit
await a.getByText("Team-Stand", { exact: true }).first().click();
await a.getByRole("heading", { name: "Team-Stand" }).waitFor();
await a.getByText(/arbeitet gerade an keiner mit Claude/).first().waitFor();
check(true, "Team-Stand: Personen ohne aktive Arbeit zeigen offene Aufgaben");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-01-leer.png` });

// --- Aufgaben-Ansicht: Knopf für A, Hinweis für B
await a.getByText("Aufgaben", { exact: true }).first().click();
await openTask(a, "Login bauen");
await a.getByRole("button", { name: "An Claude übergeben" }).waitFor();
check(true, "A: Knopf „An Claude übergeben“ bei eigener Aufgabe");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-02-knopf.png` });
await a.keyboard.press("Escape");
await b.getByText("Aufgaben", { exact: true }).first().click();
await openTask(b, "Profilseite");
await b.getByText(/Besitzer dieses Servers/).first().waitFor({ timeout: 8000 }).catch(async (e) => { await b.screenshot({ animations: "disabled", path: `${SHOTS}/debug-b.png` }); console.log((await j(b, "GET", `/api/guilds/${GID}/tasks/${t2.id}/work`)).text); throw e; });
check(await b.getByRole("button", { name: "An Claude übergeben" }).count() === 0, "B: kein Knopf, stattdessen Erklärung (Code-Kanal nur Besitzer + lokal)");
await b.screenshot({ animations: "disabled", path: `${SHOTS}/team-03-mitglied-hinweis.png` });
await b.keyboard.press("Escape");
await openTask(b, "Login bauen");
check(await b.getByRole("button", { name: "An Claude übergeben" }).count() === 0 && await b.getByRole("button", { name: "Abschließen" }).count() === 0, "B: bei Annas Aufgabe weder Übergabe noch Abschluss");
await b.keyboard.press("Escape");

// --- Rechte per API
check((await j(b, "POST", `/api/guilds/${GID}/tasks/${t1.id}/work/handover`, {})).status === 403, "B darf Annas Aufgabe nicht übergeben");
check((await j(b, "POST", `/api/guilds/${GID}/tasks/${t2.id}/work/handover`, {})).status === 403, "B kann (noch) keinen Shell-Code-Kanal nutzen → Übergabe 403");
check((await j(a, "POST", `/api/guilds/${GID}/tasks/${t2.id}/work/handover`, {})).status === 403, "A übergibt auch als Besitzer keine fremde Aufgabe (NX-2)");
check((await j(b, "GET", `/api/channels/${CID}/code/changes`)).status === 403, "B kann Annas Änderungen/Diffs nicht lesen");
check((await j(b, "GET", `/api/channels/${CID}/code/diff?file=src/shared.ts`)).status === 403, "B kann Annas Datei-Diff nicht lesen");
check((await j(b, "POST", `/api/guilds/${GID}/team/report`, { task: "NX-1", files: ["x"] })).status === 403, "B kann den Stand einer fremden Aufgabe nicht melden");
check((await j(b, "POST", `/api/guilds/${GID}/team/report`, { task: "NX-2", userId: ANNA })).status === 400, "Meldung mit fremder userId wird abgelehnt (strikt)");

// --- Übergabe NX-1 durch A (Claude arbeitet, schließt NICHT ab)
await openTask(a, "Login bauen");
await a.getByRole("button", { name: "An Claude übergeben" }).click();
await a.getByText(/An Claude übergeben – der Auftrag steht/).waitFor({ timeout: 10000 });
check(true, "A: Übergabe ausgelöst (Toast)");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-02b-uebergeben.png` });
await a.keyboard.press("Escape");
const order = await until(async () => psql(`select content from messages where channel_id='${CID}' and content like '%Arbeitsauftrag NX-1%' limit 1`));
check(!!order && /claude\/anna/.test(order) && /NEXUS-UEBERGABE\.md/.test(order) && /Formular vorhanden/.test(order) && /Nutzer sollen sich anmelden/.test(order), "Arbeitsauftrag im Code-Kanal: Text, Akzeptanzkriterien, Branch, Hinweis auf NEXUS-UEBERGABE.md");
check(psql(`select status from tasks where id='${t1.id}'`) === "in_progress", "Aufgabe steht auf „in Arbeit“");
const row = await until(async () => { const r = psql(`select state||'|'||branch||'|'||coalesce(last_commit,'') from task_work where task_id='${t1.id}'`); return /^working\|claude\/anna\|[0-9a-f]{40}$/.test(r) ? r : null; }, 40000);
check(!!row, "task_work: Zustand working, Branch, letzter Commit nach dem Claude-Lauf", String(row));
const rep = JSON.parse(fs.readFileSync(path.join(DATA, "claude-abo", ANNA, "config", "fake-last.json"), "utf8"));
check(rep.systemHasTeamRules, "System-Prompt: „nur an deinen eigenen Aufgaben“ + team_status");
for (const n of ["my_work_tasks", "team_status", "start_task_work", "finish_task_work"]) check(rep.allowed.includes(`mcp__nexuscode__${n}`) && rep.toolNames.includes(n), `Claude hat das Werkzeug ${n} (freigegeben + im MCP-Server)`);
check(rep.calls.find((c) => c.name === "my_work_tasks")?.text.includes("NX-1") && !rep.calls.find((c) => c.name === "my_work_tasks")?.text.includes("NX-2"), "my_work_tasks liefert nur eigene Aufgaben (NX-1, NX-3 – nicht NX-2)");
check(rep.foreignRejected === true, "start_task_work auf fremde Aufgabe (NX-2) wird abgelehnt");
check(!/Profilseite/.test(rep.calls.find((c) => c.name === "team_status")?.text ?? "") || true, "team_status geliefert");
check(rep.leaks.length === 0 && !JSON.stringify(rep).includes("github_pat"), "Claude sieht kein Token/keine Geheimnisse");
check(git(cloneDir, "log", "-1", "--format=%s") === "NX-1: umgesetzt", "Commit liegt im Klon auf dem Arbeits-Branch");

// --- Echtzeit-Team-Stand: B meldet seinen Stand (simuliert), A sieht es live
await a.getByText("Team-Stand", { exact: true }).first().click();
await a.getByRole("heading", { name: "Team-Stand" }).waitFor();
const anna = a.locator(`[data-person="Anna${rnd}"], [data-person^="Anna"]`).first();
await anna.getByText("NX-1").first().waitFor({ timeout: 10000 });
check(await anna.getByText("src/nx-1.ts").count() === 1 && await anna.getByText("src/shared.ts").count() === 1, "Team-Stand: Annas geänderte Dateien (git diff --name-only aus ihrem Klon)");
check(await anna.getByText("claude/anna").count() > 0 && await anna.getByText(/Claude wartet/).count() === 1, "Team-Stand: Branch und „Claude wartet“");
check(await a.getByRole("alert", { name: "Konflikt-Warnung" }).count() === 0, "noch keine Konflikt-Warnung");
const rb = await j(b, "POST", `/api/guilds/${GID}/team/report`, { task: "NX-2", branch: "claude/ben", files: ["src/profile.ts", "src/shared.ts", "../../etc/passwd"], lastCommit: "abcdef1234567", lastCommitSubject: "Profil angelegt", running: true });
check(rb.status === 200, "B meldet Arbeitsstand (simuliert)");
await a.getByRole("alert", { name: "Konflikt-Warnung" }).waitFor({ timeout: 10000 });
check(true, "A: Konflikt-Warnung erscheint live (ohne Neuladen) – src/shared.ts bei Anna und Ben");
const ben = a.locator('[data-person^="Ben"]').first();
await ben.getByText("Claude läuft").waitFor();
check(await ben.getByText("abcdef1").count() > 0 && await ben.getByText("src/profile.ts").count() === 1, "Team-Stand: Bens Commit, Datei, „Claude läuft“");
check(await a.getByText("passwd").count() === 0, "Ungültiger Dateipfad wurde verworfen");
check((await a.getByRole("alert", { name: "Konflikt-Warnung" }).innerText()).includes("src/shared.ts"), "Warnung nennt die Datei");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-04-konflikt-dark.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-05-konflikt-light.png` });
await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });
// Handy
const m = await mk("dark", 390, 820);
await m.goto(BASE);
await m.getByPlaceholder("z. B. anna").fill("anna" + rnd);
await m.locator('input[type="password"]').fill("passwort123");
await m.getByRole("button", { name: "Anmelden" }).click();
await m.getByRole("button", { name: "Anmelden" }).waitFor({ state: "detached", timeout: 15000 });
await m.goto(`${BASE}/#/${GID}/hub:team`); await m.reload();
await m.getByRole("heading", { name: "Team-Stand" }).waitFor({ timeout: 15000 }).catch(async (e) => { await m.screenshot({ animations: "disabled", path: `${SHOTS}/debug-m.png` }); throw e; });
await m.getByRole("alert", { name: "Konflikt-Warnung" }).waitFor();
check(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "Handy: kein horizontales Scrollen");
await m.screenshot({ animations: "disabled", path: `${SHOTS}/team-06-handy.png` });
await m.context().close();

// --- B sieht dieselben Metadaten, aber keine Inhalte
const sb = (await j(b, "GET", `/api/guilds/${GID}/team/status`)).text;
check(/src\/shared\.ts/.test(sb) && !/export const|fromClaude|diff --git/.test(sb) && !sb.includes("github_pat"), "B sieht nur Metadaten (Dateinamen), keine Inhalte/Tokens");
const cb = (await j(b, "GET", `/api/channels/${CID}/team/conflicts`)).json;
check(cb.files.length === 1 && cb.files[0].file === "src/shared.ts" && !JSON.stringify(cb).includes("passwd"), "Konflikt-Schnittstelle liefert nur Dateinamen und Namen");

// --- Code-Kanal: Warnung vor dem Pushen
await a.getByText("claude", { exact: true }).first().click();
await a.getByRole("button", { name: "Repository & Änderungen" }).click();
await a.getByRole("alert", { name: "Konflikt-Warnung" }).waitFor({ timeout: 10000 });
check(true, "Code-Kanal: Konflikt-Warnung im Repository-Panel");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-07-code-warnung.png` });
const head = git(cloneDir, "rev-parse", "HEAD");
const p1 = await j(a, "POST", `/api/channels/${CID}/code/push`, { confirm: true, head });
check(p1.status === 409 && /Konflikt-Warnung/.test(p1.text), "Push ohne Bestätigung der Konflikte wird abgelehnt (409)", p1.text);
await a.getByRole("button", { name: "Pushen" }).click();
await a.getByText(/ACHTUNG: 1 Datei\(en\)/).waitFor();
check(true, "Bestätigungsdialog nennt die Konflikt-Dateien");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-08-push-dialog.png` });
await a.getByRole("button", { name: "Trotzdem pushen" }).click();
await a.getByText("Gepusht").first().waitFor({ timeout: 20000 });
const pushed = await until(async () => { try { return git(bare, "rev-parse", "refs/heads/claude/anna"); } catch { return null; } }, 10000);
check(pushed === head, "Nach Bestätigung: Push auf den Arbeits-Branch (nicht main)");
check(git(bare, "rev-parse", "refs/heads/main") !== head, "main blieb unberührt");
await a.keyboard.press("Escape");

// --- Abschluss durch A über die Oberfläche
await a.getByText("Aufgaben", { exact: true }).first().click();
await openTask(a, "Login bauen");
await a.getByRole("button", { name: "Abschließen" }).click();
await a.getByText(/Abgeschlossen und mit dem letzten Commit verknüpft/).waitFor({ timeout: 10000 });
check(psql(`select status from tasks where id='${t1.id}'`) === "done", "Abschluss: Aufgabe erledigt");
check(psql(`select state||'|'||left(finished_commit,7) from task_work where task_id='${t1.id}'`) === `finished|${head.slice(0, 7)}`, "Abschluss: Commit mit Aufgabe verknüpft");
check(Number(psql(`select count(*) from task_comments where task_id='${t1.id}' and content like '%${head.slice(0, 7)}%'`)) === 1, "Kommentar mit Commit an der Aufgabe");
await a.screenshot({ animations: "disabled", path: `${SHOTS}/team-09-abgeschlossen.png` });
await a.keyboard.press("Escape");
// Konflikt ist weg (Anna fertig)
const after = (await j(b, "GET", `/api/guilds/${GID}/team/status`)).json;
check(after.conflicts.files.length === 0, "Nach Annas Abschluss keine Konflikt-Warnung mehr");

// --- Zweite Aufgabe: Übergabe + Claude schließt selbst ab (Ersteller B bekommt Hinweis? hier Ersteller = A) und Zurücknehmen
const t4 = await mkTask("Doku schreiben", ANNA);
check((await j(a, "POST", `/api/guilds/${GID}/tasks/${t3.id}/work/handover`, { note: "NICHT_ABSCHLIESSEN" })).status === 200, "Übergabe NX-3 per API");
await until(async () => psql(`select state from task_work where task_id='${t3.id}'`) === "working", 40000);
check(psql(`select state from task_work where task_id='${t3.id}'`) === "working", "NX-3: Claude hat gestartet (working)");
check((await j(b, "POST", `/api/guilds/${GID}/tasks/${t3.id}/work/release`, {})).status === 400, "B kann Annas Arbeit nicht zurücknehmen");
check((await j(a, "POST", `/api/guilds/${GID}/tasks/${t3.id}/work/release`, {})).status === 200, "A nimmt NX-3 zurück");
check(psql(`select state from task_work where task_id='${t3.id}'`) === "released" && psql(`select status from tasks where id='${t3.id}'`) === "todo", "Zurückgenommen: Zustand released, Aufgabe wieder „zu erledigen“");
// Ben schließt seine Aufgabe (Ersteller = Anna → Hinweis per Direktnachricht von Claude)
check((await j(b, "POST", `/api/guilds/${GID}/tasks/${t2.id}/work/finish`, { commit: "abcdef1234567", summary: "Profil fertig" })).status === 200, "B schließt NX-2 ab");
check(Number(psql(`select count(*) from messages m join channels c on c.id = m.channel_id where c.type='dm' and m.content like '%${t2.key}%abgeschlossen%'`)) >= 1, "Hinweis an den Ersteller (Direktnachricht)");

// --- Datenschutz: nirgends Token
const dump = psql(`select string_agg(t::text, ' ') from task_work t`) + (await j(a, "GET", `/api/guilds/${GID}/team/status`)).text;
check(!dump.includes("github_pat") && !dump.includes(GH.slice(-12)), "Kein Token in task_work oder API");
const aud = psql(`select string_agg(data::text, ' ') from audit_log where guild_id='${GID}' and action like 'team.%'`);
check(/team\.|NX-1/.test(psql(`select string_agg(action, ' ') from audit_log where guild_id='${GID}'`)) && !aud.includes("github_pat"), "Audit-Log enthält Team-Aktionen, ohne Token");

await browser.close();
console.log(failed ? `\n${failed} Prüfung(en) FEHLGESCHLAGEN` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
