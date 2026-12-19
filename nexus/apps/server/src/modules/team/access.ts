/**
 * Team-Arbeit – Zugriffsschicht auf die „Arbeitsumgebung“ einer Person (heute: ihr Code-Kanal).
 *
 * Heute gilt unverändert checkCodeAccess: nur der Server-Besitzer UND nur mit NEXUS_LOCAL=1 darf Claude mit Shell/Repo-Zugriff nutzen.
 * Mitglieder haben deshalb (noch) keinen eigenen Code-Kanal; ihr Arbeitsstand kann nur gemeldet werden (siehe service.report).
 * ERWEITERUNG Server-Betrieb: Eine andere Implementierung von `WorkspaceAccess` per `setWorkspaceAccess()` einhängen, die pro Mitglied
 * eine abgeschottete Umgebung (eigener Container/Benutzer, eigener Klon, eigenes Token) prüft und liefert. Die Team-Schicht ruft
 * ausschließlich diese Schnittstelle auf – nie direkt Klone anderer Personen. Dann müssen nur `check` und `find` ersetzt werden.
 */
import { sql } from "../../lib/db.js";
import { checkCodeAccess, type CodeAccess } from "../../lib/codeChannelLogic.js";

export type Workspace = { channelId: string; repo: string; base: string; work: string; channelName: string };

export interface WorkspaceAccess {
  /** Darf diese Person eine Claude-Arbeitsumgebung mit Repo-Zugriff nutzen? */
  check(o: { userId: string; ownerId: string | null | undefined }): CodeAccess;
  /** Die Arbeitsumgebung der Person in diesem Server (nur ihre eigene) oder null. */
  find(userId: string, guildId: string): Promise<Workspace | null>;
}

export const codeChannelAccess: WorkspaceAccess = {
  check: (o) => checkCodeAccess(o),
  async find(userId, guildId) {
    const [g] = await sql`SELECT owner_id FROM guilds WHERE id = ${guildId}`;
    if (!g || !this.check({ userId, ownerId: g.owner_id }).ok) return null;
    const [r] = await sql`SELECT cc.channel_id, cc.repo, cc.base_branch, cc.work_branch, c.name FROM code_channels cc JOIN channels c ON c.id = cc.channel_id
      WHERE c.guild_id = ${guildId} AND cc.configured_by = ${userId} ORDER BY cc.updated_at DESC LIMIT 1`;
    return r ? { channelId: r.channel_id, repo: r.repo, base: r.base_branch, work: r.work_branch, channelName: r.name } : null;
  },
};

let impl: WorkspaceAccess = codeChannelAccess;
export const workspaceAccess = () => impl;
export const setWorkspaceAccess = (a: WorkspaceAccess | null) => { impl = a ?? codeChannelAccess; };
