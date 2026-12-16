// Gemeinsame Typen und Hilfen des Posteingangs.
import { t } from "../../i18n";

export type Security = "tls" | "starttls" | "none";
export interface Account {
  id: string; guild_id: string; label: string; email: string; from_name: string; mine: boolean;
  imap_host?: string; imap_port?: number; imap_security?: Security; smtp_host?: string; smtp_port?: number; smtp_security?: Security; username?: string;
  enabled: boolean; crm_link: boolean; share_mode: "none" | "all" | "role"; share_role_id: string | null; share_send: boolean; can_send: boolean;
  last_sync_at: string | null; last_status: string | null; last_error?: string | null; unread: number; owner_name?: string;
}
export interface ThreadItem {
  account_id: string; thread_id: string; message_id: string; last_at: string; n: number; unread: number; has_contact: boolean;
  subject: string; from_addr: string; from_name: string; snippet: string; direction: "in" | "out"; to_addrs: { name: string; address: string }[];
  attachment_count: number; contact_name: string | null; company_name: string | null; account_email: string; account_label: string;
}
export interface Attachment { id: string; filename: string; mime: string; size_bytes: number; inline: boolean; skipped: boolean }
export interface Msg {
  id: string; account_id: string; direction: "in" | "out"; subject: string; from_addr: string; from_name: string; to_addrs: { name: string; address: string }[]; cc_addrs: { name: string; address: string }[];
  sent_at: string; body_text: string; body_html: string | null; remote_images: number; is_read: boolean; truncated: boolean; attachments: Attachment[];
  contact_id: string | null; contact_name: string | null; company_name: string | null; task_id: string | null;
}
export interface Draft { id: string; account_id: string; reply_to_id: string | null; to_addrs: string[]; cc_addrs: string[]; subject: string; body: string; by_claude: boolean; updated_at: string }
export interface ThreadDetail { account: { id: string; label: string; email: string; mine: boolean; can_send: boolean }; messages: Msg[]; drafts: Draft[] }
export interface ComposeInit { account_id?: string; to: string[]; cc: string[]; subject: string; body: string; reply_to_id: string | null; forward_of: string | null; draft_id?: string | null; by_claude?: boolean }

export const senderOf = (m: { from_name?: string; from_addr: string }) => m.from_name || m.from_addr;
export const EMAIL_RE = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]+$/;
/** „a@b.de, Max <c@d.de>“ → Adressen (nur gültige). */
export function parseAddrs(s: string): { ok: string[]; bad: string[] } {
  const ok: string[] = [], bad: string[] = [];
  for (const part of s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const a = (/<([^<>]+)>/.exec(part)?.[1] ?? part).trim().toLowerCase();
    (EMAIL_RE.test(a) ? ok : bad).push(a);
  }
  return { ok: [...new Set(ok)], bad };
}

/** Typische Anbieter → Server-Voreinstellungen (nur Vorschlag, alles bleibt änderbar). */
export const PRESETS: { id: string; domains: string[]; name: string; imap: [string, number, Security]; smtp: [string, number, Security]; hint?: string }[] = [
  { id: "gmail", domains: ["gmail.com", "googlemail.com"], name: "Gmail", imap: ["imap.gmail.com", 993, "tls"], smtp: ["smtp.gmail.com", 465, "tls"], hint: "app" },
  { id: "outlook", domains: ["outlook.com", "hotmail.com", "live.com", "outlook.de", "hotmail.de"], name: "Outlook.com", imap: ["outlook.office365.com", 993, "tls"], smtp: ["smtp-mail.outlook.com", 587, "starttls"], hint: "app" },
  { id: "icloud", domains: ["icloud.com", "me.com"], name: "iCloud", imap: ["imap.mail.me.com", 993, "tls"], smtp: ["smtp.mail.me.com", 587, "starttls"], hint: "app" },
  { id: "gmx", domains: ["gmx.de", "gmx.net", "gmx.at", "gmx.ch"], name: "GMX", imap: ["imap.gmx.net", 993, "tls"], smtp: ["mail.gmx.net", 465, "tls"] },
  { id: "webde", domains: ["web.de"], name: "WEB.DE", imap: ["imap.web.de", 993, "tls"], smtp: ["smtp.web.de", 587, "starttls"] },
  { id: "ionos", domains: ["ionos.de", "1und1.de"], name: "IONOS", imap: ["imap.ionos.de", 993, "tls"], smtp: ["smtp.ionos.de", 587, "starttls"] },
  { id: "strato", domains: ["strato.de"], name: "STRATO", imap: ["imap.strato.de", 993, "tls"], smtp: ["smtp.strato.de", 465, "tls"] },
  { id: "tonline", domains: ["t-online.de"], name: "T-Online", imap: ["secureimap.t-online.de", 993, "tls"], smtp: ["securesmtp.t-online.de", 465, "tls"] },
  { id: "yahoo", domains: ["yahoo.com", "yahoo.de"], name: "Yahoo", imap: ["imap.mail.yahoo.com", 993, "tls"], smtp: ["smtp.mail.yahoo.com", 465, "tls"], hint: "app" },
];
export const presetFor = (email: string) => { const d = email.split("@")[1]?.toLowerCase(); return d ? PRESETS.find((p) => p.domains.includes(d)) : undefined; };

export const SEC_LABEL = (s: Security) => (s === "tls" ? t("mail.sec.tls") : s === "starttls" ? t("mail.sec.starttls") : t("mail.sec.none"));

const IMG_KEY = "nexus.mail.images";
export const trustedSenders = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(IMG_KEY) ?? "[]")); } catch { return new Set(); } };
export const trustSender = (addr: string) => { try { const s = trustedSenders(); s.add(addr.toLowerCase()); localStorage.setItem(IMG_KEY, JSON.stringify([...s].slice(-300))); } catch { /* ignore */ } };
export const mailFileUrl = (mid: string, aid: string) => `/api/mail/messages/${mid}/attachments/${aid}`;
