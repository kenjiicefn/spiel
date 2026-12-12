// Social-Planer: Plattformen, Status, Typen, Daten-Hook.
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Music2, Clapperboard, Briefcase, AtSign, ThumbsUp, Pin, type LucideIcon } from "lucide-react";
import { api, getSocket } from "../../api";

export type PlatformId = "instagram" | "tiktok" | "youtube" | "linkedin" | "x" | "facebook" | "pinterest";
export type StatusId = "idee" | "entwurf" | "in_pruefung" | "freigegeben" | "geplant" | "veroeffentlicht";

export const PLATFORMS: { id: PlatformId; label: string; color: string; icon: LucideIcon; limit: number; limitLabel?: string; aspect: number; aspectLabel: string; compose: (text: string) => string }[] = [
  { id: "instagram", label: "Instagram", color: "#e1306c", icon: Camera, limit: 2200, aspect: 1, aspectLabel: "1:1", compose: () => "https://www.instagram.com/" },
  { id: "tiktok", label: "TikTok", color: "#ff0050", icon: Music2, limit: 2200, aspect: 9 / 16, aspectLabel: "9:16", compose: () => "https://www.tiktok.com/upload" },
  { id: "youtube", label: "YouTube", color: "#ff0000", icon: Clapperboard, limit: 100, limitLabel: "Titel", aspect: 16 / 9, aspectLabel: "16:9", compose: () => "https://studio.youtube.com/" },
  { id: "linkedin", label: "LinkedIn", color: "#0a66c2", icon: Briefcase, limit: 3000, aspect: 1.91, aspectLabel: "1.91:1", compose: (t) => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(t)}` },
  { id: "x", label: "X", color: "#71717a", icon: AtSign, limit: 280, aspect: 16 / 9, aspectLabel: "16:9", compose: (t) => `https://x.com/intent/post?text=${encodeURIComponent(t)}` },
  { id: "facebook", label: "Facebook", color: "#1877f2", icon: ThumbsUp, limit: 63206, aspect: 1.91, aspectLabel: "1.91:1", compose: () => "https://www.facebook.com/" },
  { id: "pinterest", label: "Pinterest", color: "#e60023", icon: Pin, limit: 500, aspect: 2 / 3, aspectLabel: "2:3", compose: () => "https://www.pinterest.com/pin-creation-tool/" },
];
export const PLATFORM = Object.fromEntries(PLATFORMS.map((p) => [p.id, p])) as Record<PlatformId, (typeof PLATFORMS)[number]>;

export const STATUSES: { id: StatusId; label: string; color: string }[] = [
  { id: "idee", label: "Idee", color: "#8e8e93" },
  { id: "entwurf", label: "Entwurf", color: "#0a84ff" },
  { id: "in_pruefung", label: "In Prüfung", color: "#ff9f0a" },
  { id: "freigegeben", label: "Freigegeben", color: "#30d158" },
  { id: "geplant", label: "Geplant", color: "#bf5af2" },
  { id: "veroeffentlicht", label: "Veröffentlicht", color: "#64d2ff" },
];
export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.id, s])) as Record<StatusId, (typeof STATUSES)[number]>;

export type Media = { id: string; name: string; mime?: string; size?: number };
export type Post = {
  id: string; guild_id: string; title: string; body: string; variants: Partial<Record<PlatformId, string>>; platforms: PlatformId[]; media: Media[];
  scheduled_at: string | null; status: StatusId; position: number; assignee_id: string | null; approval_requested_by: string | null; approval_requested_at: string | null;
  approved_by: string | null; approved_at: string | null; campaign: string; tags: string[]; notes: string; published_urls: Partial<Record<PlatformId, string>>;
  published_at: string | null; created_by: string | null; created_at: string; updated_at: string; comment_count: number;
};
export type Comment = { id: string; post_id: string; author_id: string | null; body: string; kind: string; created_at: string; display_name?: string; avatar_url?: string; accent_color?: string };

export const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

/** Text für eine Plattform: eigene Variante oder Haupttext (YouTube: Titel). */
export const textFor = (p: Pick<Post, "body" | "variants" | "title">, pl: PlatformId) => (p.variants?.[pl]?.trim() ? p.variants[pl]! : pl === "youtube" ? p.title || p.body : p.body);

/** Zeichen wie die Plattform zählen (Grapheme; X zählt Links als 23). */
const seg = typeof Intl !== "undefined" && (Intl as any).Segmenter ? new (Intl as any).Segmenter("de", { granularity: "grapheme" }) : null;
export function countChars(text: string, pl: PlatformId) {
  let n = seg ? [...seg.segment(text)].length : [...text].length;
  if (pl === "x") for (const m of text.matchAll(/https?:\/\/\S+/g)) n += 23 - [...m[0]].length;
  return n;
}

export function usePosts(gid: string) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const load = useCallback(async () => { try { setPosts(await api<Post[]>(`/guilds/${gid}/social/posts`)); } catch { setPosts([]); } }, [gid]);
  useEffect(() => {
    setPosts(null); load();
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "social") { clearTimeout(t.current); t.current = setTimeout(load, 150); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t.current); };
  }, [gid, load]);
  return { posts, setPosts, load };
}

export function PlatformDot({ id, size = 18 }: { id: PlatformId; size?: number }) {
  const p = PLATFORM[id]; if (!p) return null;
  const I = p.icon;
  return <span title={p.label} className="inline-flex items-center justify-center rounded-[6px] text-white shrink-0" style={{ width: size, height: size, background: p.color }}><I size={size * 0.6} strokeWidth={2.2} /></span>;
}

export function StatusPill({ s }: { s: StatusId }) {
  const m = STATUS[s];
  return <span className="inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-[11.5px] font-semibold whitespace-nowrap" style={{ color: `color-mix(in oklab, ${m.color} 80%, var(--fg-strong))`, background: `color-mix(in oklab, ${m.color} 16%, transparent)` }}>
    <span className="w-1.5 h-1.5 rounded-full" style={{ background: m.color }} />{m.label}</span>;
}

export const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso); const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fmtWhen = (iso: string | null) => iso ? new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "Ohne Termin";
