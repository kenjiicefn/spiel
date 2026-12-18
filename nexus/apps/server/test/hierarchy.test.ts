import { describe, it, expect } from "vitest";
import { topPosition, canManageRole, grantsOnlyOwn, planReorder } from "../src/lib/hierarchy.js";

const roles = [
  { id: "ev", position: 0, is_everyone: true },
  { id: "admin", position: 10 },
  { id: "mod", position: 5 },
  { id: "team", position: 3 },
  { id: "gast", position: 1 },
];

describe("Rollen-Hierarchie", () => {
  it("Besitzer hat unendliche Position", () => {
    expect(topPosition(true, [])).toBe(Infinity);
    expect(topPosition(false, [{ position: 3 }, { position: 5 }])).toBe(5);
    expect(topPosition(false, [])).toBe(0);
  });
  it("nur Rollen unter der eigenen höchsten", () => {
    expect(canManageRole(5, 3)).toBe(true);
    expect(canManageRole(5, 5)).toBe(false);
    expect(canManageRole(5, 10)).toBe(false);
    expect(canManageRole(0, 0)).toBe(false);
    expect(canManageRole(Infinity, 999)).toBe(true);
  });
  it("Rechte nur vergeben, die man selbst hat", () => {
    expect(grantsOnlyOwn(0b0110, 0b0000, 0b0100)).toBe(true);
    expect(grantsOnlyOwn(0b0110, 0b0000, 0b1000)).toBe(false);
    expect(grantsOnlyOwn(0b0110, 0b1000, 0b1010)).toBe(true); // vorhandenes Bit bleibt erlaubt
    expect(grantsOnlyOwn(0b0110, 0b1000, 0b0000)).toBe(true); // entfernen geht immer
  });
  it("Besitzer darf beliebig sortieren", () => {
    const r = planReorder(roles, ["gast", "team", "mod", "admin"], Infinity);
    expect(r.positions).toEqual({ gast: 4, team: 3, mod: 2, admin: 1 });
  });
  it("Moderator darf nur unter sich sortieren", () => {
    expect(planReorder(roles, ["admin", "mod", "gast", "team"], 5).positions).toEqual({ admin: 4, mod: 3, gast: 2, team: 1 });
    expect(planReorder(roles, ["admin", "team", "mod", "gast"], 5).error).toBeTruthy();
    expect(planReorder(roles, ["mod", "admin", "team", "gast"], 5).error).toBeTruthy();
  });
  it("lehnt unvollständige Listen ab", () => {
    expect(planReorder(roles, ["admin", "mod"], Infinity).error).toBeTruthy();
    expect(planReorder(roles, ["admin", "mod", "team", "team"], Infinity).error).toBeTruthy();
    expect(planReorder(roles, ["admin", "mod", "team", "ev"], Infinity).error).toBeTruthy();
  });
});
