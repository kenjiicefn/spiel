// Gemeinsame Typen, Daten-Hook und Kachel für den Konnektoren-Hub.
import { t as tr, getLocale, getLang } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CreditCard, Wallet, ShoppingBag, Store, Camera, Music2, Clapperboard, AtSign, Briefcase, Pin, Music, Mail, LayoutGrid, CalendarCheck, Send, BookOpen,
  Hash, FileSpreadsheet, Calculator, GitPullRequest, Webhook, KeyRound, Blocks, Zap, Workflow, GitBranch, Sparkles, Plug,
  Landmark, Truck, Megaphone, Handshake, ListChecks, FolderOpen, CalendarDays, Video, LifeBuoy, ClipboardList, ChartLine, Code, PenLine, Users,
  type LucideIcon,
} from "lucide-react";
import { api, getSocket } from "../../api";

export const ICONS: Record<string, LucideIcon> = {
  CreditCard, Wallet, ShoppingBag, Store, Camera, Music2, Clapperboard, AtSign, Briefcase, Pin, Music, Mail, LayoutGrid, CalendarCheck, Send, BookOpen,
  Hash, FileSpreadsheet, Calculator, GitPullRequest, Webhook, KeyRound, Blocks, Zap, Workflow, GitBranch, Sparkles,
};

/** Symbol je Kategorie – für die Seitenleiste und als kleines Abzeichen auf den Monogramm-Kacheln. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Zahlungen": CreditCard, "Buchhaltung & Banking": Landmark, "E-Commerce": ShoppingBag, "Versand & Logistik": Truck, "Social Media": AtSign,
  "Marketing & Werbung": Megaphone, "CRM & Vertrieb": Handshake, "Projekte & Produktivität": ListChecks, "Speicher & Dokumente": FolderOpen,
  "Mail & Kalender": CalendarDays, "Kommunikation & Video": Video, "Support": LifeBuoy, "Formulare & Umfragen": ClipboardList, "Automatisierung": Workflow,
  "Analytics": ChartLine, "Entwicklung": Code, "Musik & Medien": Music2, "KI": Sparkles, "Recht & Signatur": PenLine, "HR & Personal": Users,
};

export const AUTH_KINDS = {
  oauth: { label: tr("connectorsshared.oauth_anmeldung"), short: "OAuth", icon: Plug, types: ["oauth2", "custom_oauth2"] },
  key: { label: tr("connectorsProviderSheet.api_schluessel"), short: tr("connectorsProviderSheet.api_schluessel"), icon: KeyRound, types: ["apikey", "anthropic", "mcp"] },
  hook: { label: tr("connectorsshared.nur_webhook"), short: "Webhook", icon: Webhook, types: ["webhook"] },
} as const;
export type AuthKind = keyof typeof AUTH_KINDS;
export const authKindOf = (p: Pick<Provider, "authType">): AuthKind =>
  (Object.keys(AUTH_KINDS) as AuthKind[]).find((k) => (AUTH_KINDS[k].types as readonly string[]).includes(p.authType)) ?? "key";

export type Field = { key: string; label: string; secret?: boolean; placeholder?: string; hint?: string; optional?: boolean; default?: string };
export type Provider = {
  id: string; name: string; category: string; color: string; icon?: string; mono?: string; popular?: boolean; description: string; capabilities: string[];
  authType: "oauth2" | "apikey" | "webhook" | "mcp" | "anthropic" | "custom_oauth2"; scope: "guild" | "user"; docsUrl: string; setup: string[]; verified: boolean;
  fields?: Field[]; urlParams?: Field[]; scopes?: string[]; pkce?: boolean; hasTest?: boolean;
  webhook?: { signature: string; events: { type: string; label: string; markPaid?: boolean }[]; secretFrom: "provider" | "nexus"; secretHint?: string; verifyLabel?: string; preview?: string };
  socialPlatforms?: string[]; keywords: string[];
};
export type AppInfo = { provider: string; clientId?: string; hasSecret?: boolean; params?: Record<string, string>; custom?: any; configured?: boolean; updated_at?: string };
export type Connection = {
  id: string; provider: string; personal: boolean; userId: string | null; kind: "oauth2" | "apikey"; scope: string | null; expires_at: string | null;
  account: any; settings: any; status: "active" | "error"; last_error: string | null; created_at: string; updated_at: string; hasRefresh?: boolean;
  last_checked_at?: string | null; last_ok_at?: string | null; last_check_ms?: number | null;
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
  const provRef = useRef<{ gid: string; providers: Provider[] } | null>(null);
  const load = useCallback(async () => {
    try {
      // Der Katalog (~200 Dienste) ändert sich nicht – nach dem ersten Laden nur noch den Zustand holen.
      const cached = provRef.current?.gid === gid ? provRef.current.providers : null;
      const d = await api<Catalog>(`/guilds/${gid}/integrations${cached ? "?providers=0" : ""}`);
      if (!d.providers && cached) d.providers = cached;
      if (d.providers) provRef.current = { gid, providers: d.providers };
      setData(d); setError(null);
    } catch (e: any) { setError(e.message); }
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

/** Eigene Monogramm-Kachel in der Markenfarbe (keine fremden Logos); optional mit Kategorie-Abzeichen. */
export function ProviderTile({ p, size = 44, badge = false }: { p: Pick<Provider, "name" | "color" | "icon" | "mono" | "category">; size?: number; badge?: boolean }) {
  const Icon = (p.icon && ICONS[p.icon]) || null;
  const Cat = badge && !Icon ? CATEGORY_ICONS[p.category] : null;
  const light = isLight(p.color);
  const mono = p.mono ?? p.name.slice(0, 1).toUpperCase();
  const fs = size * (mono.length >= 3 ? 0.3 : mono.length === 2 ? 0.36 : 0.44);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <div className="w-full h-full flex items-center justify-center font-semibold select-none"
        style={{
          borderRadius: size * 0.28, color: light ? "#1d1d1f" : "#fff", fontSize: fs, letterSpacing: mono.length > 1 ? "-0.02em" : undefined,
          fontFamily: "var(--font-display)",
          background: `linear-gradient(145deg, color-mix(in oklab, ${p.color} 82%, white), ${p.color} 55%, color-mix(in oklab, ${p.color} 78%, black))`,
          boxShadow: `inset 0 1px 0 rgb(255 255 255 / .28), inset 0 0 0 .5px rgb(0 0 0 / .12), 0 6px 14px -8px ${p.color}`,
        }}>
        {Icon ? <Icon size={size * 0.48} strokeWidth={2} /> : mono}
      </div>
      {Cat && (
        <span className="absolute -right-1 -bottom-1 rounded-full flex items-center justify-center text-fg-muted"
          style={{ width: size * 0.42, height: size * 0.42, background: "var(--cat-badge-bg, var(--bg-3))", boxShadow: "0 0 0 1px var(--separator), 0 0 0 2px var(--bg-2), 0 2px 5px rgb(20 25 60 / .18)" }}>
          <Cat size={size * 0.24} strokeWidth={2.2} />
        </span>
      )}
    </div>
  );
}

/** Suche mit Gewichtung: Name > Schlüsselwörter > Kategorie > Beschreibung/Fähigkeiten. 0 = kein Treffer. */
export function searchScore(p: Provider, terms: string[]): number {
  if (!terms.length) return 1;
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const name = norm(p.name), id = p.id, kw = p.keywords.map(norm), cat = norm(p.category);
  const rest = norm([p.description, ...p.capabilities, AUTH_KINDS[authKindOf(p)].label, ...(p.webhook?.events.map((e) => e.label) ?? [])].join(" "));
  let score = 0;
  for (const t of terms) {
    let s = 0;
    if (name === t || id === t) s = 100;
    else if (name.startsWith(t) || id.startsWith(t)) s = 60;
    else if (name.split(/[\s\-()/.]+/).some((w) => w.startsWith(t))) s = 45;
    else if (kw.some((k) => k === t)) s = 40;
    else if (kw.some((k) => k.startsWith(t))) s = 30;
    else if (cat.includes(t)) s = 20;
    else if (name.includes(t)) s = 18;
    else if (t.length >= 3 && rest.includes(t)) s = 6;
    if (!s) return 0;
    score += s;
  }
  return score + (p.popular ? 2 : 0);
}
export const searchTerms = (q: string) => q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);

export type Status = { label: string; tone: "ok" | "warn" | "danger" | "info" | "neutral"; connected: boolean };

/** Ehrlicher Status je Anbieter: „Verbunden“ nur, wenn wirklich eine aktive Verbindung besteht. */
export function statusOf(p: Provider, d: Catalog, meId?: string): Status {
  const conn = d.connections.find((c) => c.provider === p.id && (p.scope === "user" ? c.userId === meId : !c.personal));
  const app = d.apps.find((a) => a.provider === p.id);
  const hooks = d.hooks.filter((h) => h.provider === p.id);
  const activeHooks = hooks.filter((h) => h.enabled);
  if (p.authType === "mcp") { const n = d.legacy.filter((l) => l.kind === "mcp").length; return n ? { label: `${n} verbunden`, tone: "ok", connected: true } : { label: tr("onboarding.einrichten"), tone: "neutral", connected: false }; }
  if (p.authType === "anthropic") return d.legacy.some((l) => l.kind === "anthropic") ? { label: tr("designMobileNav.verbunden"), tone: "ok", connected: true } : { label: tr("onboarding.einrichten"), tone: "neutral", connected: false };
  if (conn?.status === "error") return { label: conn.kind === "apikey" ? tr("connectorsProviderSheet.pruefung_fehlgeschlagen") : tr("designsounds.fehler"), tone: conn.kind === "apikey" ? "warn" : "danger", connected: false };
  if (conn && conn.kind === "apikey" && conn.account?.testedOk !== true) return { label: tr("connectorsshared.hinterlegt"), tone: "info", connected: false };
  if (conn) return { label: tr("designMobileNav.verbunden"), tone: "ok", connected: true };
  if (p.authType === "webhook") {
    const out = p.id === "webhook" ? d.legacy.filter((l) => l.kind === "webhook_out").length : 0;
    const n = activeHooks.length + out;
    return n ? { label: `${n} Webhook${n === 1 ? "" : "s"} aktiv`, tone: "ok", connected: true } : { label: tr("onboarding.einrichten"), tone: "neutral", connected: false };
  }
  if (activeHooks.length) return { label: tr("connectorsProviderSheet.webhook_aktiv"), tone: "ok", connected: true };
  if (app && (p.authType === "oauth2" || p.authType === "custom_oauth2")) return { label: tr("connectorsshared.bereit_zum_verbinden"), tone: "info", connected: false };
  return { label: tr("onboarding.einrichten"), tone: "neutral", connected: false };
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
  if (Math.abs(diff) < 60) return diff >= 0 ? "gerade eben" : tr("connectorsshared.in_kuerze");
  const rtf = new Intl.RelativeTimeFormat(getLang(), { numeric: "auto" });
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["day", 86400], ["hour", 3600], ["minute", 60]];
  for (const [u, s] of units) if (Math.abs(diff) >= s) return rtf.format(-Math.round(diff / s), u);
  return d.toLocaleString(getLocale());
};

export const PlugIcon = Plug;
