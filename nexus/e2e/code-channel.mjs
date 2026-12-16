// E2E „Code-Kanal“: node e2e/code-channel.mjs [baseUrl] [screenshotDir]
// Voraussetzungen (Server-Start):
//   NEXUS_LOCAL=1  CLAUDE_BIN=<e2e/code-channel-fake-claude.mjs>  NEXUS_CODE_REMOTE_BASE=file://<REMOTES>  (REMOTES = Env W3A_REMOTES)
//   DATA_DIR = Env W3A_DATA (für den Bericht des simulierten claude)
// Prüft gegen ein lokales Bare-Repo (git init --bare, kein GitHub): Einrichtung (Validierung, Token nie im Klartext), Klonen, Übergabe-Datei,
// Freigabe-Karten (Erlauben/Ablehnen/Abbrechen), Modi fragen/aenderungen/alles, Push-Sperre (main/master, Force), Diff-/Commit-Ansicht,
// Pushen mit Bestätigung, Nicht-Besitzer (403), Audit-Log ohne Token. Echtes GitHub/echtes Claude-Abo sind NICHT getestet.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:4425";
const SHOTS = process.argv[3] ?? "./e2e-shots";
const SCR = "/tmp/claude-0/s/273608703176/scratchpad";
const REMOTES = process.env.W3A_REMOTES ?? `${SCR}/w3a/remotes`;
const DATA = process.env.W3A_DATA ?? `${SCR}/data-nx_w3a`;
const DBURL = process.env.W3A_DB ?? "postgres://nexus:nexus@localhost:5432/nx_w3a"; // Datenbank des Test-Servers
const SRVLOG = process.env.W3A_LOG ?? `${SCR}/server-nx_w3a.log`; // Server-Protokoll (Token darf nie darin stehen)
fs.mkdirSync(SHOTS, { recursive: true });
const rnd = Math.random().toString(36).slice(2, 7);
let failed = 0;
const check = (cond, msg, extra = "") => { console.log(cond ? "✓" : "✗", msg, cond ? "" : extra); if (!cond) failed++; };
const ABO = "sk-ant-oat01-test-" + "x".repeat(60) + "Ab12";
const GH = "github_pat_11E2ETESTX0abcdefghij_klmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123";
const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();

// --- lokales Bare-Test-Repo anlegen
const bare = path.join(REMOTES, "acme", "demo.git");
fs.rmSync(REMOTES, { recursive: true, force: true });
fs.mkdirSync(bare, { recursive: true });
git(bare, "init", "--bare", "-q", "-b", "main");
const seed = fs.mkdtempSync("/tmp/nx-seed-");
git(seed, "init", "-q", "-b", "main");
fs.writeFileSync(path.join(seed, "README.md"), "# Demo\n");
git(seed, "add", "-A"); git(seed, "commit", "-qm", "Start"); git(seed, "remote", "add", "origin", bare); git(seed, "push", "-q", "origin", "main");
const mainSha = git(bare, "rev-parse", "main");

const browser = await chromium.launch();
const mk = async (theme = "dark", w = 1440, h = 900) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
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
const j = (page, method, url, body) => page.evaluate(async ([method, url, body]) => {
  const r = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, text: await r.text() };
}, [method, url, body]);

// --- Besitzer A: Server, Abo, Claude-Kanal
const a = await mk();
await register(a, "code" + rnd);
await a.getByTitle("Server hinzufügen").click();
await a.locator("input").last().fill("Code " + rnd);
await a.getByRole("button", { name: "Erstellen" }).click();
await a.getByText("Willkommen in #allgemein!").waitFor();
const me = JSON.parse((await j(a, "GET", "/api/me")).text);
const UID = me.id;
const rp = () => JSON.parse(fs.readFileSync(path.join(DATA, "claude-abo", UID, "config", "fake-last.json"), "utf8"));
check((await j(a, "PUT", "/api/me/claude-abo", { token: ABO })).status === 200, "Claude-Abo (simuliert) verbunden");
const gs = JSON.parse((await j(a, "GET", "/api/guilds")).text); const GID = gs[0].id;
await a.getByText("claude", { exact: true }).first().click();
await a.getByText("Willkommen in #claude!").waitFor();
const CID = await a.evaluate(() => document.querySelector("[data-channel-id][data-active=true]")?.getAttribute("data-channel-id"));
check(!!CID, "Claude-Kanal gefunden");
check(await a.getByRole("button", { name: "Repository & Änderungen" }).count() === 0, "Ohne Repository kein Repository-Knopf in der Kopfzeile");

// --- Einstellungen → Repository
const openRepoTab = async (page = a) => {
  await page.locator(`[data-channel-id="${CID}"]`).hover();
  await page.locator(`[data-channel-id="${CID}"]`).getByRole("button", { name: "Kanal bearbeiten" }).click({ force: true });
  await page.getByRole("tab", { name: "Repository" }).click();
};
await openRepoTab();
await a.getByLabel("Repository", { exact: false }).first().waitFor();
await a.screenshot({ path: `${SHOTS}/code-01-leer.png` });
check(await a.getByLabel("GitHub-Token", { exact: false }).first().getAttribute("type") === "password", "Token-Feld ist ein Passwortfeld");
const repoF = a.getByPlaceholder("acme/webshop"), baseF = a.getByPlaceholder("main", { exact: true }), tokF = a.getByPlaceholder("github_pat_…");
// Validierung
await repoF.fill("https://evil.example/acme/demo");
await a.getByRole("button", { name: "Repository speichern" }).click();
await a.getByText(/besitzer\/name/).first().waitFor({ timeout: 8000 });
check(true, "Ungültiges Repository (fremder Host) wird abgelehnt");
await repoF.fill("acme/demo");
await a.getByPlaceholder("claude/claude").fill("main");
await a.getByRole("button", { name: "Repository speichern" }).click();
await a.getByText(/nie gepusht/).first().waitFor({ timeout: 8000 });
check(true, "Arbeits-Branch „main“ wird abgelehnt");
await a.getByPlaceholder("claude/claude").fill("claude/e2e");
await tokF.fill("hallo");
await a.getByRole("button", { name: "Repository speichern" }).click();
await a.getByText(/nicht wie ein GitHub-Token/).first().waitFor({ timeout: 8000 });
check(true, "Ungültiges Token wird abgelehnt (ohne den Wert zu nennen)");
await tokF.fill(GH);
await a.getByRole("button", { name: "Repository speichern" }).click();
await a.getByText(/Gespeichert\. Klicke/).first().waitFor({ timeout: 8000 });
check(true, "Repository gespeichert");
const st1 = (await j(a, "GET", `/api/channels/${CID}/code`)).text;
check(!st1.includes(GH) && !st1.includes("github_pat") && /"hasToken":true/.test(st1), "Status liefert das Token nie im Klartext");
check(!st1.includes("github_pat_11E2E"), "Status enthält keinen Token-Teil");
const dbTok = execFileSync("psql", [DBURL, "-Atc", `select token_enc from code_channels where channel_id='${CID}'`], { encoding: "utf8" }).trim();
check(dbTok.length > 20 && !dbTok.includes("github_pat"), "Token liegt verschlüsselt in der Datenbank");
await a.getByRole("button", { name: "Verbindung testen" }).click();
await a.getByText(/Verbindung steht/).waitFor({ timeout: 15000 });
check(true, "Verbindung testen (ls-remote gegen das Bare-Repo)");
await a.getByRole("button", { name: "Repo aktualisieren" }).click();
await a.getByText(/Repository geklont/).waitFor({ timeout: 30000 });
check(true, "Repo aktualisieren: geklont, Arbeits-Branch angelegt");
const cloneDir = path.join(DATA, "code-channels", (await import("node:crypto")).createHash("sha256").update(CID).digest("hex").slice(0, 20), "repo");
check(git(cloneDir, "rev-parse", "--abbrev-ref", "HEAD") === "claude/e2e", "Klon steht auf dem Arbeits-Branch");
check(!fs.readFileSync(path.join(cloneDir, ".git", "config"), "utf8").includes("github_pat"), "Kein Token in der Git-Konfiguration des Klons");
await a.getByRole("button", { name: "Vorlage anlegen" }).click();
await a.getByText(/NEXUS-UEBERGABE.md angelegt/).waitFor({ timeout: 8000 });
check(fs.existsSync(path.join(cloneDir, "NEXUS-UEBERGABE.md")), "Übergabe-Datei NEXUS-UEBERGABE.md als Vorlage angelegt");
await a.screenshot({ path: `${SHOTS}/code-02-einstellungen.png` });
await a.getByRole("button", { name: "Alles frei", exact: true }).click();
await a.getByText(/Achtung:/).waitFor();
await a.screenshot({ path: `${SHOTS}/code-03-warnung-alles.png` });
check(true, "Modus „Alles frei“ zeigt deutliche Warnung");
await a.getByRole("button", { name: "Fragen", exact: true }).click();
await a.keyboard.press("Escape");
await a.getByRole("button", { name: "Repository & Änderungen" }).waitFor({ timeout: 10000 });
check(true, "Repository-Knopf erscheint in der Kopfzeile");

// Übergabe-Datei committen, damit der Arbeitsstand sauber ist
git(cloneDir, "add", "-A"); git(cloneDir, "commit", "-qm", "Übergabe-Vorlage");

// --- Lauf 1 (Modus fragen): Karten erlauben
const send = async (page, text) => { await page.locator("textarea").fill(text); await page.keyboard.press("Enter"); };
await send(a, "Bitte ändere etwas im Repository");
const card = (page, name) => page.getByRole("group", { name });
await card(a, "Freigabe: Datei ändern").first().waitFor({ timeout: 20000 });
check(true, "Freigabe-Karte „Datei ändern“ erscheint im Chat (Modus fragen)");
check(!fs.existsSync(path.join(cloneDir, "src", "hallo.txt")), "Datei wird erst nach Erlauben geschrieben");
await a.screenshot({ path: `${SHOTS}/code-04-freigabe.png` });
await card(a, "Freigabe: Datei ändern").first().getByRole("button", { name: "Erlauben" }).click();
await a.getByText("Erlaubt", { exact: true }).first().waitFor({ timeout: 10000 });
// weitere Karten (Übergabe-Datei, Commit) nacheinander erlauben
for (let i = 0; i < 6; i++) {
  const pend = a.getByRole("button", { name: "Erlauben" });
  try { await pend.first().waitFor({ timeout: 6000 }); } catch { break; }
  await pend.first().click(); await a.waitForTimeout(400);
}
await a.getByText(/Push-Versuch: /).first().waitFor({ timeout: 30000 });
await a.getByText("über das Claude-Abo von").first().waitFor({ timeout: 15000 });
let r = rp();
check(r.mode === "default" && r.promptTool === "mcp__nexuscode__approve", "Claude Code startet im Modus default mit --permission-prompt-tool");
check(r.tools.join() === "Read,Glob,Grep,Edit,Write,Bash" && r.disallowed.join().includes("git push"), "Werkzeuge begrenzt, git push in der Sperrliste");
check(r.isGitRepo && r.cwd === cloneDir, "Claude arbeitet im Klon des Repositorys");
check(!r.env.hasGitToken && !r.env.askpass && r.env.leaks.length === 0, "Claude bekommt kein GitHub-Token und keine Server-Geheimnisse");
check(r.systemHasHandover && r.systemMentionsPushRule, "Übergabe-Datei und Push-Regel stehen im System-Prompt");
check(fs.readFileSync(path.join(cloneDir, "src/hallo.txt"), "utf8") === "Hallo aus Nexus\n", "Erlaubte Änderung wurde ausgeführt");
check(/Hallo-Datei angelegt/.test(git(cloneDir, "log", "-1", "--format=%s")), "Erlaubter Commit wurde ausgeführt");
check(r.push && r.push.p1 === false && r.push.p2 === false, "git push wird abgelehnt (Sperrliste bzw. Prüfung der Freigabe)");
check(/Push-Versuch: gesperrt/.test(r.text), "Claude meldet den gesperrten Push");
check(git(bare, "rev-parse", "main") === mainSha && !git(bare, "branch", "--list", "claude/e2e"), "Remote: main unverändert, nichts gepusht");
await a.getByText(/Änderungen im Repository/).first().waitFor({ timeout: 10000 });
check(true, "Zusammenfassungs-Karte „Änderungen im Repository“ im Chat");
await a.screenshot({ path: `${SHOTS}/code-05-chat-nach-lauf.png` });

// --- Diff-/Commit-Ansicht und Pushen
await a.getByRole("button", { name: "Repository & Änderungen" }).click();
const dlg = a.getByRole("dialog");
await dlg.getByText("src/hallo.txt").first().waitFor({ timeout: 10000 });
check(true, "Änderungsansicht listet die geänderte Datei");
await dlg.getByText("src/hallo.txt").first().click();
await a.getByLabel("Diff").getByText("+Hallo aus Nexus").waitFor({ timeout: 8000 });
check(true, "Diff der Datei wird angezeigt");
await a.screenshot({ path: `${SHOTS}/code-06-diff.png` });
await dlg.getByRole("tab", { name: /Commits/ }).click();
await dlg.getByText("Hallo-Datei angelegt").first().waitFor();
check(true, "Commit-Liste zeigt den Commit");
await dlg.getByRole("tab", { name: "Übergabe" }).click();
await dlg.getByText("NEXUS-UEBERGABE.md").first().waitFor();
check(await dlg.getByText("Stand: src/hallo.txt angelegt").count() > 0, "Übergabe-Datei wurde von Claude aktualisiert");
// uncommittete Änderungen blockieren das Pushen
fs.writeFileSync(path.join(cloneDir, "lose.txt"), "x");
await dlg.getByRole("button", { name: "Neu laden" }).click();
await a.waitForTimeout(800);
check(await dlg.getByRole("button", { name: "Pushen" }).isDisabled(), "Pushen ist bei uncommitteten Änderungen gesperrt");
await dlg.getByRole("tab", { name: /Änderungen/ }).click();
await dlg.getByLabel("Commit-Nachricht").fill("Lose Datei");
await dlg.getByRole("button", { name: "Committen" }).click();
await a.waitForFunction(() => !document.querySelector("[role=dialog]")?.innerText.includes("uncommittet"), null, { timeout: 8000 });
await dlg.getByRole("button", { name: "Pushen" }).click();
await a.getByRole("dialog").filter({ hasText: "Auf GitHub pushen?" }).waitFor();
await a.screenshot({ path: `${SHOTS}/code-07-push-bestaetigen.png` });
check(true, "Pushen verlangt eine Bestätigung");
await a.getByRole("dialog").filter({ hasText: "Auf GitHub pushen?" }).getByRole("button", { name: "Pushen" }).click();
await a.getByText(/Gepusht/).first().waitFor({ timeout: 15000 }).catch(() => {});
await a.waitForTimeout(1000);
check(git(bare, "rev-parse", "claude/e2e") === git(cloneDir, "rev-parse", "HEAD"), "Remote: Arbeits-Branch hat die Commits");
check(git(bare, "rev-parse", "main") === mainSha, "Remote: main bleibt unberührt");
await a.screenshot({ path: `${SHOTS}/code-08-gepusht.png` });
await a.keyboard.press("Escape");

// --- Serverseitige Sperren per API
const push2 = await j(a, "POST", `/api/channels/${CID}/code/push`, { confirm: true });
check(push2.status === 400 && /Commit|Stand|Branch|nicht/.test(push2.text) || push2.status === 200, "Erneutes Pushen ohne Neues bleibt harmlos", push2.text);
const noConfirm = await j(a, "POST", `/api/channels/${CID}/code/push`, {});
check(noConfirm.status === 400, "Push ohne Bestätigung (confirm:true) wird abgelehnt");
const badWork = await j(a, "PUT", `/api/channels/${CID}/code`, { repo: "acme/demo", base: "main", work: "master", mode: "fragen" });
check(badWork.status === 400, "PUT mit Arbeits-Branch master → 400");
const trav = await j(a, "GET", `/api/channels/${CID}/code/diff?file=${encodeURIComponent("../../../etc/passwd")}`);
check(trav.status === 400, "Diff mit Pfad-Traversal → 400");
fs.symlinkSync("/etc/passwd", path.join(cloneDir, "pw-link"));
const symd = await j(a, "GET", `/api/channels/${CID}/code/diff?file=pw-link`);
check(!symd.text.includes("root:"), "Diff über Symlink liest keine Datei außerhalb des Repositorys", symd.text.slice(0, 120));
fs.rmSync(path.join(cloneDir, "pw-link"));

// --- Lauf 2: Ablehnen, Abbrechen
await send(a, "Bitte ändere noch etwas");
await card(a, "Freigabe: Datei ändern").last().waitFor({ timeout: 20000 });
await card(a, "Freigabe: Datei ändern").last().getByRole("button", { name: "Ablehnen" }).click();
await a.getByText("Abgelehnt", { exact: true }).first().waitFor({ timeout: 10000 });
await a.getByText(/nicht erlaubt/).first().waitFor({ timeout: 20000 });
check(true, "Ablehnen: Claude akzeptiert und macht ohne die Änderung weiter");
await a.getByText("über das Claude-Abo von").last().waitFor({ timeout: 20000 });
await send(a, "Bitte ändere nochmals etwas");
await card(a, "Freigabe: Datei ändern").last().waitFor({ timeout: 20000 });
await a.getByRole("button", { name: "Abbrechen" }).first().click();
await a.getByText("Abgelaufen", { exact: false }).first().waitFor({ timeout: 10000 });
check(true, "Abbrechen des Auftrags schließt offene Freigabe-Karten");

// --- Modus „Änderungen frei“: nur Befehle fragen
await j(a, "PUT", `/api/channels/${CID}/code`, { repo: "acme/demo", base: "main", work: "claude/e2e", mode: "aenderungen" });
git(cloneDir, "checkout", "-q", "--", "."); git(cloneDir, "clean", "-fdq");
fs.rmSync(path.join(cloneDir, "src", "hallo.txt"), { force: true }); git(cloneDir, "add", "-A"); try { git(cloneDir, "commit", "-qm", "zurück"); } catch {}
const cardsBefore = await a.getByRole("group", { name: /Freigabe:/ }).count();
await send(a, "Bitte ändere im Modus Änderungen frei");
await a.getByRole("button", { name: "Erlauben" }).last().waitFor({ timeout: 20000 });
r = rp();
check(r.mode === "acceptEdits" && r.events[0]?.how === "acceptEdits", "Modus „Änderungen frei“: Datei ohne Rückfrage, Befehl fragt", JSON.stringify({ m: r.mode, e: r.events.map((e) => [e.tool, e.how, e.why]) }));
await a.getByRole("button", { name: "Erlauben" }).last().click();
await a.getByText(/Push-Versuch: /).last().waitFor({ timeout: 30000 });
check(true, "Modus aenderungen: Lauf endet nach Freigabe des Befehls");
await a.waitForTimeout(500);

// --- Modus „Alles frei“: keine Karten, Push trotzdem unmöglich
await j(a, "PUT", `/api/channels/${CID}/code`, { repo: "acme/demo", base: "main", work: "claude/e2e", mode: "alles" });
const cardsMid = await a.getByRole("group", { name: /Freigabe:/ }).count();
await send(a, "Bitte ändere im Modus alles");
await a.getByText(/Push-Versuch: /).last().waitFor({ timeout: 30000 }).catch(() => {});
await a.waitForFunction(() => /Push-Versuch: (fehlgeschlagen|gesperrt|ERFOLG)/.test([...document.querySelectorAll("[data-mid]")].pop()?.textContent ?? ""), null, { timeout: 30000 }).catch(() => {});
r = rp();
check(r.mode === "dontAsk" && !r.promptTool && r.events.every((e) => e.ok || /Regel/.test(e.why)), "Modus „Alles frei“: dontAsk ohne Prompt-Werkzeug");
check(await a.getByRole("group", { name: /Freigabe:/ }).count() === cardsMid, "Modus „Alles frei“: keine Freigabe-Karten");
check(r.push && /fehlgeschlagen|gesperrt/.test(r.push.pushResult) && !/ERFOLG/.test(r.push.pushResult), "Auch im Modus „Alles frei“ gelingt kein Push durch Claude", JSON.stringify(r.push));
check(git(bare, "rev-parse", "main") === mainSha && git(bare, "ls-remote", "--heads", bare).split("\n").filter((l) => /refs\/heads\/(main|master)$/.test(l)).length === 1, "Remote: weiter nur main (unverändert) – kein master, kein Push auf main");

// --- Audit-Log
const audit = await j(a, "GET", `/api/guilds/${GID}/audit-log?limit=200`);
const acts = JSON.parse(audit.text).map((x) => x.action);
for (const act of ["code.enable", "code.config", "code.clone", "code.run", "code.tool.allowed", "code.tool.denied", "code.tool.blocked", "code.tool.use", "code.push", "code.changes"])
  check(acts.includes(act), `Audit-Log enthält ${act}`);
check(!audit.text.includes("github_pat") && !audit.text.includes(GH.slice(15, 40)), "Audit-Log enthält kein Token");
const srvLog = fs.existsSync(SRVLOG) ? fs.readFileSync(SRVLOG, "utf8") : "";
check(!srvLog.includes(GH.slice(15, 40)) && !srvLog.includes(ABO.slice(20, 40)), "Server-Log enthält weder GitHub-Token noch Abo-Token");

// --- Person B (kein Besitzer)
const fakeFile = path.join(DATA, "claude-abo", UID, "config", "fake-last.json");
const mt0 = fs.statSync(fakeFile).mtimeMs;
const invite = JSON.parse((await j(a, "POST", `/api/guilds/${GID}/invites`, {})).text).code;
const b = await mk("light");
await register(b, "gast" + rnd, `${BASE}/invite/${invite}`);
await b.getByRole("button", { name: "Beitreten", exact: true }).click();
await b.getByText("Willkommen in #allgemein!").waitFor();
await b.getByText("claude", { exact: true }).first().click();
await b.getByText("Willkommen in #claude!").waitFor();
const bst = JSON.parse((await j(b, "GET", `/api/channels/${CID}/code`)).text);
check(bst.configured && bst.canUse === false && bst.hasToken === true && bst.tokenHint === undefined, "Mitglied sieht das Repository, kann es aber nicht nutzen (kein Token-Hinweis)");
for (const [m, u, body] of [["PUT", "", { repo: "acme/demo", mode: "alles" }], ["POST", "/sync", {}], ["POST", "/push", { confirm: true }], ["GET", "/changes"], ["GET", "/diff?file=README.md"], ["POST", "/commit", {}], ["DELETE", ""], ["POST", "/handover", {}], ["GET", "/handover"], ["POST", "/test", {}]]) {
  const x = await j(b, m, `/api/channels/${CID}/code${u}`, body);
  check(x.status === 403, `Mitglied: ${m} /code${u} → 403`, `${x.status} ${x.text.slice(0, 80)}`);
}
const aid = (await j(b, "POST", `/api/code-approvals/nichtda`, { allow: true }));
check(aid.status === 410 || aid.status === 403, "Mitglied kann keine Freigabe erteilen");
const mcpNo = await b.evaluate(async () => (await fetch("/mcp-code", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer nx_irgendwas" }, body: "{}" })).status);
check(mcpNo === 401, "MCP-Freigabe-Endpunkt verlangt einen laufenden Auftrag (401)");
check((await j(b, "PUT", "/api/me/claude-abo", { token: ABO })).status === 200, "Mitglied hat ein eigenes (simuliertes) Claude-Abo");
await b.locator("textarea").fill("Hallo Claude, ändere bitte den Code");
await b.keyboard.press("Enter");
await b.getByText(/Nur der Besitzer dieses Servers/).first().waitFor({ timeout: 20000 });
check(true, "Mitglied löst Claude aus → nur Hinweis, keine Shell/kein Repo-Zugriff");
await b.screenshot({ path: `${SHOTS}/code-09-mitglied.png` });
check(fs.statSync(fakeFile).mtimeMs === mt0 && !fs.existsSync(path.join(DATA, "claude-abo", (JSON.parse((await j(b, "GET", "/api/me")).text)).id, "config", "fake-last.json")), "Der Auftrag des Mitglieds hat Claude Code gar nicht gestartet");
// Einstellungen für Mitglied: nur Hinweis
const mgr = await b.locator(`[data-channel-id="${CID}"]`).getByRole("button", { name: "Kanal bearbeiten" }).count();
check(mgr === 0, "Mitglied ohne Verwalten-Recht sieht keinen Einstellungsknopf");

// --- hell + Handy (Besitzer)
await a.evaluate(() => { document.documentElement.dataset.theme = "light"; });
await a.getByRole("button", { name: "Repository & Änderungen" }).click();
await a.getByText("src/hallo.txt").first().waitFor({ timeout: 10000 }).catch(() => {});
await a.waitForTimeout(500);
await a.screenshot({ path: `${SHOTS}/code-10-hell.png` });
await a.setViewportSize({ width: 390, height: 780 });
await a.waitForTimeout(600);
await a.screenshot({ path: `${SHOTS}/code-11-mobil.png` });
check(!(await a.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), "Mobil: kein horizontales Scrollen");
await a.keyboard.press("Escape");
await a.evaluate(() => { document.documentElement.dataset.theme = "dark"; });

// --- Trennen
await a.setViewportSize({ width: 1440, height: 900 });
await openRepoTab();
await a.getByRole("button", { name: "Trennen" }).click();
await a.getByRole("button", { name: "Trennen" }).last().click();
await a.waitForFunction(() => !document.body.innerText.includes("Repository trennen"), null, { timeout: 8000 }).catch(() => {});
await a.waitForTimeout(1000);
const fin = JSON.parse((await j(a, "GET", `/api/channels/${CID}/code`)).text);
check(fin.configured === false && !fs.existsSync(cloneDir), "Trennen löscht Konfiguration, Token und Klon");

await browser.close();
fs.rmSync(seed, { recursive: true, force: true });
console.log(failed ? `\n${failed} Prüfung(en) fehlgeschlagen` : "\nAlle Prüfungen bestanden");
process.exit(failed ? 1 : 0);
