// Gemeinsame Helfer für „Kunden & Deals“ und „Angebote & Rechnungen“.
import { t as tr, getLocale } from "../../i18n";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, getSocket } from "../../api";
import { useStore } from "../../store";
import { Avatar, PageHeader } from "../../components/ui";

export type Stage = string;
export const STAGES: { id: Stage; label: string; color: string }[] = [
  { id: "lead", label: "Lead", color: "#8e8ef5" },
  { id: "qualifiziert", label: tr("crmshared.qualifiziert"), color: "#64d2ff" },
  { id: "angebot", label: tr("crmPlus.angebot"), color: "#0a84ff" },
  { id: "verhandlung", label: tr("crmshared.verhandlung"), color: "#ff9f0a" },
  { id: "gewonnen", label: tr("crmPlus.gewonnen"), color: "#30d158" },
  { id: "verloren", label: tr("crmPlus.verloren"), color: "#ff453a" },
];
export const stageOf = (id: string) => STAGES.find((s) => s.id === id) ?? { id, label: id.charAt(0).toUpperCase() + id.slice(1).replace(/-/g, " "), color: "#8e8ef5" };

// ---- Mehrere Pipelines: Phasen kommen vom Server (offene Phasen frei, „gewonnen“/„verloren“ fest)
export interface StageDef { key: string; label: string; probability: number; kind: "open" | "won" | "lost" }
export interface PipelineDef { id: string; name: string; stages: StageDef[]; open_count?: number; open_cents?: number }
const PALETTE = ["#8e8ef5", "#64d2ff", "#0a84ff", "#ff9f0a", "#bf5af2", "#ff375f", "#5ac8fa", "#ffd60a", "#ac8e68", "#32ade6"];
export function stageColor(stages: StageDef[], key: string): string {
  const s = stages.find((x) => x.key === key);
  if (s?.kind === "won") return "#30d158";
  if (s?.kind === "lost") return "#ff453a";
  const i = stages.filter((x) => x.kind === "open").findIndex((x) => x.key === key);
  return PALETTE[Math.max(0, i) % PALETTE.length];
}
export function usePipelines(guildId: string) {
  const r = useHubData<PipelineDef[]>(guildId, ["crm"], `/guilds/${guildId}/pipelines`, []);
  const info = (pipelineId: string | null | undefined, key: string) => {
    const pl = r.data.find((p) => p.id === pipelineId) ?? r.data[0];
    const st = pl?.stages.find((x) => x.key === key);
    return { label: st?.label ?? stageOf(key).label, color: pl ? stageColor(pl.stages, key) : stageOf(key).color, kind: st?.kind ?? "open", pipeline: pl?.name };
  };
  return { ...r, pipelines: r.data, info };
}
export const STAGE_PROBABILITY: Record<Stage, number> = { lead: 10, qualifiziert: 25, angebot: 50, verhandlung: 75, gewonnen: 100, verloren: 0 };

const EUR = new Intl.NumberFormat(getLocale(), { style: "currency", currency: "EUR" });
const EUR0 = new Intl.NumberFormat(getLocale(), { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
export const eur = (cents: number | null | undefined) => EUR.format((cents ?? 0) / 100);
/** Kompakt ohne Cent (Kanban, KPIs). */
export const eur0 = (cents: number | null | undefined) => EUR0.format(Math.round((cents ?? 0) / 100));
export const fmtDate = (iso?: string | null, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" }) =>
  iso ? new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString(getLocale(), opts) : "";
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export function relTime(iso: string) {
  const d = new Date(iso), diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return "gerade eben";
  if (diff < 3600) return `vor ${Math.floor(diff / 60)} Min.`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)} Std.`;
  if (diff < 86400 * 7) return `vor ${Math.floor(diff / 86400)} ${Math.floor(diff / 86400) === 1 ? tr("guildSettings.tag") : tr("crmshared.tagen")}`;
  return d.toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

export const contactName = (c: any) => [c?.first_name, c?.last_name].filter(Boolean).join(" ").trim() || c?.email || "Unbenannt";

/** Lädt Daten und lädt bei „hub:update“ des Moduls automatisch nach. */
export function useHubData<T>(guildId: string, modules: string[], path: string | null, initial: T): { data: T; loading: boolean; reload: () => Promise<void>; setData: (v: T) => void } {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const pathRef = useRef(path); pathRef.current = path;
  const reload = async () => {
    const p = pathRef.current;
    if (!p) return;
    try { const r = await api<T>(p); if (pathRef.current === p) setData(r); } catch { /* still */ } finally { setLoading(false); }
  };
  useEffect(() => { setLoading(true); reload(); }, [path]);
  useEffect(() => {
    const s = getSocket();
    let t: any;
    const h = (e: any) => { if (e?.guildId === guildId && modules.includes(e.module)) { clearTimeout(t); t = setTimeout(reload, 120); } };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); clearTimeout(t); };
  }, [guildId, modules.join()]);
  return { data, loading, reload, setData };
}

export function useMembers(guildId: string) {
  const members = useStore((s) => s.members[guildId]) ?? [];
  const byId = (id?: string | null) => members.find((m: any) => m.id === id);
  return { members, byId };
}

/** Avatar mit Initialen für Kontakte/Firmen (kein Bild). */
export function InitialsAvatar({ name, size = 32, square }: { name: string; size?: number; square?: boolean }) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const ini = ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase();
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = h % 360;
  return (
    <div className={`shrink-0 flex items-center justify-center font-semibold text-white select-none ${square ? "rounded-[30%]" : "rounded-full"}`}
      style={{ width: size, height: size, fontSize: size * 0.38, letterSpacing: "-0.02em",
        background: `linear-gradient(135deg, hsl(${hue} 72% 62%), hsl(${(hue + 40) % 360} 68% 46%))`, boxShadow: "inset 0 1px 0 rgb(255 255 255 / .25)" }}>
      {ini}
    </div>
  );
}

export function OwnerAvatar({ guildId, userId, size = 22 }: { guildId: string; userId?: string | null; size?: number }) {
  const { byId } = useMembers(guildId);
  const m = byId(userId);
  if (!m) return null;
  return <span title={m.nick ?? m.display_name}><Avatar user={m} size={size} /></span>;
}

export function TagChips({ tags, max = 3 }: { tags?: string[]; max?: number }) {
  if (!tags?.length) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {tags.slice(0, max).map((t) => <TagChip key={t} tag={t} />)}
      {tags.length > max && <span className="text-[11px] text-fg-muted self-center">+{tags.length - max}</span>}
    </span>
  );
}
export function TagChip({ tag, onRemove, active, onClick }: { tag: string; onRemove?: () => void; active?: boolean; onClick?: () => void }) {
  let h = 0; for (const ch of tag) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = `hsl(${h % 360} 70% 55%)`;
  return (
    <span onClick={onClick} className={`inline-flex items-center gap-1 h-[20px] px-2 rounded-full text-[11.5px] font-medium whitespace-nowrap ${onClick ? "cursor-pointer press" : ""}`}
      style={{ color: `color-mix(in oklab, ${c} 75%, var(--fg-strong))`, background: `color-mix(in oklab, ${c} ${active ? 30 : 15}%, transparent)`, boxShadow: active ? `inset 0 0 0 1px ${c}` : undefined }}>
      {tag}
      {onRemove && <button className="opacity-60 hover:opacity-100 -mr-0.5" onClick={(e) => { e.stopPropagation(); onRemove(); }} aria-label={`Tag ${tag} entfernen`}>×</button>}
    </span>
  );
}

/** Tag-Eingabe: Enter oder Komma fügt hinzu. */
export function TagInput({ value, onChange, label = "Tags" }: { value: string[]; onChange: (v: string[]) => void; label?: string }) {
  const [txt, setTxt] = useState("");
  const add = () => { const t = txt.trim().replace(/,$/, ""); if (t && !value.includes(t)) onChange([...value, t]); setTxt(""); };
  return (
    <div className="mb-3">
      <div className="mb-1.5 text-[12.5px] font-medium text-fg-muted">{label}</div>
      <div className="field flex flex-wrap items-center gap-1 min-h-[36px] py-1 h-auto">
        {value.map((t) => <TagChip key={t} tag={t} onRemove={() => onChange(value.filter((x) => x !== t))} />)}
        <input className="flex-1 min-w-[80px] bg-transparent outline-none text-[13.5px]" value={txt} placeholder={value.length ? "" : "z. B. Stammkunde"}
          onChange={(e) => setTxt(e.target.value)} onBlur={add}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } else if (e.key === "Backspace" && !txt && value.length) onChange(value.slice(0, -1)); }} />
      </div>
    </div>
  );
}

/** Handy: erste Zeile der Kopfzeile bleibt 56 px hoch (Burger-Button sitzt links daneben), Aktionen rutschen sauber in Zeile zwei. */
export const MOBILE_HEADER = "max-md:[&_.page-header-row>div:has(>h1)]:min-h-14 max-md:[&_.page-header-row>div:has(>h1)]:flex max-md:[&_.page-header-row>div:has(>h1)]:flex-col max-md:[&_.page-header-row>div:has(>h1)]:justify-center";

export function ModuleHeader({ icon, color, title, children, tabs }: { icon: ReactNode; color: string; title: string; children?: ReactNode; tabs?: ReactNode }) {
  return <PageHeader icon={icon} color={color} title={title} actions={children} tabs={tabs} className={MOBILE_HEADER} />;
}

/** Übergabe CRM → Rechnungen („Angebot erstellen“). */
export const PREFILL_KEY = "nexus.invoices.prefill";
export function openInvoicesWith(guildId: string, prefill: { kind: "quote" | "invoice"; company_id?: string | null; contact_id?: string | null; deal_id?: string | null; subject?: string }) {
  sessionStorage.setItem(PREFILL_KEY, JSON.stringify(prefill));
  useStore.getState().select(guildId, "hub:invoices");
}

export async function downloadCsv(path: string, filename: string) {
  const { BASE } = await import("../../api");
  const r = await fetch(`${BASE}/api${path}`, { credentials: "include" });
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
