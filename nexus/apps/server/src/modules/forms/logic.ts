/** Reine Logik für Formulare und Kundenportal (ohne Datenbank): Felder, Validierung, Spamschutz, Uploads, Tokens. Gut testbar. */
import crypto from "node:crypto";

// ------------------------------------------------------------------ Texte der öffentlichen Seiten (de/en)
export type Lang = "de" | "en";
export const pickLang = (header: unknown): Lang => (/^\s*en/i.test(String(header ?? "")) ? "en" : "de");

const MSG = {
  de: {
    required: "„{label}“ ist ein Pflichtfeld.", too_long: "„{label}“ ist zu lang (max. {max} Zeichen).", email: "„{label}“ muss eine gültige E-Mail-Adresse sein.",
    number: "„{label}“ muss eine Zahl sein.", date: "„{label}“ muss ein Datum sein.", select: "Ungültige Auswahl bei „{label}“.", checkbox: "„{label}“ muss bestätigt werden.",
    phone: "„{label}“ muss eine gültige Telefonnummer sein.", empty: "Bitte fülle das Formular aus.",
    fast: "Das ging sehr schnell. Bitte warte einen Moment und sende noch einmal ab.", expired: "Das Formular war zu lange geöffnet. Bitte lade die Seite neu und sende noch einmal ab.",
    limit: "Zu viele Anfragen. Bitte versuche es später noch einmal.", closed: "Dieses Formular nimmt gerade keine Antworten an.",
    file_type: "Dateityp von „{name}“ ist nicht erlaubt.", file_big: "„{name}“ ist zu groß (max. {mb} MB).", file_count: "Es sind höchstens {n} Dateien erlaubt.", file_bad: "„{name}“ konnte nicht gelesen werden oder ist beschädigt.",
    send: "Absenden", thanks: "Vielen Dank! Wir haben deine Nachricht erhalten.", sent: "Gesendet", not_found: "Nicht gefunden", not_found_text: "Der Link ist ungültig oder das Formular ist nicht mehr aktiv.",
    files: "Dateien anhängen (optional)", files_hint: "Max. {n} Dateien, je bis {mb} MB. Erlaubt: {types}.", hp: "Bitte leer lassen", footer: "Bereitgestellt mit Nexus", sending: "Wird gesendet …", choose: "Bitte wählen", error: "Etwas ist schiefgelaufen. Bitte versuche es noch einmal.",
    js_files: "Zum Hochladen von Dateien wird JavaScript benötigt.",
  },
  en: {
    required: "“{label}” is required.", too_long: "“{label}” is too long (max. {max} characters).", email: "“{label}” must be a valid email address.",
    number: "“{label}” must be a number.", date: "“{label}” must be a date.", select: "Invalid choice for “{label}”.", checkbox: "“{label}” must be confirmed.",
    phone: "“{label}” must be a valid phone number.", empty: "Please fill in the form.",
    fast: "That was very fast. Please wait a moment and submit again.", expired: "The form was open for too long. Please reload the page and submit again.",
    limit: "Too many requests. Please try again later.", closed: "This form is not accepting responses right now.",
    file_type: "The file type of “{name}” is not allowed.", file_big: "“{name}” is too large (max. {mb} MB).", file_count: "At most {n} files are allowed.", file_bad: "“{name}” could not be read or is damaged.",
    send: "Submit", thanks: "Thank you! We have received your message.", sent: "Sent", not_found: "Not found", not_found_text: "The link is invalid or the form is no longer active.",
    files: "Attach files (optional)", files_hint: "Up to {n} files, each up to {mb} MB. Allowed: {types}.", hp: "Please leave empty", footer: "Powered by Nexus", sending: "Sending …", choose: "Please choose", error: "Something went wrong. Please try again.",
    js_files: "JavaScript is required to upload files.",
  },
} as const;
export type MsgKey = keyof (typeof MSG)["de"];
export function msg(lang: Lang, key: MsgKey, params: Record<string, string | number> = {}): string {
  return (MSG[lang][key] ?? MSG.de[key]).replace(/\{(\w+)\}/g, (_, k) => String(params[k] ?? ""));
}

// ------------------------------------------------------------------ Felder
export const FIELD_TYPES = ["text", "textarea", "email", "phone", "number", "date", "select", "checkbox"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];
export const FIELD_MAPS = ["", "name", "first_name", "last_name", "email", "phone", "company", "message"] as const;
export type FieldMap = (typeof FIELD_MAPS)[number];
export interface FormField {
  key: string; label: string; type: FieldType; required: boolean; options?: string[]; placeholder?: string; max_length?: number; map?: FieldMap;
}
export const MAX_FIELDS = 30;

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

export function slugify(input: string): string {
  return input.toLowerCase().normalize("NFKD").replace(/ß/g, "ss").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,59}$/;
/** Zufälliger Zusatz für eindeutige Kennungen. */
export const randomSuffix = (n = 4) => crypto.randomBytes(8).toString("hex").slice(0, n);
export function makeSlug(name: string, taken: (s: string) => boolean = () => false): string {
  const base = slugify(name) || "formular";
  const padded = base.length < 3 ? base + "-form" : base;
  let s = padded;
  for (let i = 0; i < 20 && taken(s); i++) s = `${padded.slice(0, 54)}-${randomSuffix(4)}`;
  return s;
}

/** Bringt (evtl. fremde) Felddefinitionen in einen gültigen Zustand. Wirft nie; verwirft Unbrauchbares. */
export function normalizeFields(raw: unknown): FormField[] {
  if (!Array.isArray(raw)) return [];
  const out: FormField[] = [];
  const used = new Set<string>();
  for (const r of raw.slice(0, MAX_FIELDS)) {
    if (!r || typeof r !== "object") continue;
    const label = clip((r as any).label, 120);
    if (!label) continue;
    const type: FieldType = (FIELD_TYPES as readonly string[]).includes((r as any).type) ? (r as any).type : "text";
    let key = clip((r as any).key, 31).toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (!/^[a-z][a-z0-9_]{0,30}$/.test(key)) key = "f_" + (slugify(label).replace(/-/g, "_").slice(0, 20) || "feld");
    let k = key, n = 2;
    while (used.has(k)) k = `${key.slice(0, 27)}_${n++}`;
    used.add(k);
    const f: FormField = { key: k, label, type, required: !!(r as any).required };
    if (type === "select") {
      const opts = Array.isArray((r as any).options) ? (r as any).options.map((o: unknown) => clip(o, 100)).filter(Boolean) : [];
      f.options = [...new Set<string>(opts)].slice(0, 30);
      if (!f.options.length) continue;
    }
    const ph = clip((r as any).placeholder, 120); if (ph) f.placeholder = ph;
    const ml = Number((r as any).max_length);
    if (Number.isInteger(ml) && ml >= 1 && ml <= 5000 && (type === "text" || type === "textarea")) f.max_length = ml;
    let map = (FIELD_MAPS as readonly string[]).includes((r as any).map) ? ((r as any).map as FieldMap) : "";
    if (!map && type === "email") map = "email";
    if (!map && type === "phone") map = "phone";
    if (type === "checkbox" || type === "number" || type === "date") map = "";
    if (map) f.map = map;
    out.push(f);
  }
  return out;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+()\d][\d\s()./+-]{3,30}$/;
export type Values = Record<string, string | boolean>;

/** Prüft die Eingaben gegen die Felder. Unbekannte Schlüssel werden verworfen. Fehler je Feldschlüssel. */
export function validateSubmission(fields: FormField[], input: Record<string, unknown>, lang: Lang = "de"): { values: Values; errors: Record<string, string> } {
  const values: Values = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const raw = input[f.key];
    const p = { label: f.label };
    if (f.type === "checkbox") {
      const on = raw === true || raw === "on" || raw === "true" || raw === "1";
      values[f.key] = on;
      if (f.required && !on) errors[f.key] = msg(lang, "checkbox", p);
      continue;
    }
    const v = (Array.isArray(raw) ? String(raw[0] ?? "") : typeof raw === "string" || typeof raw === "number" ? String(raw) : "").replace(/\r\n/g, "\n").trim();
    if (!v) { if (f.required) errors[f.key] = msg(lang, "required", p); continue; }
    const max = f.max_length ?? (f.type === "textarea" ? 5000 : 500);
    if (v.length > max) { errors[f.key] = msg(lang, "too_long", { ...p, max }); continue; }
    if (f.type === "email" && !EMAIL_RE.test(v)) { errors[f.key] = msg(lang, "email", p); continue; }
    if (f.type === "phone" && !PHONE_RE.test(v)) { errors[f.key] = msg(lang, "phone", p); continue; }
    if (f.type === "number" && !Number.isFinite(Number(v.replace(",", ".")))) { errors[f.key] = msg(lang, "number", p); continue; }
    if (f.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)))) { errors[f.key] = msg(lang, "date", p); continue; }
    if (f.type === "select" && !(f.options ?? []).includes(v)) { errors[f.key] = msg(lang, "select", p); continue; }
    values[f.key] = v;
  }
  return { values, errors };
}
/** Hat die Person überhaupt etwas ausgefüllt? (Checkboxen zählen nur, wenn angehakt.) */
export const hasAnyAnswer = (values: Values) => Object.values(values).some((v) => v === true || (typeof v === "string" && v !== ""));

export function answerLines(fields: FormField[], values: Values): string[] {
  return fields.filter((f) => values[f.key] !== undefined && values[f.key] !== "").map((f) => `${f.label}: ${values[f.key] === true ? "Ja" : values[f.key] === false ? "Nein" : values[f.key]}`);
}

/** Ordnet die Antworten den CRM-Feldern zu (Name, E-Mail …). */
export function mapAnswers(fields: FormField[], values: Values) {
  const o: { first_name: string; last_name: string; name: string; email: string; phone: string; company: string; message: string } = { first_name: "", last_name: "", name: "", email: "", phone: "", company: "", message: "" };
  for (const f of fields) {
    const v = values[f.key];
    if (!f.map || typeof v !== "string" || !v) continue;
    if (f.map === "message") o.message = o.message ? `${o.message}\n${v}` : v;
    else if (!o[f.map]) o[f.map] = v;
  }
  return o;
}

// ------------------------------------------------------------------ Spamschutz
/** Zeit-Token: bindet den Seitenaufruf an Zeitpunkt + Formular; mindestens `minSeconds` bis zum Absenden, höchstens 24 h. */
export function makeTimeToken(slug: string, secret: string, now = Date.now()): string {
  const ts = Math.floor(now / 1000);
  const mac = crypto.createHmac("sha256", secret).update(`form:${slug}:${ts}`).digest("base64url").slice(0, 22);
  return `${ts}.${mac}`;
}
export type TimeCheck = "ok" | "too_fast" | "expired" | "invalid";
export function checkTimeToken(slug: string, token: unknown, secret: string, minSeconds: number, now = Date.now()): TimeCheck {
  if (typeof token !== "string") return "invalid";
  const m = /^(\d{9,12})\.([A-Za-z0-9_-]{22})$/.exec(token);
  if (!m) return "invalid";
  const want = crypto.createHmac("sha256", secret).update(`form:${slug}:${m[1]}`).digest("base64url").slice(0, 22);
  const a = Buffer.from(m[2]), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return "invalid";
  const age = now / 1000 - Number(m[1]);
  if (age < -5) return "invalid";
  if (age < minSeconds) return "too_fast";
  if (age > 24 * 3600) return "expired";
  return "ok";
}
export const ipHash = (ip: string, secret: string) => crypto.createHmac("sha256", secret).update("ip:" + ip).digest("hex").slice(0, 32);

export const LIMITS = { perIpPerHour: 8, perIpPerDay: 25 };
/** Entscheidet anhand bisheriger Zähler, ob eine weitere Antwort angenommen wird. */
export function limitDecision(c: { ipHour: number; ipDay: number; formDay: number; dailyCap: number }): "ok" | "ip" | "cap" {
  if (c.formDay >= c.dailyCap) return "cap";
  if (c.ipHour >= LIMITS.perIpPerHour || c.ipDay >= LIMITS.perIpPerDay) return "ip";
  return "ok";
}

// ------------------------------------------------------------------ Datei-Upload (begrenzt, nur passive Typen)
export const UPLOAD_TYPES: Record<string, string> = {
  pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  txt: "text/plain", csv: "text/csv", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const UPLOAD_TYPE_LABEL = "PDF, PNG, JPG, GIF, WebP, TXT, CSV, DOC(X), XLS(X)";
export function safeFileName(name: unknown): string {
  const base = String(name ?? "").split(/[\\/]/).pop() ?? "";
  // eslint-disable-next-line no-control-regex
  const n = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").replace(/^\.+/, "").trim().slice(-120);
  return n || "datei";
}
export const extOf = (name: string) => (/\.([a-z0-9]{1,5})$/i.exec(name)?.[1] ?? "").toLowerCase();
/** Prüft Endung + Dateikopf („Magic Bytes“). Gibt den Medientyp zurück oder null. */
export function sniffUpload(name: string, buf: Buffer): string | null {
  const ext = extOf(name);
  const mime = UPLOAD_TYPES[ext];
  if (!mime || buf.length === 0) return null;
  const starts = (...b: number[]) => b.every((x, i) => buf[i] === x);
  switch (ext) {
    case "pdf": return starts(0x25, 0x50, 0x44, 0x46, 0x2d) ? mime : null;
    case "png": return starts(0x89, 0x50, 0x4e, 0x47) ? mime : null;
    case "jpg": case "jpeg": return starts(0xff, 0xd8, 0xff) ? mime : null;
    case "gif": return starts(0x47, 0x49, 0x46, 0x38) ? mime : null;
    case "webp": return buf.length > 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP" ? mime : null;
    case "docx": case "xlsx": return starts(0x50, 0x4b, 0x03, 0x04) ? mime : null;
    case "doc": case "xls": return starts(0xd0, 0xcf, 0x11, 0xe0) ? mime : null;
    case "txt": case "csv": return buf.subarray(0, 4096).includes(0) ? null : mime;
    default: return null;
  }
}

// ------------------------------------------------------------------ Portal-Tokens
export const sha256Hex = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;
export const LINK_TTL = { min: 1 / 24, max: 30, def: 7 }; // Tage
export const clampLinkDays = (d: unknown) => { const n = Number(d); return Number.isFinite(n) ? Math.min(LINK_TTL.max, Math.max(LINK_TTL.min, n)) : LINK_TTL.def; };
export const SESSION_IDLE_MS = 7 * 24 * 3600_000;
export const SESSION_MAX_MS = 30 * 24 * 3600_000;
/** Ist eine Portal-Sitzung noch gültig? */
export function sessionValid(s: { created_at: Date | string; last_seen_at: Date | string; expires_at: Date | string }, now = Date.now()): boolean {
  const t = (v: Date | string) => new Date(v).getTime();
  return t(s.expires_at) > now && now - t(s.last_seen_at) < SESSION_IDLE_MS && now - t(s.created_at) < SESSION_MAX_MS;
}

/** Darf der Kunde über das Portal über ein Angebot entscheiden? */
export function canDecide(d: { kind: string; status: string }): { ok: true } | { ok: false; reason: "kind" | "status" } {
  if (!["quote", "order_confirmation"].includes(d.kind)) return { ok: false, reason: "kind" };
  if (d.status !== "sent") return { ok: false, reason: "status" };
  return { ok: true };
}
