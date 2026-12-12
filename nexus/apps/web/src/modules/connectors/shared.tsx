// Gemeinsame Typen, Daten-Hook und Kachel für den Konnektoren-Hub.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CreditCard, Wallet, ShoppingBag, Store, Camera, Music2, Clapperboard, AtSign, Briefcase, Pin, Music, Mail, LayoutGrid, CalendarCheck, Send, BookOpen,
  Hash, FileSpreadsheet, Calculator, GitPullRequest, Webhook, KeyRound, Blocks, Zap, Workflow, GitBranch, Sparkles, Plug, type LucideIcon,
} from "lucide-react";
import { api, getSocket } from "../../api";

export const ICONS: Record<string, LucideIcon> = {
  CreditCard, Wallet, ShoppingBag, Store, Camera, Music2, Clapperboard, AtSign, Briefcase, Pin, Music, Mail, LayoutGrid, CalendarCheck, Send, BookOpen,
  Hash, FileSpreadsheet, Calculator, GitPullRequest, Webhook, KeyRound, Blocks, Zap, Workflow, GitBranch, Sparkles,
};

export type Field = { key: string; label: string; secret?: boolean; placeholder?: string; hint?: string; optional?: boolean; default?: string };
export type Provider = {
  id: string; name: string; category: string; color: string; icon?: string; description: string; capabilities: string[];
  authType: "oauth2" | "apikey" | "webhook" | "mcp" | "anthropic" | "custom_oauth2"; scope: "guild" | "user"; docsUrl: string; setup: string[]; verified: boolean;
  fields?: Field[]; urlParams?: Field[]; scopes?: string[]; pkce?: boolean; hasTest?: boolean;
  webhook?: { signature: string; events: { type: string; label: string; markPaid?: boolean }[]; secretFrom: "provider" | "nexus"; secretHint?: string };
  socialPlatforms?: string[]; keywords: string[];
};
export type AppInfo = { provider: string; clientId?: string; hasSecret?: boolean; params?: Record<string, string>; custom?: any; configured?: boolean; updated_at?: string };
export type Connection = {
  id: string; provider: string; personal: boolean; userId: string | null; kind: "oauth2" | "apikey"; scope: string | null; expires_at: string | null;
  account: any; settings: any; status: "active" | "error"; last_error: string | null; created_at: string; updated_at: string; hasRefresh?: boolean;
};
export type Hook = {
  id: string; provider: string; name: string; channel_id: string | null; actions?: { allowUnsigned?: boolean; defaultPost?: boolean; events?: Record<string, { post?: boolean; markPaid?: boolean }> };
  enabled: boolean; created_at?: string; last_event_at: string | null; event_count?: number; last_status?: string | null; url: string;
};
export type Legacy = { id: string; kind: "mcp" | "webhook_out" | "anthropic"; name: string; config: any; created_at: string };
export type Catalog = { categories: string[]; providers: Provider[]; apps: AppInfo[]; connections: Connection[]; hooks: Hook[]; legacy: Legacy[]; redirectUri: string; canManage: boolean };

export const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

/** Lädt den Katalog und lädt bei „hub:update“ (connectors) bzw. nach einem OAuth-Fenster neu. */
export function useCatalog(gid: string) {
  const [data, setData] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const load = useCallback(async () => {
    try { setData(await api<Catalog>(`/guilds/${gid}/integrations`)); setError(null); } catch (e: any) { setError(e.message); }
  }, [gid]);
  useEffect(() => {
    setData(null); load();
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "connectors") { clearTimeout(tRef.current); tRef.current = setTimeout(load, 150); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(tRef.current); };
  }, [gid, load]);
  return { data, error, load, setData };
}

/** Helle Kachelfarben (z. B. Mailchimp-Gelb) bekommen dunkle Schrift. */
export function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 170;
}

export function ProviderTile({ p, size = 44 }: { p: Pick<Provider, "name" | "color" | "icon">; size?: number }) {
  const Icon = (p.icon && ICONS[p.icon]) || null;
  const light = isLight(p.color);
  return (
    <div className="shrink-0 flex items-center justify-center font-semibold select-none"
      style={{
        width: size, height: size, borderRadius: size * 0.28, color: light ? "#1d1d1f" : "#fff", fontSize: size * 0.42,
        background: `linear-gradient(145deg, color-mix(in oklab, ${p.color} 82%, white), ${p.color} 55%, color-mix(in oklab, ${p.color} 78%, black))`,
        boxShadow: `inset 0 1px 0 rgb(255 255 255 / .28), inset 0 0 0 .5px rgb(0 0 0 / .12), 0 6px 14px -8px ${p.color}`,
      }} aria-hidden>
      {Icon ? <Icon size={size * 0.48} strokeWidth={2} /> : p.name.slice(0, 1)}
    </div>
  );
}

export type Status = { label: string; tone: "ok" | "warn" | "danger" | "info" | "neutral"; connected: boolean };

/** Ehrlicher Status je Anbieter: „Verbunden“ nur, wenn wirklich eine aktive Verbindung besteht. */
export function statusOf(p: Provider, d: Catalog, meId?: string): Status {
  const conn = d.connections.find((c) => c.provider === p.id && (p.scope === "user" ? c.userId === meId : !c.personal));
  const app = d.apps.find((a) => a.provider === p.id);
  const hooks = d.hooks.filter((h) => h.provider === p.id);
  const activeHooks = hooks.filter((h) => h.enabled);
  if (p.authType === "mcp") { const n = d.legacy.filter((l) => l.kind === "mcp").length; return n ? { label: `${n} verbunden`, tone: "ok", connected: true } : { label: "Einrichten", tone: "neutral", connected: false }; }
  if (p.authType === "anthropic") return d.legacy.some((l) => l.kind === "anthropic") ? { label: "Verbunden", tone: "ok", connected: true } : { label: "Einrichten", tone: "neutral", connected: false };
  if (conn?.status === "error") return { label: conn.kind === "apikey" ? "Prüfung fehlgeschlagen" : "Fehler", tone: conn.kind === "apikey" ? "warn" : "danger", connected: false };
  if (conn && conn.kind === "apikey" && conn.account?.testedOk !== true) return { label: "Hinterlegt", tone: "info", connected: false };
  if (conn) return { label: "Verbunden", tone: "ok", connected: true };
  if (p.authType === "webhook") {
    const out = p.id === "webhook" ? d.legacy.filter((l) => l.kind === "webhook_out").length : 0;
    const n = activeHooks.length + out;
    return n ? { label: `${n} Webhook${n === 1 ? "" : "s"} aktiv`, tone: "ok", connected: true } : { label: "Einrichten", tone: "neutral", connected: false };
  }
  if (activeHooks.length) return { label: "Webhook aktiv", tone: "ok", connected: true };
  if (app && (p.authType === "oauth2" || p.authType === "custom_oauth2")) return { label: "Bereit zum Verbinden", tone: "info", connected: false };
  return { label: "Einrichten", tone: "neutral", connected: false };
}

export async function copy(text: string, label = "Kopiert") {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
  }
  const { toast } = await import("../../components/ui");
  toast(label, { kind: "success" });
}

export const relTime = (iso: string | null | undefined) => {
  if (!iso) return "–";
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
  if (Math.abs(diff) < 60) return diff >= 0 ? "gerade eben" : "in Kürze";
  const rtf = new Intl.RelativeTimeFormat("de", { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [u, s] of units) if (Math.abs(diff) >= s) return rtf.format(-Math.round(diff / s), u);
  return d.toLocaleString("de-DE");
};

export const PlugIcon = Plug;
