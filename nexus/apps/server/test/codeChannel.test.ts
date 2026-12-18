import { describe, expect, it, beforeAll, afterAll } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import {
  normalizeRepo, isValidBranch, isProtectedBranch, validateBranches, defaultWorkBranch, normalizeGithubToken, redact, checkCodeAccess, assertInside, cleanRelPath,
  buildPushArgs, assertPushable, PRE_PUSH_HOOK, ASKPASS_SCRIPT, permissionArgs, reviewToolRequest, describeToolUse, handoverTemplate, codeSystemPrompt, PROMPT_TOOL,
} from "../src/lib/codeChannelLogic.js";

const TOKEN = "github_pat_11ABCDEFG0abcdefghijkl_mnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ012345678";
let tmp: string;
beforeAll(() => { tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nx-codetest-")); });
afterAll(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

describe("Repository- und Branch-Validierung", () => {
  it("nimmt owner/name und GitHub-URLs an", () => {
    expect(normalizeRepo("acme/webshop")).toBe("acme/webshop");
    expect(normalizeRepo(" https://github.com/Acme-Inc/web.shop.git/ ")).toBe("Acme-Inc/web.shop");
    expect(normalizeRepo("github.com/a/b")).toBe("a/b");
  });
  it("lehnt Fremdes, Traversal und Schemas ab", () => {
    for (const bad of ["", "acme", "acme/", "/acme/x", "../x", "acme/..", "acme/a..b", "a/b/c", "git@github.com:a/b.git", "ssh://github.com/a/b", "file:///etc", "https://evil.com/a/b", "a b/c", "-a/b", "a-/b", "a/b;rm", "a/$(x)", "a/b\0"])
      expect(() => normalizeRepo(bad), bad).toThrow();
  });
  it("prüft Branch-Namen wie git check-ref-format (strenger)", () => {
    for (const ok of ["main", "claude/feature-1", "fix_2.0", "a/b/c"]) expect(isValidBranch(ok), ok).toBe(true);
    for (const bad of ["", "-x", "a..b", "a//b", "a/", "a.", "x.lock", "a b", "a~1", "a^", "a:b", "a?b", "a*", "a[b", "@{x}", ".hidden", "a/.b", "a\\b", "x".repeat(101)]) expect(isValidBranch(bad), bad).toBe(false);
  });
  it("schützt main, master, HEAD und den Basis-Branch (Groß/Klein egal)", () => {
    expect(isProtectedBranch("main")).toBe(true);
    expect(isProtectedBranch("MASTER")).toBe(true);
    expect(isProtectedBranch("develop", "develop")).toBe(true);
    expect(isProtectedBranch("claude/x", "main")).toBe(false);
    expect(() => validateBranches("main", "main")).toThrow(/nie gepusht/);
    expect(() => validateBranches("develop", "develop")).toThrow();
    expect(() => validateBranches("main", "Master")).toThrow();
    expect(() => validateBranches("main", "../x")).toThrow();
    expect(() => validateBranches("main", "claude/x")).not.toThrow();
  });
  it("schlägt einen Arbeits-Branch aus dem Kanalnamen vor", () => {
    expect(defaultWorkBranch("Mein Shop – Code!")).toBe("claude/mein-shop-code");
    expect(defaultWorkBranch("")).toBe("claude/arbeit");
  });
  it("akzeptiert nur GitHub-Token-Formate und nennt den Wert nie im Fehler", () => {
    expect(normalizeGithubToken(`  "${TOKEN}" `)).toBe(TOKEN);
    expect(normalizeGithubToken("ghp_" + "a".repeat(36))).toMatch(/^ghp_/);
    let msg = "";
    try { normalizeGithubToken("sk-ant-oat01-" + "z".repeat(40)); } catch (e) { msg = (e as Error).message; }
    expect(msg).toMatch(/GitHub-Token/);
    expect(msg).not.toContain("zzzz");
    expect(() => normalizeGithubToken("hallo")).toThrow();
  });
});

describe("Token-Redaction", () => {
  it("entfernt das bekannte Token in allen Formen", () => {
    const b64 = Buffer.from(`x-access-token:${TOKEN}`).toString("base64");
    const text = `fatal: https://x-access-token:${TOKEN}@github.com/a/b.git\nAuthorization: Basic ${b64}\nenc ${encodeURIComponent(TOKEN)} plain ${TOKEN}`;
    const out = redact(text, [TOKEN]);
    expect(out).not.toContain(TOKEN);
    expect(out).not.toContain(b64);
    expect(out).not.toContain(TOKEN.slice(12, 40));
  });
  it("erkennt Token-Muster auch ohne bekanntes Geheimnis", () => {
    const out = redact(`a ${TOKEN} b ghp_${"Q".repeat(30)} c sk-ant-oat01-${"w".repeat(30)} d https://user:pass@host/x e Authorization: Bearer abcdefghij1234567890 f NEXUS_GIT_TOKEN=geheim123`);
    expect(out).not.toMatch(/github_pat_1|ghp_Q|sk-ant-oat01-w|pass@|abcdefghij1234|geheim123/);
    expect(out).toContain("https://***@host/x");
  });
  it("lässt normalen Text unverändert", () => {
    expect(redact("Alles gut: 3 Dateien geändert")).toBe("Alles gut: 3 Dateien geändert");
    expect(redact(null)).toBe("");
  });
  it("describeToolUse redigiert Befehle", () => {
    const d = describeToolUse("Bash", { command: `curl -H "Authorization: Bearer ${TOKEN}" x` }, "/r", [TOKEN]);
    expect(d).not.toContain(TOKEN);
  });
});

describe("Rechteprüfung Besitzer + NEXUS_LOCAL", () => {
  const env1 = { NEXUS_LOCAL: "1" };
  it("erlaubt nur Besitzer in der lokalen Installation", () => {
    expect(checkCodeAccess({ userId: "u1", ownerId: "u1", env: env1 }).ok).toBe(true);
  });
  it("verweigert Nicht-Besitzer (403)", () => {
    const r = checkCodeAccess({ userId: "u2", ownerId: "u1", env: env1 });
    expect(r).toMatchObject({ ok: false, status: 403 });
    expect((r as any).reason).toMatch(/Besitzer/);
  });
  it("verweigert den Besitzer ohne NEXUS_LOCAL=1 (403)", () => {
    for (const env of [{}, { NEXUS_LOCAL: "0" }, { NEXUS_LOCAL: "true" }, { NEXUS_LOCAL: "" }]) {
      const r = checkCodeAccess({ userId: "u1", ownerId: "u1", env });
      expect(r, JSON.stringify(env)).toMatchObject({ ok: false, status: 403 });
      expect((r as any).reason).toMatch(/lokalen Desktop-App/);
    }
  });
  it("verweigert, wenn der Besitzer unbekannt ist (z. B. DM)", () => {
    expect(checkCodeAccess({ userId: "u1", ownerId: null, env: env1 }).ok).toBe(false);
    expect(checkCodeAccess({ userId: "", ownerId: "", env: env1 }).ok).toBe(false);
  });
});

describe("Pfadvalidierung (kein Traversal, keine Symlink-Tricks)", () => {
  let root: string, outside: string;
  beforeAll(() => {
    root = path.join(tmp, "repo"); outside = path.join(tmp, "geheim");
    fs.mkdirSync(path.join(root, "src"), { recursive: true });
    fs.mkdirSync(outside, { recursive: true });
    fs.writeFileSync(path.join(root, "src", "a.ts"), "x");
    fs.writeFileSync(path.join(outside, "pass.txt"), "geheim");
    fs.symlinkSync(outside, path.join(root, "link-out"));
    fs.symlinkSync(path.join(root, "src"), path.join(root, "link-in"));
    fs.symlinkSync(path.join(outside, "pass.txt"), path.join(root, "file-link"));
  });
  it("erlaubt Pfade im Repository, auch neue Dateien", () => {
    expect(assertInside(root, "src/a.ts")).toBe(path.join(fs.realpathSync(root), "src", "a.ts"));
    expect(() => assertInside(root, "src/neu/datei.ts")).not.toThrow();
    expect(() => assertInside(root, path.join(root, "src", "a.ts"))).not.toThrow();
    expect(() => assertInside(root, "link-in/a.ts")).not.toThrow(); // Symlink bleibt im Repository
    expect(() => assertInside(root, ".", { allowRoot: true })).not.toThrow();
  });
  it("lehnt .., absolute Pfade außerhalb und NUL ab", () => {
    for (const p of ["../x", "src/../../x", "/etc/passwd", path.join(tmp, "geheim", "pass.txt"), "a\0b", "", ".", "src/../.."]) expect(() => assertInside(root, p), p).toThrow();
  });
  it("lehnt Symlinks ab, die aus dem Repository hinauszeigen (auch für neue Dateien darunter)", () => {
    expect(() => assertInside(root, "link-out")).toThrow(/Symlink/);
    expect(() => assertInside(root, "link-out/pass.txt")).toThrow(/Symlink/);
    expect(() => assertInside(root, "link-out/neu/x.txt")).toThrow(/Symlink/);
    expect(() => assertInside(root, "file-link")).toThrow(/Symlink/);
  });
  it("bereinigt relative Dateipfade für die Diff-Ansicht", () => {
    expect(cleanRelPath("src\\a.ts")).toBe("src/a.ts");
    for (const p of ["", "/x", "C:\\x", "../x", "a/../b", "a//b", "./a", ".git/config", ".GIT/hooks/x", "a\0", "x".repeat(501)]) expect(() => cleanRelPath(p), p).toThrow();
  });
});

describe("Push-Sperre", () => {
  it("baut nur HEAD → Arbeits-Branch, ohne Force/Löschen/Tags", () => {
    const a = buildPushArgs("https://github.com/a/b.git", "claude/x", "main");
    expect(a).toEqual(["push", "--porcelain", "--no-follow-tags", "https://github.com/a/b.git", "HEAD:refs/heads/claude/x"]);
    expect(a.join(" ")).not.toMatch(/--force|-f\b|\+|--delete|--mirror|--all|--tags/);
  });
  it("verweigert main/master/Basis-Branch und ungültige Namen", () => {
    for (const w of ["main", "master", "Main", "HEAD", "release", "+claude/x", ":claude/x", "claude/x --force", "a b"]) {
      if (w === "release") { expect(() => buildPushArgs("https://github.com/a/b.git", w, "release")).toThrow(); continue; }
      expect(() => buildPushArgs("https://github.com/a/b.git", w, "main"), w).toThrow();
    }
  });
  it("lehnt fremde Remote-Schemas ab", () => {
    expect(() => buildPushArgs("ssh://git@github.com/a/b.git", "claude/x")).toThrow();
    expect(() => buildPushArgs("--upload-pack=evil", "claude/x")).toThrow();
  });
  it("Push nur, wenn der Klon auf dem Arbeits-Branch steht", () => {
    expect(() => assertPushable({ currentBranch: "main", workBranch: "claude/x", baseBranch: "main" })).toThrow(/Arbeits-Branch/);
    expect(() => assertPushable({ currentBranch: "claude/x", workBranch: "claude/x", baseBranch: "main" })).not.toThrow();
    expect(() => assertPushable({ currentBranch: "main", workBranch: "main", baseBranch: "main" })).toThrow();
  });
  describe("pre-push-Hook (echt ausgeführt)", () => {
    let repo: string, hook: string;
    const sh = (input: string, env: Record<string, string> = {}) => spawnSync("sh", [hook], { input, cwd: repo, env: { PATH: process.env.PATH!, ...env }, encoding: "utf8" });
    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
    let c1: string, c2: string, side: string;
    const Z = "0".repeat(40);
    beforeAll(() => {
      repo = path.join(tmp, "hookrepo"); fs.mkdirSync(repo);
      hook = path.join(tmp, "pre-push"); fs.writeFileSync(hook, PRE_PUSH_HOOK, { mode: 0o755 });
      git("init", "-q", "-b", "main"); fs.writeFileSync(path.join(repo, "a"), "1"); git("add", "-A"); git("commit", "-qm", "1"); c1 = git("rev-parse", "HEAD");
      fs.writeFileSync(path.join(repo, "a"), "2"); git("commit", "-qam", "2"); c2 = git("rev-parse", "HEAD");
      git("checkout", "-q", "-b", "side", c1); fs.writeFileSync(path.join(repo, "b"), "x"); git("add", "-A"); git("commit", "-qm", "side"); side = git("rev-parse", "HEAD");
    });
    it("blockt main/master immer – auch mit gesetztem Arbeits-Branch", () => {
      for (const ref of ["refs/heads/main", "refs/heads/master"]) {
        const r = sh(`refs/heads/x ${c2} ${ref} ${Z}\n`, { NEXUS_PUSH_BRANCH: "main" });
        expect(r.status, ref).toBe(1);
        expect(r.stderr).toMatch(/gesperrt/);
      }
    });
    it("blockt jeden Push ohne NEXUS_PUSH_BRANCH (Claudes Umgebung)", () => {
      expect(sh(`refs/heads/x ${c2} refs/heads/claude/x ${Z}\n`).status).toBe(1);
    });
    it("erlaubt nur den Arbeits-Branch, Neuanlage und Fast-Forward", () => {
      const env = { NEXUS_PUSH_BRANCH: "claude/x" };
      expect(sh(`refs/heads/x ${c2} refs/heads/claude/x ${Z}\n`, env).status).toBe(0);
      expect(sh(`refs/heads/x ${c2} refs/heads/claude/x ${c1}\n`, env).status).toBe(0);
      expect(sh(`refs/heads/x ${c2} refs/heads/anderer ${Z}\n`, env).status).toBe(1);
    });
    it("blockt Löschen, Force (Nicht-Fast-Forward) und gemischte Pushes", () => {
      const env = { NEXUS_PUSH_BRANCH: "claude/x" };
      expect(sh(`(delete) ${Z} refs/heads/claude/x ${c1}\n`, env).status).toBe(1);
      expect(sh(`refs/heads/x ${side} refs/heads/claude/x ${c2}\n`, env).status).toBe(1);
      expect(sh(`refs/heads/x ${c2} refs/heads/claude/x ${Z}\nrefs/heads/x ${c2} refs/heads/main ${Z}\n`, env).status).toBe(1);
    });
  });
});

describe("Askpass-Skript", () => {
  it("liefert Benutzer und Token nur aus der Umgebung", () => {
    const f = path.join(tmp, "askpass.sh"); fs.writeFileSync(f, ASKPASS_SCRIPT, { mode: 0o700 });
    const env = { PATH: process.env.PATH!, NEXUS_GIT_USER: "x-access-token", NEXUS_GIT_TOKEN: TOKEN };
    expect(spawnSync(f, ["Username for 'https://github.com': "], { env, encoding: "utf8" }).stdout.trim()).toBe("x-access-token");
    expect(spawnSync(f, ["Password for 'https://x-access-token@github.com': "], { env, encoding: "utf8" }).stdout.trim()).toBe(TOKEN);
    expect(ASKPASS_SCRIPT).not.toContain(TOKEN);
  });
});

describe("Berechtigungsmodi → Claude-Code-Optionen", () => {
  const val = (args: string[], k: string) => args[args.indexOf(k) + 1];
  it("fragen: Freigabe-Werkzeug, Standardmodus, nur Lesen erlaubt", () => {
    const p = permissionArgs("fragen");
    expect(val(p.args, "--permission-mode")).toBe("default");
    expect(val(p.args, "--allowedTools")).toBe("Read,Glob,Grep");
    expect(val(p.args, "--permission-prompt-tool")).toBe(PROMPT_TOOL);
    expect(p.promptTool).toBe(true);
  });
  it("aenderungen: acceptEdits + Freigabe für Befehle", () => {
    const p = permissionArgs("aenderungen");
    expect(val(p.args, "--permission-mode")).toBe("acceptEdits");
    expect(p.promptTool).toBe(true);
  });
  it("alles: ohne Rückfragen, aber mit Sperrliste", () => {
    const p = permissionArgs("alles");
    expect(val(p.args, "--permission-mode")).toBe("dontAsk");
    expect(val(p.args, "--allowedTools")).toContain("Bash");
    expect(p.args).not.toContain("--permission-prompt-tool");
    expect(p.promptTool).toBe(false);
  });
  it("sperrt in jedem Modus git push/remote/config und sudo und erlaubt nur sechs Werkzeuge", () => {
    for (const m of ["fragen", "aenderungen", "alles"] as const) {
      const a = permissionArgs(m).args;
      expect(val(a, "--disallowedTools")).toMatch(/git push.*git remote.*git config.*sudo/);
      expect(val(a, "--tools")).toBe("Read,Glob,Grep,Edit,Write,Bash");
      expect(a).not.toContain("bypassPermissions");
      expect(a).not.toContain("--dangerously-skip-permissions");
    }
  });
});

describe("Prüfung von Werkzeug-Anfragen", () => {
  let repo: string, att: string;
  beforeAll(() => { repo = path.join(tmp, "rv"); att = path.join(tmp, "att"); fs.mkdirSync(path.join(repo, ".git"), { recursive: true }); fs.mkdirSync(att); });
  const rv = (tool: string, input: any) => reviewToolRequest(tool, input, repo, [att]);
  it("verweigert git push in allen Schreibweisen, lässt harmlose Commits zu", () => {
    for (const c of ["git push", "git push origin main", "git -C . push", "cd x && git push --force", "git -c a=b push", "echo hi; git push", "(git push)", "GIT push"]) expect(rv("Bash", { command: c }).deny, c).toBeTruthy();
    for (const c of ["git commit -m 'fix: push-Button'", "git status", "npm test", "git log --oneline", "ls -la", "git diff HEAD~1"]) expect(rv("Bash", { command: c }).deny, c).toBeUndefined();
  });
  it("verweigert Remote-/Config-Änderungen, sudo, Hooks, Tokens, rm -rf /", () => {
    for (const c of ["git remote set-url origin x", "git config core.hooksPath /x", "sudo rm x", "echo x > .git/hooks/pre-push", "echo $NEXUS_GIT_TOKEN", "env | grep GIT_ASKPASS", "rm -rf /", "rm -rf ~", "rm -rf ../.."]) expect(rv("Bash", { command: c }).deny, c).toBeTruthy();
    expect(rv("Bash", { command: "" }).deny).toBeTruthy();
  });
  it("Edit/Write nur im Repository und nie in .git", () => {
    expect(rv("Edit", { file_path: path.join(repo, "src", "a.ts") }).deny).toBeUndefined();
    expect(rv("Write", { file_path: path.join(repo, "neu.md") }).deny).toBeUndefined();
    for (const p of ["/etc/passwd", path.join(repo, "..", "x"), path.join(repo, ".git", "config"), path.join(repo, ".git", "hooks", "pre-push"), "../../x"]) expect(rv("Edit", { file_path: p }).deny, p).toBeTruthy();
  });
  it("Lesen nur im Repository und in den Anhängen", () => {
    expect(rv("Read", { file_path: path.join(repo, "a") }).deny).toBeUndefined();
    expect(rv("Read", { file_path: path.join(att, "bild.png") }).deny).toBeUndefined();
    expect(rv("Read", { file_path: "/root/.ssh/id_rsa" }).deny).toBeTruthy();
    expect(rv("Grep", { path: "/home" }).deny).toBeTruthy();
  });
  it("unbekannte Werkzeuge werden verweigert", () => {
    expect(rv("WebFetch", { url: "https://x" }).deny).toBeTruthy();
  });
});

describe("Texte", () => {
  it("Übergabe-Vorlage hat Ziel/Stand/Offen", () => {
    const t = handoverTemplate("a/b");
    for (const h of ["## Ziel", "## Stand", "## Offen"]) expect(t).toContain(h);
  });
  it("System-Prompt nennt Branch, Modus und Push-Regel", () => {
    const s = codeSystemPrompt({ guildName: "G", channelName: "code", channelId: "c", userName: "U", repo: "a/b", baseBranch: "main", workBranch: "claude/x", mode: "fragen", handover: "# Ziel\nX" });
    expect(s).toContain("claude/x");
    expect(s).toMatch(/NICHT pushen/);
    expect(s).toMatch(/Freigabe/);
    expect(s).toContain("# Ziel");
    expect(codeSystemPrompt({ guildName: "G", channelName: "c", channelId: "c", userName: "U", repo: "a/b", baseBranch: "main", workBranch: "x/y", mode: "alles" })).toMatch(/ohne Rückfrage/);
  });
});
