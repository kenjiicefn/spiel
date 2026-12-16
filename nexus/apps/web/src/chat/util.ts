// Hilfsfunktionen für den Chat: Datum, Gruppierung, Einbettungen, Dateitypen.
import { t, getLocale } from "../i18n";
import { FileText, FileImage, FileVideo, FileAudio, FileArchive, FileCode, FileSpreadsheet, Presentation, File as FileIcon, type LucideIcon } from "lucide-react";

export const GROUP_MS = 5 * 60 * 1000;

export const dayKey = (d: string | Date) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

export function dayLabel(d: string | Date) {
  const date = new Date(d), now = new Date();
  if (date.toDateString() === now.toDateString()) return "Heute";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (date.toDateString() === y.toDateString()) return "Gestern";
  return date.toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long", ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) });
}

export const timeShort = (d: string | Date) => new Date(d).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
export const fullDate = (d: string | Date) => new Date(d).toLocaleString(getLocale(), { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Gehört m optisch zur vorigen Nachricht (gleicher Autor, < 5 min, gleicher Tag, keine Antwort)? */
export function shouldGroup(prev: any | undefined, m: any) {
  if (!prev || !m) return false;
  if (prev.author?.id !== m.author?.id) return false;
  if (m.replyTo || m.kind !== "default" || prev.kind !== "default") return false;
  if (dayKey(prev.createdAt) !== dayKey(m.createdAt)) return false;
  return new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < GROUP_MS;
}

// ---------------------------------------------------------------- Einbettungen (nur exakt passende Links)
export type Embed = { kind: "youtube"; id: string; start?: number; url: string } | { kind: "spotify"; type: string; id: string; url: string };

const YT = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/watch\?v=([\w-]{11})(?:&t=(\d+)s?)?|youtu\.be\/([\w-]{11})(?:\?t=(\d+)s?)?|youtube\.com\/shorts\/([\w-]{11}))$/;
const SP = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})(?:\?si=[\w-]+)?$/;

export function findEmbeds(content: string): Embed[] {
  const out: Embed[] = [];
  const urls = content.match(/https?:\/\/[^\s<>()]+/g) ?? [];
  for (const raw of urls) {
    const url = raw.replace(/[.,!?;:]+$/, "");
    const y = url.match(YT);
    if (y) { out.push({ kind: "youtube", id: y[1] ?? y[3] ?? y[5], start: Number(y[2] ?? y[4]) || undefined, url }); continue; }
    const s = url.match(SP);
    if (s) out.push({ kind: "spotify", type: s[1], id: s[2], url });
  }
  return out.filter((e, i) => out.findIndex((x) => x.url === e.url) === i).slice(0, 3);
}

// ---------------------------------------------------------------- Dateitypen
export function fileKind(name: string, mime = ""): { icon: LucideIcon; color: string; label: string } {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.startsWith("image/")) return { icon: FileImage, color: "#a78bfa", label: t("chatChatPanel.bild") };
  if (mime.startsWith("video/")) return { icon: FileVideo, color: "#f472b6", label: "Video" };
  if (mime.startsWith("audio/")) return { icon: FileAudio, color: "#22c3ee", label: "Audio" };
  if (ext === "pdf" || mime === "application/pdf") return { icon: FileText, color: "#ff5f57", label: "PDF" };
  if (["zip", "rar", "7z", "gz", "tar", "bz2", "xz"].includes(ext)) return { icon: FileArchive, color: "#f0b232", label: t("chatutil.archiv") };
  if (["xls", "xlsx", "csv", "ods", "numbers", "tsv"].includes(ext)) return { icon: FileSpreadsheet, color: "#30d158", label: t("chatutil.tabelle") };
  if (["ppt", "pptx", "key", "odp"].includes(ext)) return { icon: Presentation, color: "#fb923c", label: t("chatutil.praesentation") };
  if (["doc", "docx", "odt", "rtf", "pages", "txt", "md"].includes(ext)) return { icon: FileText, color: "#60a5fa", label: ext === "md" ? "Markdown" : ext === "txt" ? "Text" : t("chatutil.dokument") };
  if (["js", "ts", "tsx", "jsx", "py", "rb", "go", "rs", "java", "c", "cpp", "h", "json", "yml", "yaml", "html", "css", "sql", "sh", "php", "swift", "kt"].includes(ext)) return { icon: FileCode, color: "#34d399", label: "Code" };
  return { icon: FileIcon, color: "var(--fg-muted)", label: ext ? ext.toUpperCase() : t("chatChatPanel.datei") };
}
