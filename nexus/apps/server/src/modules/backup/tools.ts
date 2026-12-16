import type { ToolDef } from "../../lib/tools.js";
import { bad } from "../../lib/access.js";
import { requireGuildOwner } from "./routes.js";
import { createBackup, getSettings, listBackups, effectiveDir } from "./service.js";
import { fmtBytes } from "./import.js";

const guildOf = (ctx: { guildId?: string }, i: any) => { const g = i?.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };

export const tools: ToolDef[] = [
  {
    name: "backup_create",
    description: "Erstellt jetzt eine vollständige Sicherung (.nexus-Datei) des Servers: Kanäle, Nachrichten, Aufgaben, CRM, Rechnungen, Kalender, Wiki, Datenbanken, Rollen, Einstellungen und Dateien – ohne Passwörter, Tokens und Konnektor-Zugangsdaten. Nur für den Server-Besitzer. Die Datei liegt im Sicherungsordner des Servers (Einstellungen → Sicherung).",
    input_schema: { type: "object", properties: { guild_id: { type: "string", description: "Server-ID (optional, Standard: aktueller Server)" } } },
    run: async (ctx, i) => {
      const gid = guildOf(ctx, i); await requireGuildOwner(ctx.userId, gid);
      const r = await createBackup(gid, ctx.userId, "manual");
      return { ok: true, datei: r.file, ordner: r.dir, groesse: fmtBytes(r.bytes), datensaetze: r.rows, dateien: r.files, sha256: r.sha256, dauer_ms: r.durationMs, hinweis: "Enthält keine Zugangsdaten; Konnektoren nach einem Import neu verbinden." };
    },
  },
  {
    name: "backup_status",
    description: "Zeigt den Stand der Sicherungen eines Servers: automatischer Zeitplan, letzte Sicherung, vorhandene Sicherungsdateien. Nur für den Server-Besitzer.",
    input_schema: { type: "object", properties: { guild_id: { type: "string", description: "Server-ID (optional)" } } },
    run: async (ctx, i) => {
      const gid = guildOf(ctx, i); await requireGuildOwner(ctx.userId, gid);
      const s = await getSettings(gid); const files = await listBackups(gid, effectiveDir(gid, s.dir));
      return { automatisch: s.enabled ? { haeufigkeit: s.frequency === "daily" ? "täglich" : "wöchentlich", uhrzeit: `${String(s.hour).padStart(2, "0")}:00`, aufbewahren: s.keep, naechster_lauf: s.nextRunAt } : "aus",
        letzte: { zeit: s.lastRunAt, status: s.lastStatus, fehler: s.lastError, datei: s.lastFile }, sicherungen: files.slice(0, 10).map((f) => ({ name: f.name, groesse: fmtBytes(f.bytes), zeit: f.at, art: f.kind })) };
    },
  },
];
