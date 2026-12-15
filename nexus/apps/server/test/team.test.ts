import { describe, expect, it } from "vitest";
import {
  canTransition, handoverCheck, ownTaskCheck, normalizeFiles, detectConflicts, conflictsFor, acceptanceCriteria, buildWorkOrder, isActive, isSha, TEAM_PROMPT,
} from "../src/modules/team/logic.js";
import { permissionArgs } from "../src/lib/codeChannelLogic.js";
import { tools } from "../src/modules/team/tools.js";
import { setWorkspaceAccess, workspaceAccess, codeChannelAccess } from "../src/modules/team/access.js";

describe("Zustandsübergänge", () => {
  it("erlaubt den normalen Ablauf", () => {
    expect(canTransition(null, "handed_over")).toBe(true);
    expect(canTransition("handed_over", "working")).toBe(true);
    expect(canTransition("working", "finished")).toBe(true);
    expect(canTransition("working", "released")).toBe(true);
    expect(canTransition("finished", "handed_over")).toBe(true);
    expect(canTransition("released", "working")).toBe(true);
  });
  it("sperrt Unsinn", () => {
    expect(canTransition(null, "finished")).toBe(false);
    expect(canTransition(null, "released")).toBe(false);
    expect(canTransition("finished", "released")).toBe(false);
    expect(canTransition("released", "finished")).toBe(false);
    expect(isActive("finished")).toBe(false);
    expect(isActive("working")).toBe(true);
  });
});

describe("Zuweisungs- und Rechteprüfung", () => {
  const me = { userId: "u1", isOwner: false, canWrite: true };
  it("Übergabe: eigene oder unzugewiesene offene Aufgabe", () => {
    expect(handoverCheck(me, { assigneeId: "u1", status: "todo" })).toEqual({ ok: true, workerId: "u1" });
    expect(handoverCheck(me, { assigneeId: null, status: "backlog" })).toEqual({ ok: true, workerId: "u1" });
  });
  it("Übergabe: fremde Aufgabe wird abgelehnt – auch für den Besitzer", () => {
    expect(handoverCheck(me, { assigneeId: "u2", status: "todo" }).ok).toBe(false);
    expect(handoverCheck({ ...me, isOwner: true }, { assigneeId: "u2", status: "todo" }).ok).toBe(false);
  });
  it("Übergabe: ohne Schreibrecht oder bei erledigter Aufgabe abgelehnt", () => {
    expect(handoverCheck({ ...me, canWrite: false }, { assigneeId: "u1", status: "todo" }).ok).toBe(false);
    expect(handoverCheck(me, { assigneeId: "u1", status: "done" }).ok).toBe(false);
    expect(handoverCheck(me, { assigneeId: "u1", status: "canceled" }).ok).toBe(false);
  });
  it("Claude-Werkzeuge: nur eigene Aufgaben", () => {
    expect(ownTaskCheck("u1", { assigneeId: "u1", status: "todo" }).ok).toBe(true);
    expect(ownTaskCheck("u1", { assigneeId: "u2", status: "todo" }).ok).toBe(false);
    expect(ownTaskCheck("u1", { assigneeId: null, status: "todo" }).ok).toBe(false);
    expect(ownTaskCheck("u1", { assigneeId: "u1", status: "canceled" }).ok).toBe(false);
  });
});

describe("Dateinamen", () => {
  it("normalisiert, dedupliziert und verwirft Gefährliches", () => {
    expect(normalizeFiles(["./src/a.ts", "src\\a.ts", "src/b.ts", "../etc/passwd", "/abs", ".git/config", "", 5, "NEXUS-UEBERGABE.md"])).toEqual(["src/a.ts", "src/b.ts"]);
    expect(normalizeFiles("x")).toEqual([]);
    expect(normalizeFiles(Array.from({ length: 900 }, (_, i) => `f${i}.ts`)).length).toBe(500);
  });
});

describe("Konflikterkennung", () => {
  const e = (userId: string, taskId: string, files: string[], state = "working") => ({ userId, taskId, taskKey: taskId.toUpperCase(), state, files });
  it("findet dieselbe Datei bei zwei Personen", () => {
    const c = detectConflicts([e("a", "t1", ["x.ts", "y.ts"]), e("b", "t2", ["y.ts", "z.ts"]), e("c", "t3", ["q.ts"])]);
    expect(c.files).toEqual([{ file: "y.ts", userIds: ["a", "b"], taskIds: ["t1", "t2"] }]);
    expect(c.sameTask).toEqual([]);
  });
  it("kein Konflikt bei derselben Person oder abgeschlossener Arbeit", () => {
    expect(detectConflicts([e("a", "t1", ["x.ts"]), e("a", "t2", ["x.ts"])]).files).toEqual([]);
    expect(detectConflicts([e("a", "t1", ["x.ts"]), e("b", "t2", ["x.ts"], "finished")]).files).toEqual([]);
    expect(detectConflicts([e("a", "t1", ["x.ts"]), e("b", "t2", ["x.ts"], "released")]).files).toEqual([]);
  });
  it("erkennt dieselbe Aufgabe bei zwei Personen und drei Beteiligte", () => {
    const c = detectConflicts([e("a", "t1", ["x"]), e("b", "t1", []), e("c", "t9", ["x"])]);
    expect(c.sameTask).toEqual([{ taskId: "t1", userIds: ["a", "b"] }]);
    expect(c.files[0].userIds).toEqual(["a", "c"]);
  });
  it("conflictsFor filtert auf die eigene Person", () => {
    const c = detectConflicts([e("a", "t1", ["x"]), e("b", "t2", ["x", "y"]), e("c", "t3", ["y"])]);
    expect(conflictsFor("a", c).files.map((f) => f.file)).toEqual(["x"]);
    expect(conflictsFor("c", c).files.map((f) => f.file)).toEqual(["y"]);
    expect(conflictsFor("zz", c).files).toEqual([]);
  });
  it("Ergebnis enthält nur Namen/IDs, keine Inhalte", () => {
    const c = detectConflicts([e("a", "t1", ["x"]), e("b", "t2", ["x"])]);
    expect(Object.keys(c.files[0]).sort()).toEqual(["file", "taskIds", "userIds"]);
  });
});

describe("Arbeitsauftrag", () => {
  it("zieht Akzeptanzkriterien aus Checklisten und Unteraufgaben", () => {
    expect(acceptanceCriteria("Text\n- [ ] Login geht\n- [x] Logout\n* [ ] Tests", [{ title: "Doku" }, { title: "Login geht" }])).toEqual(["Login geht", "Logout", "Tests", "Doku"]);
    expect(acceptanceCriteria("", [])).toEqual([]);
  });
  it("enthält Aufgabe, Branch, Übergabe-Hinweis und passt in eine Nachricht", () => {
    const t = buildWorkOrder({ key: "NX-7", title: "Login bauen", description: "x".repeat(9000), criteria: ["a", "b"], branch: "claude/anna", base: "main", note: "bitte schnell" });
    expect(t).toContain("NX-7");
    expect(t).toContain("claude/anna");
    expect(t).toContain("NEXUS-UEBERGABE.md");
    expect(t).toContain("- [ ] a");
    expect(t.length).toBeLessThanOrEqual(3900);
  });
  it("entfernt Tokens", () => {
    const tok = "github_pat_11ABCDEFG0abcdefghijkl_mnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ012345678";
    expect(buildWorkOrder({ key: "NX-1", title: "t", description: tok, criteria: [], branch: "b", base: "main" })).not.toContain("github_pat_11");
  });
  it("Prompt-Zusatz verlangt eigene Aufgaben und team_status", () => {
    expect(TEAM_PROMPT).toMatch(/nur an deinen eigenen/);
    expect(TEAM_PROMPT).toMatch(/team_status/);
  });
  it("Commit-Kennung", () => { expect(isSha("abc1234")).toBe(true); expect(isSha("xyz")).toBe(false); expect(isSha("abc123; rm")).toBe(false); });
});

describe("Claude-Werkzeuge", () => {
  it("vier Werkzeuge, keines braucht Freigabe, keines nimmt eine fremde Person als Parameter", () => {
    expect(tools.map((t) => t.name)).toEqual(["my_work_tasks", "team_status", "start_task_work", "finish_task_work"]);
    for (const t of tools) {
      expect(t.needsApproval).toBeFalsy();
      const keys = Object.keys(t.input_schema.properties);
      expect(keys.some((k) => /user|person|assignee|channel/i.test(k))).toBe(false);
    }
  });
});

describe("Code-Kanal-Anbindung", () => {
  it("permissionArgs ohne Zusatz bleibt unverändert, mit Zusatz erlaubt nur die genannten MCP-Werkzeuge", () => {
    expect(permissionArgs("fragen").args).toContain("Read,Glob,Grep");
    const a = permissionArgs("alles", ["mcp__nexuscode__team_status"]).args;
    expect(a[a.indexOf("--allowedTools") + 1]).toBe("Read,Glob,Grep,Edit,Write,Bash,mcp__nexuscode__team_status");
    expect(permissionArgs("aenderungen", ["mcp__nexuscode__x"]).args.join(" ")).toContain("Read,Glob,Grep,mcp__nexuscode__x");
  });
  it("Zugriff ist austauschbar, Standard = checkCodeAccess (nur Besitzer + NEXUS_LOCAL)", () => {
    expect(workspaceAccess()).toBe(codeChannelAccess);
    expect(codeChannelAccess.check({ userId: "m", ownerId: "o" }).ok).toBe(false);
    const orig = process.env.NEXUS_LOCAL;
    process.env.NEXUS_LOCAL = "1";
    expect(codeChannelAccess.check({ userId: "o", ownerId: "o" }).ok).toBe(true);
    expect(codeChannelAccess.check({ userId: "m", ownerId: "o" }).ok).toBe(false);
    if (orig === undefined) delete process.env.NEXUS_LOCAL; else process.env.NEXUS_LOCAL = orig;
    const custom = { check: () => ({ ok: true as const }), find: async () => null };
    setWorkspaceAccess(custom);
    expect(workspaceAccess()).toBe(custom);
    setWorkspaceAccess(null);
    expect(workspaceAccess()).toBe(codeChannelAccess);
  });
});
