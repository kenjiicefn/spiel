// Gemeinsame Typen und Helfer für „Formulare & Portal“.
import { t, fmtDateTime, fmtDate, fmtRelative } from "../../i18n";
import { BASE } from "../../api";
import { toast } from "../../components/ui";
import { playUi } from "../../design/sounds";

export type FieldType = "text" | "textarea" | "email" | "phone" | "number" | "date" | "select" | "checkbox";
export type FieldMap = "" | "name" | "first_name" | "last_name" | "email" | "phone" | "company" | "message";
export type FormField = { key: string; label: string; type: FieldType; required: boolean; options?: string[]; placeholder?: string; max_length?: number; map?: FieldMap };
export type FormAction = "lead" | "task" | "message";
export type Form = {
  id: string; slug: string; path: string; name: string; title: string; description: string; submit_label: string; thank_you: string; fields: FormField[];
  action: FormAction; action_config: { pipeline_id?: string; project_id?: string; assignee_id?: string; channel_id?: string; owner_id?: string };
  allow_upload: boolean; max_upload_mb: number; max_files: number; notify_user_ids: string[]; enabled: boolean; min_seconds: number; daily_cap: number;
  submissions?: number; new_submissions?: number; last_submission_at?: string | null;
};
export type Submission = { id: string; form_id: string; data: Record<string, string | boolean>; files: { id: string; name: string; size: number; mime: string }[]; status: "new" | "handled"; result: Record<string, string>; created_at: string };
export type Customer = {
  id: string; scope: "contact" | "company"; contact_id: string | null; company_id: string | null; label: string; enabled: boolean; created_at: string; last_seen_at: string | null;
  contact_name: string | null; contact_email: string; company_name: string | null; files?: number; unread?: number; messages?: number; link_expires_at?: string | null; sessions?: number;
};

export const FIELD_TYPES: { value: FieldType; label: () => string }[] = [
  { value: "text", label: () => t("forms.typ_text") }, { value: "textarea", label: () => t("forms.typ_textarea") }, { value: "email", label: () => t("forms.typ_email") },
  { value: "phone", label: () => t("forms.typ_phone") }, { value: "number", label: () => t("forms.typ_number") }, { value: "date", label: () => t("forms.typ_date") },
  { value: "select", label: () => t("forms.typ_select") }, { value: "checkbox", label: () => t("forms.typ_checkbox") },
];
export const FIELD_MAPS: { value: FieldMap; label: () => string }[] = [
  { value: "", label: () => t("forms.map_none") }, { value: "name", label: () => t("forms.map_name") }, { value: "first_name", label: () => t("forms.map_first") }, { value: "last_name", label: () => t("forms.map_last") },
  { value: "email", label: () => t("forms.map_email") }, { value: "phone", label: () => t("forms.map_phone") }, { value: "company", label: () => t("forms.map_company") }, { value: "message", label: () => t("forms.map_message") },
];

/** Öffentliche Adresse (Desktop-App: konfigurierte Server-URL, sonst die aktuelle Herkunft). */
export const publicUrl = (path: string) => `${(BASE || window.location.origin).replace(/\/$/, "")}${path}`;
export async function copyText(text: string, okMsg?: string) {
  try { await navigator.clipboard.writeText(text); playUi("success"); toast(okMsg ?? t("forms.kopiert"), { kind: "success" }); }
  catch { toast(t("forms.kopieren_fehlgeschlagen"), { kind: "error" }); }
}
export const rel = (iso: string | null | undefined) => (iso ? fmtRelative(iso) : "");
export const blankField = (type: FieldType = "text"): FormField => ({ key: "", label: "", type, required: false, ...(type === "select" ? { options: [""] } : {}) });

export const TEMPLATES: { id: string; icon: string; name: () => string; text: () => string; action: FormAction; fields: () => FormField[] }[] = [
  { id: "contact", icon: "mail", name: () => t("forms.vorlage_kontakt"), text: () => t("forms.vorlage_kontakt_text"), action: "lead", fields: () => [
    { key: "name", label: t("forms.f_name"), type: "text", required: true, map: "name" }, { key: "email", label: t("forms.f_email"), type: "email", required: true, map: "email" },
    { key: "phone", label: t("forms.f_phone"), type: "phone", required: false, map: "phone" }, { key: "message", label: t("forms.f_message"), type: "textarea", required: true, map: "message" }] },
  { id: "support", icon: "life", name: () => t("forms.vorlage_support"), text: () => t("forms.vorlage_support_text"), action: "task", fields: () => [
    { key: "name", label: t("forms.f_name"), type: "text", required: true, map: "name" }, { key: "email", label: t("forms.f_email"), type: "email", required: true, map: "email" },
    { key: "topic", label: t("forms.f_topic"), type: "select", required: true, options: [t("forms.f_topic_a"), t("forms.f_topic_b"), t("forms.f_topic_c")] }, { key: "message", label: t("forms.f_problem"), type: "textarea", required: true, map: "message" }] },
  { id: "feedback", icon: "star", name: () => t("forms.vorlage_feedback"), text: () => t("forms.vorlage_feedback_text"), action: "message", fields: () => [
    { key: "name", label: t("forms.f_name_opt"), type: "text", required: false, map: "name" }, { key: "message", label: t("forms.f_feedback"), type: "textarea", required: true, map: "message" }] },
];
