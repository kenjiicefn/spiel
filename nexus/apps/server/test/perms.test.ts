import { describe, expect, it } from "vitest";
import { ALL, DEFAULT_EVERYONE, P, computePermissions, has } from "../src/lib/perms.js";

const base = { userId: "u1", ownerId: "owner", everyoneRoleId: "g1", everyonePerms: DEFAULT_EVERYONE, memberRoles: [] as { id: string; permissions: number }[] };

describe("computePermissions", () => {
  it("Besitzer hat alle Rechte", () => {
    expect(computePermissions({ ...base, userId: "owner" })).toBe(ALL);
  });
  it("Administrator-Rolle ignoriert Kanal-Verbote", () => {
    const p = computePermissions({ ...base, memberRoles: [{ id: "admin", permissions: P.ADMINISTRATOR }], overrides: [{ target_id: "g1", allow: 0, deny: P.VIEW_CHANNEL }] });
    expect(p).toBe(ALL);
  });
  it("Rollen addieren sich zur Basis", () => {
    const p = computePermissions({ ...base, memberRoles: [{ id: "mod", permissions: P.KICK_MEMBERS }] });
    expect(has(p, P.KICK_MEMBERS)).toBe(true);
    expect(has(p, P.BAN_MEMBERS)).toBe(false);
  });
  it("privater Kanal: @everyone verboten, Rolle erlaubt", () => {
    const overrides = [{ target_id: "g1", allow: 0, deny: P.VIEW_CHANNEL }, { target_id: "team", allow: P.VIEW_CHANNEL, deny: 0 }];
    expect(has(computePermissions({ ...base, overrides }), P.VIEW_CHANNEL)).toBe(false);
    expect(has(computePermissions({ ...base, overrides, memberRoles: [{ id: "team", permissions: 0 }] }), P.VIEW_CHANNEL)).toBe(true);
  });
  it("Mitglieds-Override gewinnt gegen Rollen-Override", () => {
    const overrides = [{ target_id: "team", allow: P.SEND_MESSAGES, deny: 0 }, { target_id: "u1", allow: 0, deny: P.SEND_MESSAGES }];
    const p = computePermissions({ ...base, memberRoles: [{ id: "team", permissions: 0 }], overrides });
    expect(has(p, P.SEND_MESSAGES)).toBe(false);
  });
  it("Rollen-Verbot schlägt @everyone-Erlaubnis", () => {
    const overrides = [{ target_id: "g1", allow: P.ATTACH_FILES, deny: 0 }, { target_id: "gast", allow: 0, deny: P.ATTACH_FILES }];
    expect(has(computePermissions({ ...base, memberRoles: [{ id: "gast", permissions: 0 }], overrides }), P.ATTACH_FILES)).toBe(false);
  });
  it("Timeout: nur noch lesen", () => {
    expect(computePermissions({ ...base, timedOut: true })).toBe(P.VIEW_CHANNEL);
  });
});
