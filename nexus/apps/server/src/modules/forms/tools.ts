/** Claude-Werkzeuge für Formulare und Kundenportal. Laufen mit den Rechten von ctx.userId; öffentlich wirksame Aktionen brauchen Freigabe. */
import type { ToolCtx, ToolDef } from "../../lib/tools.js";
import { sql } from "../../lib/db.js";
import { bad } from "../../lib/access.js";
import * as svc from "./service.js";
import * as portal from "./portalService.js";
import { config } from "../../lib/config.js";
import { contactName } from "../crm/util.js";

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });
const gidOf = (ctx: ToolCtx, i: any) => { const g = i.guild_id ?? ctx.guildId; if (!g) throw bad("guild_id fehlt"); return g as string; };
const G = { guild_id: str("Server-ID (optional, Standard: aktueller Server)") };
const full = (path: string) => `${config.publicUrl.replace(/\/$/, "")}${path}`;

const fieldSchema = {
  type: "array", description: "Felder des Formulars (Standard: Name, E-Mail, Telefon, Nachricht)",
  items: { type: "object", properties: {
    label: str("Beschriftung"), type: str("text | textarea | email | phone | number | date | select | checkbox"), required: { type: "boolean", description: "Pflichtfeld" },
    options: { type: "array", items: { type: "string" }, description: "Auswahlmöglichkeiten (nur type select)" },
    map: str("Zuordnung im CRM: name | first_name | last_name | email | phone | company | message (optional)"),
  }, required: ["label"] },
};
const formOut = (f: any) => ({ id: f.id, name: f.name, link: full(f.path), aktiv: f.enabled, aktion: f.action, felder: f.fields.map((x: any) => `${x.label}${x.required ? "*" : ""} (${x.type})`), dateien: f.allow_upload ? `bis ${f.max_files} Dateien à ${f.max_upload_mb} MB` : "nein", antworten: f.submissions, neu: f.new_submissions });

export const tools: ToolDef[] = [
  {
    name: "create_form",
    description: "Legt ein öffentliches Formular an (Link /f/<kurzname>, ohne Anmeldung nutzbar). Eingänge werden je nach action zu Lead (Kontakt + Deal im CRM), Aufgabe oder Chat-Nachricht; das Team wird benachrichtigt. Spamschutz (Honeypot, Zeitprüfung, Limits) ist automatisch aktiv. Liefert den öffentlichen Link.",
    input_schema: { type: "object", properties: {
      name: str("Name des Formulars (intern und Standardtitel)"), title: str("Überschrift auf der Seite (optional)"), description: str("Einleitungstext (optional)"), thank_you: str("Danke-Text nach dem Absenden (optional)"),
      fields: fieldSchema, action: str("lead (Standard) | task | message"), channel: str("Kanalname oder -ID, nur bei action=message"), project: str("Projektname oder -ID, nur bei action=task (optional)"),
      allow_upload: { type: "boolean", description: "Datei-Upload erlauben (max. 5 Dateien, je bis 10 MB)" }, max_upload_mb: num("Max. MB je Datei (1–10, Standard 5)"), max_files: num("Max. Dateien (0–5, Standard 3)"), slug: str("Link-Name (optional, a–z, 0–9, -)"), ...G,
    }, required: ["name"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const cfg: Record<string, string> = {};
      if (i.channel) { const [c] = await sql`SELECT id FROM channels WHERE guild_id = ${gid} AND type IN ('text','announcement','forum') AND (id = ${i.channel} OR lower(name) = lower(${String(i.channel).replace(/^#/, "")})) LIMIT 1`; if (!c) throw bad(`Kanal „${i.channel}“ nicht gefunden`); cfg.channel_id = c.id; }
      if (i.project) { const [p] = await sql`SELECT id FROM projects WHERE guild_id = ${gid} AND (id = ${i.project} OR lower(name) = lower(${i.project})) LIMIT 1`; if (!p) throw bad(`Projekt „${i.project}“ nicht gefunden`); cfg.project_id = p.id; }
      const f = await svc.createForm(ctx.userId, gid, {
        name: i.name, title: i.title, description: i.description, thank_you: i.thank_you, fields: i.fields, action: ["lead", "task", "message"].includes(i.action) ? i.action : "lead", action_config: cfg,
        allow_upload: !!i.allow_upload, max_upload_mb: i.max_upload_mb ? Math.round(Number(i.max_upload_mb)) : undefined, max_files: i.max_files != null ? Math.round(Number(i.max_files)) : undefined, slug: i.slug || undefined,
      });
      return { ...formOut({ ...f, submissions: 0, new_submissions: 0 }), hinweis: "Formular ist online. Bearbeiten im Modul „Formulare & Portal“." };
    },
  },
  {
    name: "list_forms",
    description: "Listet die öffentlichen Formulare mit Link, Aktion und Zahl der Antworten.",
    input_schema: { type: "object", properties: { ...G } },
    run: async (ctx, i) => (await svc.listForms(ctx.userId, gidOf(ctx, i))).map(formOut),
  },
  {
    name: "list_form_submissions",
    description: "Zeigt die letzten Antworten eines Formulars (Name oder Link-Name angeben).",
    input_schema: { type: "object", properties: { form: str("Formularname, Link-Name oder ID"), only_new: { type: "boolean", description: "Nur ungelesene" }, limit: num("max. 50 (Standard 20)"), ...G }, required: ["form"] },
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const f = await svc.findForm(gid, String(i.form));
      const rows = await svc.listSubmissions(ctx.userId, gid, f.id, { status: i.only_new ? "new" : undefined, limit: Math.min(Number(i.limit) || 20, 50) });
      return rows.map((r) => ({ id: r.id, am: r.created_at, status: r.status, antworten: Object.fromEntries(f.fields.map((x: any) => [x.label, r.data[x.key]]).filter(([, v]) => v !== undefined && v !== "")), dateien: (r.files as any[]).map((x) => x.name), crm: r.result }));
    },
  },
  {
    name: "create_portal_link",
    description: "Erzeugt einen Magic-Link für das Kundenportal (/portal/<token>): der Kunde sieht dort seine Angebote (annehmen/ablehnen), Rechnungen (PDF), freigegebene Dateien und kann dem Team schreiben. Der Link gilt einmalig und läuft ab (Standard 7 Tage); er wird nur jetzt angezeigt. Kunde = Kontakt oder Firma aus dem CRM.",
    input_schema: { type: "object", properties: { customer: str("Name oder E-Mail des Kontakts bzw. Name der Firma"), scope: str("contact (nur dieser Kontakt, Standard) | company (alle Belege der Firma)"), days: num("Gültigkeit in Tagen (1–30, Standard 7)"), ...G }, required: ["customer"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const n = String(i.customer).trim();
      const like = "%" + n.replace(/[\\%_]/g, "\\$&") + "%";
      let body: Record<string, string> | null = null;
      if (i.scope === "company") { const [c] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND (id = ${n} OR name ILIKE ${like}) ORDER BY (lower(name) = lower(${n})) DESC LIMIT 1`; if (c) body = { company_id: c.id, scope: "company" }; }
      else {
        const [c] = await sql`SELECT id FROM crm_contacts WHERE guild_id = ${gid} AND (id = ${n} OR lower(email) = lower(${n}) OR (first_name || ' ' || last_name) ILIKE ${like}) ORDER BY (lower(email) = lower(${n})) DESC LIMIT 1`;
        if (c) body = { contact_id: c.id, scope: "contact" };
        else { const [co] = await sql`SELECT id FROM crm_companies WHERE guild_id = ${gid} AND name ILIKE ${like} ORDER BY (lower(name) = lower(${n})) DESC LIMIT 1`; if (co) body = { company_id: co.id, scope: "company" }; }
      }
      if (!body) throw bad(`Kunde „${n}“ nicht im CRM gefunden`);
      const a = await portal.createAccess(ctx.userId, gid, body);
      const l = await portal.createLink(ctx.userId, gid, a.id, { days: i.days ? Number(i.days) : undefined });
      return { kunde: a.label || a.contact_name || a.company_name, link: l.url, gueltig_bis: l.expires_at, hinweis: "Der Link ist einmalig einlösbar und wird nur jetzt angezeigt. Bitte dem Kunden sicher zusenden (z. B. per E-Mail)." };
    },
  },
  {
    name: "share_file_with_portal_customer",
    description: "Gibt eine Datei aus dem Laufwerk im Kundenportal eines Kunden frei (der Kunde kann sie dort herunterladen). Der Kunde braucht einen Portal-Zugang (create_portal_link legt ihn an).",
    input_schema: { type: "object", properties: { customer: str("Name oder E-Mail des Kunden (wie im Portal-Zugang)"), file: str("Datei-ID oder genauer Dateiname im Laufwerk"), ...G }, required: ["customer", "file"] },
    needsApproval: true,
    run: async (ctx, i) => {
      const gid = gidOf(ctx, i);
      const n = String(i.customer).trim();
      const like = "%" + n.replace(/[\\%_]/g, "\\$&") + "%";
      const [a] = await sql`SELECT a.id FROM portal_access a LEFT JOIN crm_contacts c ON c.id = a.contact_id LEFT JOIN crm_companies co ON co.id = a.company_id
        WHERE a.guild_id = ${gid} AND (a.id = ${n} OR a.label ILIKE ${like} OR lower(c.email) = lower(${n}) OR co.name ILIKE ${like}) LIMIT 1`;
      if (!a) throw bad(`Kein Portal-Zugang für „${n}“ – erst create_portal_link nutzen`);
      const [f] = await sql`SELECT id, name FROM files WHERE guild_id = ${gid} AND complete AND deleted_at IS NULL AND channel_id IS NULL AND (id = ${i.file} OR name = ${i.file}) ORDER BY version DESC LIMIT 1`;
      if (!f) throw bad(`Datei „${i.file}“ nicht gefunden`);
      await portal.shareFiles(ctx.userId, gid, a.id, { file_ids: [f.id] });
      return { geteilt: f.name };
    },
  },
];
void contactName;
