import { describe, expect, it } from "vitest";
import { ALL, DEFAULT_EVERYONE, P } from "../src/lib/perms.js";
import { canManageStage, canModerateTarget, canModerateVoice, joinGrant } from "../src/lib/voicePerms.js";

describe("Voice-Rechte", () => {
  it("Normale Mitglieder moderieren nicht", () => {
    expect(canModerateVoice(DEFAULT_EVERYONE, "voice")).toBe(false);
    expect(canModerateVoice(DEFAULT_EVERYONE | P.MODERATE_MEMBERS, "voice")).toBe(true);
  });
  it("In Direktanrufen gibt es keine Moderation", () => {
    expect(canModerateVoice(ALL, "dm")).toBe(false);
    expect(canModerateVoice(ALL, "group_dm")).toBe(false);
  });
  it("Bühne: nur Moderatoren dürfen verwalten", () => {
    expect(canManageStage(DEFAULT_EVERYONE, "stage")).toBe(false);
    expect(canManageStage(DEFAULT_EVERYONE | P.MANAGE_CHANNELS, "stage")).toBe(true);
    expect(canManageStage(ALL, "voice")).toBe(false);
  });
  it("Beitritt: Zuhörer auf der Bühne publizieren nicht", () => {
    expect(joinGrant(DEFAULT_EVERYONE, "stage").canPublish).toBe(false);
    expect(joinGrant(DEFAULT_EVERYONE | P.MODERATE_MEMBERS, "stage").canPublish).toBe(true);
    expect(joinGrant(DEFAULT_EVERYONE, "voice").canPublish).toBe(true);
    expect(joinGrant(DEFAULT_EVERYONE & ~P.SPEAK, "voice").canPublish).toBe(false);
    expect(joinGrant(DEFAULT_EVERYONE & ~P.STREAM, "voice").canStream).toBe(false);
  });
  it("Besitzer und Administratoren sind geschützt", () => {
    const mod = DEFAULT_EVERYONE | P.MODERATE_MEMBERS;
    expect(canModerateTarget(mod, ALL, true, false)).toBe(false);
    expect(canModerateTarget(mod, DEFAULT_EVERYONE | P.ADMINISTRATOR, false, false)).toBe(false);
    expect(canModerateTarget(mod | P.ADMINISTRATOR, DEFAULT_EVERYONE | P.ADMINISTRATOR, false, false)).toBe(true);
    expect(canModerateTarget(mod, DEFAULT_EVERYONE, false, false)).toBe(true);
    expect(canModerateTarget(ALL, ALL, false, true)).toBe(true);
  });
});

import { voiceRole } from "../src/lib/voicePerms.js";
describe("Teilnehmerrollen", () => {
  it("ordnet Rollen zu", () => {
    expect(voiceRole(ALL, true, "voice")).toBe("owner");
    expect(voiceRole(DEFAULT_EVERYONE | P.ADMINISTRATOR, false, "voice")).toBe("admin");
    expect(voiceRole(DEFAULT_EVERYONE | P.MODERATE_MEMBERS, false, "voice")).toBe("mod");
    expect(voiceRole(DEFAULT_EVERYONE, false, "voice")).toBe("member");
    expect(voiceRole(DEFAULT_EVERYONE | P.MODERATE_MEMBERS, false, "dm")).toBe("member");
  });
});
