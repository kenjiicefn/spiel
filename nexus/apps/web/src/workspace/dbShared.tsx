// Gemeinsame Helfer für die Datenbank-Ansichten (Tabelle, Kanban, Kalender, Galerie).
import { t as tr, getLocale } from "../i18n";
import { Type, Hash, CalendarDays, CircleDot, Tags, CheckSquare, User, Link2, Paperclip, GitBranch, Sigma, FunctionSquare, type LucideIcon } from "lucide-react";
import { Check } from "lucide-react";

export type Field = { id: string; name: string; type: string; options?: string[]; relationTable?: string; formula?: string; rollupRelation?: string; rollupField?: string; rollupFn?: string; format?: "plain" | "currency" | "percent" };
export type Row = { id: string; data: Record<string, any>; created_at?: string; updated_at?: string; computed?: Record<string, any>; links?: Record<string, { id: string; title: string }[]> };
export const isCalc = (f: Field) => f.type === "formula" || f.type === "rollup";
export const isErr = (v: any): v is { error: string } => !!v && typeof v === "object" && !Array.isArray(v) && "error" in v;
/** Wert eines Feldes in einer Zeile – berechnete Felder kommen vom Server (computed), Verknüpfungen als Titelliste. */
export function rv(r: Row, f: Field): any {
  if (isCalc(f)) { const c = r.computed?.[f.id]; return isErr(c) ? null : c ?? null; }
  if (f.type === "relation") return (r.links?.[f.id] ?? []).map((x) => x.title);
  return r.data[f.id];
}

export const FIELD_TYPES: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "text", label: "Text", icon: Type },
  { id: "number", label: tr("workspaceDbExtras.zahl"), icon: Hash },
  { id: "date", label: tr("calendarTimeView.datum"), icon: CalendarDays },
  { id: "select", label: tr("workspacedbShared.auswahl"), icon: CircleDot },
  { id: "multiselect", label: tr("workspacedbShared.mehrfachauswahl"), icon: Tags },
  { id: "checkbox", label: tr("workspacedbShared.kontrollkaestchen"), icon: CheckSquare },
  { id: "person", label: "Person", icon: User },
  { id: "url", label: "Link", icon: Link2 },
  { id: "file", label: tr("workspacedbShared.datei_bild"), icon: Paperclip },
  { id: "relation", label: tr("calendarEventDialog.verknuepfung"), icon: GitBranch },
  { id: "formula", label: tr("workspaceDbExtras.formel"), icon: FunctionSquare },
  { id: "rollup", label: "Rollup", icon: Sigma },
];
export const fieldIcon = (t: string): LucideIcon => FIELD_TYPES.find((x) => x.id === t)?.icon ?? (t === "relation" ? GitBranch : Type);

const OPTION_COLORS = ["#7c6cff", "#22b8cf", "#f59f00", "#2fb344", "#e64980", "#4c6ef5", "#fd7e14", "#12b886", "#ae3ec9", "#868e96"];
/** Stabile Farbe je Auswahl-Option (Position in der Optionsliste, sonst Hash). */
export function optionColor(opt: string, options?: string[]) {
  const i = options?.indexOf(opt) ?? -1;
  if (i >= 0) return OPTION_COLORS[i % OPTION_COLORS.length];
  let h = 0; for (const c of opt) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return OPTION_COLORS[h % OPTION_COLORS.length];
}

export function OptionPill({ value, options, small }: { value: string; options?: string[]; small?: boolean }) {
  const c = optionColor(value, options);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap max-w-full ${small ? "h-5 px-2 text-[11.5px]" : "h-6 px-2.5 text-[12.5px]"}`}
      style={{ background: `color-mix(in oklab, ${c} 18%, transparent)`, color: `color-mix(in oklab, ${c} 70%, var(--fg-strong))` }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: c }} />
      <span className="truncate">{value}</span>
    </span>
  );
}

/** Kontrollkästchen als Button (kein <input>, damit Tabellen-Eingaben eindeutig bleiben). */
export function CheckBox({ checked, onChange, label, indeterminate }: { checked: boolean; onChange: (v: boolean) => void; label: string; indeterminate?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={indeterminate ? "mixed" : checked} aria-label={label}
      onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
      className="press w-[18px] h-[18px] rounded-[6px] flex items-center justify-center transition-colors shrink-0"
      style={checked || indeterminate ? { background: "var(--brand)", color: "var(--brand-fg, #fff)" } : { border: "1.5px solid color-mix(in oklab, var(--fg-muted) 55%, transparent)" }}>
      {checked && <Check size={12} strokeWidth={3} />}
      {!checked && indeterminate && <span className="w-2 h-[2px] rounded bg-current" />}
    </button>
  );
}

export const fmtNum = (n: number) => n.toLocaleString(getLocale(), { maximumFractionDigits: 2 });
export const fmtDate = (s: string) => { const d = new Date(s + "T00:00:00"); return isNaN(+d) ? s : d.toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" }); };
export const isImageUrl = (s: unknown) => typeof s === "string" && (/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(s) || /\/api\/files\/[^/]+\/[^/]+\.(png|jpe?g|gif|webp|avif|svg)/i.test(s));
export const fileNameOf = (s: string) => decodeURIComponent(s.split("?")[0].split("/").pop() ?? s);

/** Wert als lesbarer Text (CSV, Suche, Karten). */
export function plain(f: Field, v: any, people: any[]): string {
  if (v == null || v === "") return "";
  switch (f.type) {
    case "checkbox": return v ? tr("databaseView.ja") : "Nein";
    case "multiselect": return (Array.isArray(v) ? v : [v]).join("; ");
    case "person": { const p = people.find((x) => x.id === v); return p ? (p.nick ?? p.display_name) : String(v); }
    case "number": return typeof v === "number" ? String(v).replace(".", ",") : String(v);
    case "relation": return (Array.isArray(v) ? v : [v]).join("; ");
    default: return typeof v === "number" ? String(v).replace(".", ",") : typeof v === "boolean" ? (v ? tr("databaseView.ja") : tr("databaseView.nein")) : String(v);
  }
}
export const cellPlain = (f: Field, r: Row, people: any[]) => { const c = isCalc(f) ? r.computed?.[f.id] : null; return isErr(c) ? "#FEHLER" : plain(f, rv(r, f), people); };

/** Schützt Zellen vor Formel-Injektion in Excel/Sheets (Zahlen bleiben unverändert). */
export const csvGuard = (t: string, isNum: boolean) => (!isNum && /^[=+\-@\t\r]/.test(t) ? "'" + t : t);
export function downloadCsv(name: string, fields: Field[], rows: Row[], people: any[]) {
  const esc = (s: string) => /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  const cell = (f: Field, r: Row) => { const v = rv(r, f); return esc(csvGuard(cellPlain(f, r, people), typeof v === "number")); };
  const lines = [fields.map((f) => esc(csvGuard(f.name, false))).join(";"), ...rows.map((r) => fields.map((f) => cell(f, r)).join(";"))];
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "tabelle"}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------------------------------------------------------------- Filter & Sortierung
export type Filter = { id: number; field: string; op: string; value: string };
export type Sort = { field: string; dir: "asc" | "desc" } | null;

export function opsFor(t: string): { id: string; label: string; needsValue: boolean }[] {
  const empty = [{ id: "empty", label: tr("workspacedbShared.ist_leer"), needsValue: false }, { id: "notEmpty", label: tr("workspacedbShared.ist_nicht_leer"), needsValue: false }];
  switch (t) {
    case "number": case "formula": case "rollup": return [{ id: "eq", label: "=", needsValue: true }, { id: "gt", label: ">", needsValue: true }, { id: "lt", label: "<", needsValue: true }, { id: "contains", label: tr("workspacedbShared.enthaelt"), needsValue: true }, ...empty];
    case "date": return [{ id: "eq", label: tr("workspacedbShared.ist_am"), needsValue: true }, { id: "gt", label: "nach", needsValue: true }, { id: "lt", label: "vor", needsValue: true }, ...empty];
    case "select": case "person": return [{ id: "eq", label: "ist", needsValue: true }, { id: "ne", label: tr("workspacedbShared.ist_nicht"), needsValue: true }, ...empty];
    case "multiselect": return [{ id: "has", label: tr("workspacedbShared.enthaelt"), needsValue: true }, ...empty];
    case "checkbox": return [{ id: "on", label: tr("workspacedbShared.ist_an"), needsValue: false }, { id: "off", label: tr("workspacedbShared.ist_aus"), needsValue: false }];
    default: return [{ id: "contains", label: tr("workspacedbShared.enthaelt"), needsValue: true }, { id: "eq", label: tr("workspacedbShared.ist_genau"), needsValue: true }, ...empty];
  }
}

export function applyFilters(rows: Row[], fields: Field[], filters: Filter[], sort: Sort, people: any[]) {
  let out = rows.filter((r) => filters.every((fl) => {
    const f = fields.find((x) => x.id === fl.field); if (!f) return true;
    const v = rv(r, f);
    const isEmpty = v == null || v === "" || (Array.isArray(v) && !v.length);
    switch (fl.op) {
      case "empty": return isEmpty;
      case "notEmpty": return !isEmpty;
      case "on": return !!v;
      case "off": return !v;
      case "contains": return plain(f, v, people).toLowerCase().includes(fl.value.toLowerCase());
      case "has": return (Array.isArray(v) ? v : []).includes(fl.value);
      case "ne": return String(v ?? "") !== fl.value;
      case "eq": return f.type === "number" || (isCalc(f) && typeof v === "number") ? Number(v) === Number(fl.value) : f.type === "text" || f.type === "url" ? String(v ?? "").toLowerCase() === fl.value.toLowerCase() : String(v ?? "") === fl.value;
      case "gt": return !isEmpty && (f.type === "number" || typeof v === "number" ? Number(v) > Number(fl.value) : String(v) > fl.value);
      case "lt": return !isEmpty && (f.type === "number" || typeof v === "number" ? Number(v) < Number(fl.value) : String(v) < fl.value);
      default: return true;
    }
  }));
  if (sort) {
    const f = fields.find((x) => x.id === sort.field);
    if (f) {
      const key = (r: Row) => { const v = rv(r, f); if (f.type === "number" || typeof v === "number") return v == null || v === "" ? null : Number(v); if (f.type === "select") { const i = f.options?.indexOf(v) ?? -1; return v ? (i >= 0 ? i : 999) : null; } const s = plain(f, v, people); return s ? s.toLowerCase() : null; };
      out = [...out].sort((a, b) => {
        const x = key(a), y = key(b);
        if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1;
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "de", { numeric: true });
        return sort.dir === "asc" ? c : -c;
      });
    }
  }
  return out;
}
