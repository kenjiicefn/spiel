// Dateitypen: Icon, Farbe, Vorschau-Art.
import { t } from "../i18n";
import { FileIcon, FileText, Film, Music, Image as ImageIcon, FileArchive, FileSpreadsheet, FileCode2, Presentation, type LucideIcon } from "lucide-react";

export type FileKind = "image" | "video" | "audio" | "pdf" | "text" | "code" | "sheet" | "slides" | "archive" | "other";
const CODE = /\.(ts|tsx|js|jsx|mjs|py|rb|go|rs|java|c|cpp|h|cs|php|sh|sql|html|css|json|yaml|yml|toml|xml)$/i;

export function kindOf(f: { mime?: string; name: string }): FileKind {
  const m = f.mime ?? "", n = f.name;
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("audio/")) return "audio";
  if (m === "application/pdf" || /\.pdf$/i.test(n)) return "pdf";
  if (/spreadsheet|excel|csv/.test(m) || /\.(xlsx?|csv|ods|numbers)$/i.test(n)) return "sheet";
  if (/presentation|powerpoint/.test(m) || /\.(pptx?|key|odp)$/i.test(n)) return "slides";
  if (/zip|tar|gzip|rar|7z|compressed/.test(m) || /\.(zip|tar|gz|rar|7z)$/i.test(n)) return "archive";
  if (CODE.test(n) || /javascript|json|xml/.test(m)) return "code";
  if (m.startsWith("text/") || /\.(md|txt|log|rtf)$/i.test(n)) return "text";
  return "other";
}

export const KIND_STYLE: Record<FileKind, { icon: LucideIcon; color: string; label: string }> = {
  image: { icon: ImageIcon, color: "#e64980", label: t("chatChatPanel.bild") },
  video: { icon: Film, color: "#7c6cff", label: "Video" },
  audio: { icon: Music, color: "#f59f00", label: "Audio" },
  pdf: { icon: FileText, color: "#fa5252", label: "PDF" },
  text: { icon: FileText, color: "#4c6ef5", label: "Text" },
  code: { icon: FileCode2, color: "#12b886", label: "Code" },
  sheet: { icon: FileSpreadsheet, color: "#2fb344", label: t("chatutil.tabelle") },
  slides: { icon: Presentation, color: "#fd7e14", label: t("chatutil.praesentation") },
  archive: { icon: FileArchive, color: "#868e96", label: t("chatutil.archiv") },
  other: { icon: FileIcon, color: "#868e96", label: t("chatChatPanel.datei") },
};

export const previewable = (k: FileKind) => k !== "archive" && k !== "other" && k !== "slides";
export const textLike = (k: FileKind) => k === "text" || k === "code" || k === "sheet";

export function KindTile({ kind, size = 40 }: { kind: FileKind; size?: number }) {
  const s = KIND_STYLE[kind]; const I = s.icon;
  return (
    <div className="rounded-xl flex items-center justify-center shrink-0" style={{ width: size, height: size, background: `color-mix(in oklab, ${s.color} 16%, transparent)`, color: s.color }}>
      <I size={Math.round(size * 0.48)} />
    </div>
  );
}
