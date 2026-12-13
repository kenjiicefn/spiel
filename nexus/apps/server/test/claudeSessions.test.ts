import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import {
  sanitizeProjectPath, isSessionId, parseSessionStream, listLocalSessions, locateSession, copySessionInto, projectLabel, userText, shorten, MAX_IMPORT_BYTES,
} from "../src/lib/claudeSessions.js";

const A = "11111111-2222-4333-8444-555555555555";
const B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const line = (o: unknown) => JSON.stringify(o) + "\n";
const sample = (title = "") =>
  line({ type: "queue-operation", operation: "enqueue" }) +
  line({ type: "user", cwd: "/home/x/mein projekt", message: { role: "user", content: "<system-reminder>x</system-reminder>" }, isMeta: true }) +
  line({ type: "user", cwd: "/home/x/mein projekt", message: { role: "user", content: "Baue mir   einen\nTaschenrechner" } }) +
  line({ type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Klar." }] } }) +
  line({ type: "assistant", message: { role: "assistant", content: [{ type: "tool_use", name: "Bash" }] } }) +
  line({ type: "user", message: { role: "user", content: [{ type: "tool_result", content: "ok" }] } }) +
  line({ type: "user", isSidechain: true, message: { role: "user", content: "Subagent" } }) +
  "kaputte zeile\n" + (title ? line({ type: "ai-title", aiTitle: title }) : "");

describe("Pfadbereinigung wie Claude Code", () => {
  it("ersetzt alles außer Buchstaben/Ziffern durch -", () => {
    expect(sanitizeProjectPath("/home/user/spiel")).toBe("-home-user-spiel");
    expect(sanitizeProjectPath("C:\\Users\\Max Muster\\proj.x")).toBe("C--Users-Max-Muster-proj-x");
    expect(sanitizeProjectPath("/tmp/a b.c")).toBe("-tmp-a-b-c");
  });
  it("kürzt sehr lange Pfade deterministisch", () => {
    const long = "/" + "ab/".repeat(120);
    const s = sanitizeProjectPath(long);
    expect(s.startsWith(sanitizeProjectPath(long).slice(0, 200))).toBe(true);
    expect(s.length).toBeGreaterThan(200);
    expect(sanitizeProjectPath(long)).toBe(s);
  });
});

describe("Validierung", () => {
  it("akzeptiert nur UUIDs", () => {
    expect(isSessionId(A)).toBe(true);
    for (const bad of ["", "../etc/passwd", A + "/../x", A + ".jsonl", "1234", `${A}\n`, null, 5, "11111111-2222-4333-8444-55555555555g"]) expect(isSessionId(bad)).toBe(false);
  });
  it("Texthelfer", () => {
    expect(userText("<system-reminder>x</system-reminder>Hallo")).toBe("Hallo");
    expect(userText("<command-name>/clear</command-name>")).toBe("");
    expect(userText([{ type: "tool_result" }])).toBe("");
    expect(userText([{ type: "text", text: "a" }, { type: "text", text: "b" }])).toBe("a\nb");
    expect(shorten("a".repeat(100), 10)).toHaveLength(10);
    expect(projectLabel("C:\\Users\\m\\proj", "x")).toBe("m/proj");
    expect(projectLabel(undefined, "-home-user-spiel")).toBe("user/spiel");
  });
});

describe("Parser", () => {
  it("findet Titel, Arbeitsordner und zählt nur echte Nachrichten", async () => {
    const p = await parseSessionStream(Readable.from([sample()]));
    expect(p.title).toBe("Baue mir einen Taschenrechner");
    expect(p.cwd).toBe("/home/x/mein projekt");
    expect(p.messages).toBe(2);
  });
  it("bevorzugt den KI-Titel", async () => {
    expect((await parseSessionStream(Readable.from([sample("Rechner bauen")]))).title).toBe("Rechner bauen");
  });
  it("kommt mit riesigen Zeilen zurecht", async () => {
    const big = line({ type: "assistant", message: { content: [{ type: "text", text: "x".repeat(400_000) }] } });
    const p = await parseSessionStream(Readable.from([sample(), big]));
    expect(p.messages).toBe(3);
  });
});

describe("Dateien", () => {
  let home: string, cfg: string;
  beforeAll(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), "nx-home-"));
    cfg = fs.mkdtempSync(path.join(os.tmpdir(), "nx-cfg-"));
    const d1 = path.join(home, "projects", "-home-x-mein-projekt"), d2 = path.join(home, "projects", "-home-x-zwei");
    fs.mkdirSync(d1, { recursive: true }); fs.mkdirSync(d2, { recursive: true });
    fs.writeFileSync(path.join(d1, `${A}.jsonl`), sample());
    fs.writeFileSync(path.join(d2, `${B}.jsonl`), sample("Zweite"));
    fs.writeFileSync(path.join(d2, "leer.jsonl"), "");
    fs.writeFileSync(path.join(d2, "00000000-0000-4000-8000-000000000000.jsonl"), line({ type: "queue-operation" }));
    const t = new Date(Date.now() - 3600_000); fs.utimesSync(path.join(d1, `${A}.jsonl`), t, t);
  });
  afterAll(() => { fs.rmSync(home, { recursive: true, force: true }); fs.rmSync(cfg, { recursive: true, force: true }); });

  it("listet neueste zuerst, ohne leere Sitzungen", async () => {
    const l = await listLocalSessions(home);
    expect(l.map((s) => s.id)).toEqual([B, A]);
    expect(l[0]!.title).toBe("Zweite");
    expect(l[1]!.project).toBe("x/mein projekt");
    expect(l[1]!.messages).toBe(2);
  });
  it("leere Liste ohne Verzeichnis", async () => { expect(await listLocalSessions(path.join(home, "nix"))).toEqual([]); });
  it("begrenzt auf 50", async () => {
    const h = fs.mkdtempSync(path.join(os.tmpdir(), "nx-many-"));
    const d = path.join(h, "projects", "p"); fs.mkdirSync(d, { recursive: true });
    for (let i = 0; i < 70; i++) fs.writeFileSync(path.join(d, `00000000-0000-4000-8000-${String(i).padStart(12, "0")}.jsonl`), sample());
    expect((await listLocalSessions(h)).length).toBe(50);
    fs.rmSync(h, { recursive: true, force: true });
  });
  it("locateSession lehnt Traversal, fremde IDs und Symlinks ab", async () => {
    await expect(locateSession("../../etc/passwd", home)).rejects.toThrow(/Ungültig/);
    await expect(locateSession("22222222-2222-4222-8222-222222222222", home)).rejects.toThrow(/nicht gefunden/);
    const secret = path.join(os.tmpdir(), "nx-secret-" + process.pid); fs.writeFileSync(secret, "geheim");
    const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    fs.symlinkSync(secret, path.join(home, "projects", "-home-x-zwei", `${C}.jsonl`));
    await expect(locateSession(C, home)).rejects.toThrow(/normale Datei/);
    fs.rmSync(secret);
    expect(MAX_IMPORT_BYTES).toBeGreaterThan(1024 ** 2);
  });
  it("kopiert in projects/<bereinigter Arbeitsordner>/", async () => {
    const work = path.join(cfg, "w", "kanal 1.x");
    const r = await copySessionInto(A, path.join(cfg, "config"), work, home);
    const expectDir = path.join(cfg, "config", "projects", sanitizeProjectPath(fs.realpathSync(work)));
    expect(r.dest).toBe(path.join(expectDir, `${A}.jsonl`));
    expect(fs.readFileSync(r.dest, "utf8")).toBe(sample());
    expect(r.title).toBe("Baue mir einen Taschenrechner");
    expect(fs.readdirSync(expectDir)).toEqual([`${A}.jsonl`]); // keine Temp-Reste
  });
});
