// Git-Integration des Code-Kanals gegen ein lokales Bare-Repo (kein GitHub, kein Netzwerk).
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const TOKEN = "github_pat_11TESTTESTT0abcdefghijkl_mnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ0123";
let tmp: string, remotes: string, bare: string;
let G: typeof import("../src/lib/codeChannelGit.js");
const sh = (cwd: string, ...a: string[]) => execFileSync("git", a, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
const opts = (ch: string, work = "claude/test") => ({ channelId: ch, repo: "acme/demo", base: "main", work, token: TOKEN });

beforeAll(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nx-codegit-"));
  process.env.DATA_DIR = path.join(tmp, "data");
  remotes = path.join(tmp, "remotes");
  process.env.NEXUS_CODE_REMOTE_BASE = "file://" + remotes;
  bare = path.join(remotes, "acme", "demo.git");
  fs.mkdirSync(bare, { recursive: true });
  sh(bare, "init", "--bare", "-q", "-b", "main");
  const seed = path.join(tmp, "seed"); fs.mkdirSync(seed);
  sh(seed, "init", "-q", "-b", "main"); fs.writeFileSync(path.join(seed, "README.md"), "# Demo\n"); fs.writeFileSync(path.join(seed, "a.txt"), "eins\n");
  sh(seed, "add", "-A"); sh(seed, "commit", "-qm", "Start"); sh(seed, "remote", "add", "origin", bare); sh(seed, "push", "-q", "origin", "main");
  G = await import("../src/lib/codeChannelGit.js");
});
afterAll(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

describe("Klonen, Status, Commit, Push gegen ein Bare-Repo", () => {
  const ch = "chan-1";
  it("klont flach und legt den Arbeits-Branch an", async () => {
    expect(await G.gitVersion()).toMatch(/^\d/);
    const r = await G.syncClone(opts(ch));
    expect(r.cloned).toBe(true);
    const dir = G.repoDir(ch);
    expect(sh(dir, "rev-parse", "--abbrev-ref", "HEAD")).toBe("claude/test");
    expect(fs.existsSync(path.join(dir, "README.md"))).toBe(true);
    // keine Token-Spuren in der Konfiguration, URL ohne Token, Push-URL gesperrt
    const cfg = fs.readFileSync(path.join(dir, ".git", "config"), "utf8");
    expect(cfg).not.toContain(TOKEN);
    expect(cfg).toContain("pushurl = https://invalid.invalid/");
    expect(sh(dir, "remote", "get-url", "origin")).toBe("file://" + bare);
    expect(sh(dir, "config", "--get", "core.hooksPath")).toContain(".bin");
  });
  it("zeigt Änderungen, Diff (inkl. neuer Dateien) und lehnt Pfad-Tricks ab", async () => {
    const dir = G.repoDir(ch);
    fs.writeFileSync(path.join(dir, "a.txt"), "eins\nzwei\n");
    fs.writeFileSync(path.join(dir, "neu.md"), "Hallo\n");
    const st = await G.repoStatus(ch, "main", "claude/test");
    expect(st.branch).toBe("claude/test");
    expect(st.dirty).toBe(2);
    expect(st.files.map((f) => f.path)).toEqual(["a.txt", "neu.md"]);
    expect(st.files.find((f) => f.path === "a.txt")).toMatchObject({ added: 1, deleted: 0 });
    expect(st.files.find((f) => f.path === "neu.md")?.untracked).toBe(true);
    const d1 = await G.fileDiff(ch, "main", "a.txt");
    expect(d1.diff).toContain("+zwei");
    const d2 = await G.fileDiff(ch, "main", "neu.md");
    expect(d2.diff).toContain("+Hallo");
    for (const bad of ["../../etc/passwd", "/etc/passwd", ".git/config", "a/../../x"]) await expect(G.fileDiff(ch, "main", bad), bad).rejects.toThrow();
  });
  it("verweigert den Push mit uncommitteten Änderungen und committet auf Wunsch", async () => {
    await expect(G.pushWork(opts(ch))).rejects.toThrow(/uncommittete/);
    const c = await G.commitAll(ch, "Zweite Zeile + neue Datei");
    expect(c.sha).toMatch(/^[0-9a-f]{40}$/);
    expect((await G.commitAll(ch, "nichts")).sha).toBeNull();
    const st = await G.repoStatus(ch, "main", "claude/test");
    expect(st.dirty).toBe(0);
    expect(st.ahead).toBe(1);
    expect(st.unpushed).toBe(1);
    expect(st.commits[0]).toMatchObject({ subject: "Zweite Zeile + neue Datei", pushed: false });
  });
  it("pusht nur auf den Arbeits-Branch; main im Remote bleibt unberührt", async () => {
    const mainBefore = sh(bare, "rev-parse", "main");
    const st = await G.repoStatus(ch, "main", "claude/test");
    await expect(G.pushWork({ ...opts(ch), expectHead: "0".repeat(40) })).rejects.toThrow(/geändert/);
    const r = await G.pushWork({ ...opts(ch), expectHead: st.head });
    expect(r.sha).toBe(st.head);
    expect(sh(bare, "rev-parse", "claude/test")).toBe(st.head);
    expect(sh(bare, "rev-parse", "main")).toBe(mainBefore);
    const after = await G.repoStatus(ch, "main", "claude/test");
    expect(after.unpushed).toBe(0);
    expect(after.commits[0].pushed).toBe(true);
  });
  it("lehnt Pushes auf main/master schon in der Logik ab", async () => {
    await expect(G.pushWork({ ...opts(ch, "main") })).rejects.toThrow(/nie gepusht/);
    await expect(G.pushWork({ ...opts(ch, "master") })).rejects.toThrow(/nie gepusht/);
    // Klon auf dem falschen Branch
    sh(G.repoDir(ch), "checkout", "-q", "-b", "anderer");
    await expect(G.pushWork(opts(ch))).rejects.toThrow(/Arbeits-Branch/);
    sh(G.repoDir(ch), "checkout", "-q", "claude/test");
  });
  it("Claudes Umgebung kann nirgends hin pushen (kein Token, Hook, gesperrte Push-URL)", async () => {
    const dir = G.repoDir(ch);
    fs.writeFileSync(path.join(dir, "x.txt"), "x"); sh(dir, "add", "-A"); sh(dir, "commit", "-qm", "x");
    const env = { ...process.env, ...(await G.claudeGitEnv()) } as NodeJS.ProcessEnv;
    expect(env.NEXUS_GIT_TOKEN).toBeUndefined();
    expect(env.GIT_ASKPASS || "").not.toContain("askpass");
    const mainBefore = sh(bare, "rev-parse", "main");
    for (const args of [["push", "origin", "HEAD:main"], ["push", "origin", "HEAD:claude/test"], ["push", "--force", "origin", "HEAD:main"], ["push", "file://" + bare, "HEAD:main"], ["push", "file://" + bare, "HEAD:claude/test"]]) {
      let failed = false;
      try { execFileSync("git", args, { cwd: dir, env, stdio: "pipe" }); } catch { failed = true; }
      expect(failed, args.join(" ")).toBe(true);
    }
    expect(sh(bare, "rev-parse", "main")).toBe(mainBefore);
    sh(dir, "reset", "-q", "--hard", "HEAD~1");
  });
  it("selbst mit gesetztem Arbeits-Branch blockiert der Hook main/master und Force-Pushes des Servers", async () => {
    const dir = G.repoDir(ch);
    const env = { ...process.env, ...(await G.gitEnv({ token: TOKEN, pushBranch: "claude/test" })) } as NodeJS.ProcessEnv;
    const tryPush = (...a: string[]) => { try { execFileSync("git", a, { cwd: dir, env, stdio: "pipe" }); return null; } catch (e: any) { return String(e.stderr); } };
    expect(tryPush("push", "file://" + bare, "HEAD:main")).toMatch(/gesperrt|Nexus/);
    expect(tryPush("push", "file://" + bare, "HEAD:master")).toMatch(/Nexus/);
    expect(tryPush("push", "file://" + bare, ":claude/test")).toMatch(/Nexus|delete/i); // Löschen
    // Remote-Branch läuft weiter → lokaler Stand ist kein Fast-Forward → Force wird gesperrt
    const other = path.join(tmp, "other"); sh(tmp, "clone", "-q", "-b", "claude/test", bare, other);
    fs.writeFileSync(path.join(other, "fremd.txt"), "f"); sh(other, "add", "-A"); sh(other, "commit", "-qm", "fremd"); sh(other, "push", "-q", "origin", "claude/test");
    fs.writeFileSync(path.join(dir, "lokal.txt"), "l"); sh(dir, "add", "-A"); sh(dir, "commit", "-qm", "lokal");
    expect(tryPush("push", "--force", "file://" + bare, "HEAD:claude/test")).toMatch(/Nexus|Force/);
    await expect(G.pushWork(opts(ch))).rejects.toThrow(/neuere Commits|Force/);
  });
  it("aktualisiert (fetch + ff) ohne uncommittete Änderungen zu überschreiben", async () => {
    const dir = G.repoDir(ch);
    sh(dir, "reset", "-q", "--hard", "origin/claude/test");
    const seed = path.join(tmp, "seed");
    fs.writeFileSync(path.join(seed, "upstream.txt"), "neu"); sh(seed, "add", "-A"); sh(seed, "commit", "-qm", "Upstream"); sh(seed, "push", "-q", "origin", "main");
    fs.writeFileSync(path.join(dir, "wip.txt"), "arbeit");
    const r1 = await G.syncClone(opts(ch));
    expect(r1.cloned).toBe(false);
    expect(fs.existsSync(path.join(dir, "upstream.txt"))).toBe(false); // wip → nicht eingemischt
    expect(r1.note).toMatch(/uncommittete/);
    fs.rmSync(path.join(dir, "wip.txt"));
    const r2 = await G.syncClone(opts(ch));
    expect(r2.note).toMatch(/abgewichen/); // eigene Commits auf dem Arbeits-Branch → kein ff möglich, verständlicher Hinweis
    expect(fs.existsSync(path.join(dir, "upstream.txt"))).toBe(false);
  });
});

describe("Fehler enthalten nie das Token", () => {
  it("nicht erreichbares Repo (mit Token) → verständlicher Fehler ohne Token", async () => {
    let msg = "";
    try { await G.syncClone({ channelId: "chan-bad", repo: "acme/gibtsnicht", base: "main", work: "claude/x", token: TOKEN }); } catch (e) { msg = (e as Error).message; }
    expect(msg).toMatch(/nicht erreichbar|does not exist|not found/i);
    expect(msg).not.toContain(TOKEN);
    expect(msg).not.toContain(TOKEN.slice(10, 40));
    expect(fs.existsSync(G.repoDir("chan-bad"))).toBe(false); // aufgeräumt
  });
  it("git-Fehler laufen durch redact (Token in der URL)", async () => {
    let msg = "";
    try { await G.git(["clone", `file:///nicht/da/${TOKEN}`, path.join(tmp, "x")], { token: TOKEN }); } catch (e) { msg = (e as Error).message; }
    expect(msg).toBeTruthy();
    expect(msg).not.toContain(TOKEN);
  });
  it("Askpass-Skript und Hook liegen außerhalb des Klons, das Token nur in der Prozessumgebung", async () => {
    const f = await G.ensureSupportFiles();
    expect(f.askpass.startsWith(G.codeRoot())).toBe(true);
    expect(fs.readFileSync(f.askpass, "utf8")).not.toContain("github_pat_");
    expect(f.askpass.startsWith(G.repoDir("chan-1"))).toBe(false);
    const env = await G.gitEnv({ token: TOKEN });
    expect(env.NEXUS_GIT_TOKEN).toBe(TOKEN);
    expect(Object.values(await G.claudeGitEnv())).not.toContain(TOKEN);
  });
});
