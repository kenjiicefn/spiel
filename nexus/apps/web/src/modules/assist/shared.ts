// Gemeinsame Typen und API-Helfer der Claude-Schnellaktionen.
import { api } from "../../api";

export type PreviewKind = "text" | "mail" | "document" | "task" | "tasks" | "task_update" | "plan";
export interface CatalogAction { id: string; module: string; label: string; description: string; kind: PreviewKind; apply: boolean; applyLabel: string; ref: { all?: string[]; anyOf?: string[] } }
export interface Catalog { available: boolean; reason: "no_permission" | "claude_disabled" | "no_abo" | null; reasonText: string | null; actions: CatalogAction[] }
export interface AssistItem { action: string; ref?: Record<string, string>; params?: Record<string, string> }
export interface Job {
  id: string; action: string; state: "running" | "ready" | "error" | "applied" | "discarded"; error?: string; title: string; sources: string[];
  kind: PreviewKind; preview?: any; apply: { label: string; needs: "mail_account" | "channel" | null } | null;
  defaults: { to: string[]; account_id: string | null; channel_id: string | null; task_title?: string; doc_kind?: "quote" | "invoice" };
  result?: { message: string; link?: { module: string; id?: string; account_id?: string; thread_id?: string; channel_id?: string }; count?: number };
}
export interface ApplyOptions { accounts?: { id: string; label: string; email: string }[]; channels?: { id: string; name: string }[] }

/** Aktionen, die vor dem Start eine kurze Auswahl brauchen. */
export const NEEDS_OPTIONS = new Set(["crm.invoice_draft", "mail.reply", "report.weekly"]);

const cache = new Map<string, { at: number; p: Promise<Catalog> }>();
export function loadCatalog(gid: string, force = false): Promise<Catalog> {
  const hit = cache.get(gid);
  if (hit && !force && Date.now() - hit.at < 60_000) return hit.p;
  const p = api<Catalog>(`/guilds/${gid}/assist/actions`);
  cache.set(gid, { at: Date.now(), p });
  p.catch(() => cache.delete(gid));
  return p;
}
export const startJob = (gid: string, item: AssistItem) => api<Job>(`/guilds/${gid}/assist/run`, { body: { action: item.action, ref: item.ref ?? {}, params: item.params ?? {} } });
export const getJob = (id: string) => api<Job>(`/assist/jobs/${id}`);
export const getOptions = (id: string) => api<ApplyOptions>(`/assist/jobs/${id}/options`);
export const applyJob = (id: string, data: unknown, options: { account_id?: string; channel_id?: string }) => api<Job>(`/assist/jobs/${id}/apply`, { body: { data, options } });
export const discardJob = (id: string) => api(`/assist/jobs/${id}`, { method: "DELETE" }).catch(() => {});

/** Text einer Vorschau für „Kopieren“. */
export function plainText(kind: PreviewKind, d: any): string {
  if (!d) return "";
  switch (kind) {
    case "text": return d.text ?? "";
    case "mail": return `${d.subject ? d.subject + "\n\n" : ""}${d.body ?? ""}`;
    case "document": return `${d.subject ?? ""}\n\n${d.intro_text ?? ""}\n\n${(d.items ?? []).map((i: any) => `- ${i.quantity} ${i.unit} ${i.title}: ${(i.unit_price_cents / 100).toFixed(2)} EUR`).join("\n")}\n\n${d.outro_text ?? ""}`;
    case "task": case "task_update": return `${d.title}\n\n${d.description ?? ""}`;
    case "tasks": return (d.tasks ?? []).map((x: any) => `- ${x.title}${x.due_date ? ` (${x.due_date})` : ""}`).join("\n");
    case "plan": return `${d.summary ?? ""}\n\n${(d.items ?? []).map((x: any) => `${x.due_date}  ${x.key ?? ""} ${x.title ?? x.task_id}`).join("\n")}`;
  }
}
