/** Reine Rechte-Logik für Calls, Bühnen und Moderation (ohne Datenbank, gut testbar). */
import { P, has } from "./perms.js";

export type VoiceChannelType = "voice" | "stage" | "dm" | "group_dm";
export const VOICE_TYPES: string[] = ["voice", "stage", "dm", "group_dm"];

/** Darf der Nutzer Teilnehmer fremd stummschalten oder entfernen? Nur in Server-Kanälen. */
export function canModerateVoice(perms: number, channelType: string): boolean {
  if (channelType === "dm" || channelType === "group_dm") return false;
  return has(perms, P.MODERATE_MEMBERS) || has(perms, P.MANAGE_CHANNELS);
}

/** Darf der Nutzer in einer Bühne Sprecher einladen/entfernen? */
export function canManageStage(perms: number, channelType: string): boolean {
  return channelType === "stage" && (has(perms, P.MANAGE_CHANNELS) || has(perms, P.MODERATE_MEMBERS));
}

/** Startrechte beim Beitritt: In Bühnen sprechen nur Moderatoren, Zuhörer dürfen nur zuhören. */
export function joinGrant(perms: number, channelType: string) {
  const speaker = channelType !== "stage" || canManageStage(perms, channelType);
  return { canPublish: has(perms, P.SPEAK) && speaker, canStream: has(perms, P.STREAM) && speaker, canModerate: canModerateVoice(perms, channelType), canManageStage: canManageStage(perms, channelType) };
}

/**
 * Darf `actor` das Ziel moderieren? Besitzer und Administratoren sind geschützt,
 * außer der Handelnde ist selbst Administrator.
 */
export function canModerateTarget(actorPerms: number, targetPerms: number, targetIsOwner: boolean, actorIsOwner: boolean): boolean {
  if (actorIsOwner) return true;
  if (targetIsOwner) return false;
  if (has(targetPerms, P.ADMINISTRATOR) && !has(actorPerms, P.ADMINISTRATOR)) return false;
  return true;
}

export type VoiceRole = "owner" | "admin" | "mod" | "member";
/** Rolle für die Teilnehmerliste: Besitzer, Administrator, Moderator (darf moderieren) oder Mitglied. */
export function voiceRole(perms: number, isOwner: boolean, channelType: string): VoiceRole {
  if (isOwner) return "owner";
  if (has(perms, P.ADMINISTRATOR)) return "admin";
  if (canModerateVoice(perms, channelType) || canManageStage(perms, channelType)) return "mod";
  return "member";
}
