// Agent bearbeiten: Profil (Name, Aussehen, Rolle, Freigabe, Gedächtnis), Werkzeuge (Rechte pro Bereich, einzelne Werkzeuge) und Kanäle.
import { t, getLocale } from "../../i18n";
import { useEffect, useMemo, useState } from "react";
import { Bot, ChevronDown, Lock, ShieldCheck, Send, Hash, Sparkles } from "lucide-react";
import { api } from "../../api";
import { Badge, Input, Segmented, Textarea, Select, Toggle, Skeleton } from "../../components/ui";
import { Collapse } from "../../design/motion";
import { EMOJIS, SWATCHES, type Agent, type CatalogArea, type Level, type Mode } from "./shared";

export type Draft = {
  name: string; description: string; rolePrompt: string; color: string; emoji: string; enabled: boolean; requireApproval: boolean;
  memoryEnabled: boolean; memoryLimit: number; access: Record<string, "read" | "write">; deniedTools: string[]; channels: { channelId: string; mode: Mode }[];
};
export const toDraft = (a: Agent): Draft => ({
  name: a.name, description: a.description, rolePrompt: a.rolePrompt ?? "", color: a.color, emoji: a.emoji, enabled: a.enabled, requireApproval: a.requireApproval,
  memoryEnabled: a.memoryEnabled, memoryLimit: a.memoryLimit ?? 6000, access: { ...(a.access ?? {}) }, deniedTools: [...(a.deniedTools ?? [])],
  channels: a.channels.map((c) => ({ channelId: c.channelId, mode: c.mode })),
});

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const en = () => getLocale().startsWith("en");

// ------------------------------------------------------------------ Profil
export function ProfileTab({ d, set, disabled }: { d: Draft; set: (p: Partial<Draft>) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-6 max-w-[720px]">
      <section aria-labelledby="ag-look" className="flex flex-col gap-4">
        <h3 id="ag-look" className="section-label">{t("agents.sec_look")}</h3>
        <div className="flex items-start gap-4 max-sm:flex-col">
          <div className="shrink-0 w-[72px] h-[72px] rounded-full flex items-center justify-center text-white text-[30px] font-semibold shadow-2 select-none"
            style={{ background: `linear-gradient(135deg, ${d.color}, color-mix(in oklab, ${d.color} 70%, #fff))` }} aria-hidden>
            {d.emoji.trim() ? [...d.emoji.trim()].slice(0, 2).join("") : (d.name.trim()[0] ?? "A").toUpperCase()}
          </div>
          <div className="flex-1 min-w-0 w-full flex flex-col gap-3">
            <Input label={t("agents.f_name")} value={d.name} maxLength={40} disabled={disabled} onChange={(e) => set({ name: e.target.value })} placeholder={t("agents.f_name_ph")} data-testid="agent-name" />
            <div>
              <div className="text-[12.5px] text-fg-muted mb-1.5">{t("agents.f_color")}</div>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("agents.f_color")}>
                {SWATCHES.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={d.color === c} aria-label={c} disabled={disabled} onClick={() => set({ color: c })}
                    className="press w-8 h-8 rounded-full transition-shadow disabled:opacity-50" style={{ background: c, boxShadow: d.color === c ? `0 0 0 2px var(--bg-1), 0 0 0 4px ${c}` : "inset 0 0 0 1px rgb(0 0 0 / .12)" }} />
                ))}
              </div>
            </div>
            <div>
              <div className="text-[12.5px] text-fg-muted mb-1.5">{t("agents.f_emoji")}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" disabled={disabled} aria-pressed={d.emoji === e} onClick={() => set({ emoji: d.emoji === e ? "" : e })} aria-label={e}
                    className={cx("press w-9 h-9 rounded-[10px] text-[18px] flex items-center justify-center transition-colors disabled:opacity-50", d.emoji === e ? "bg-bg-active ring-2 ring-brand" : "hover:bg-bg-hover")}>{e}</button>
                ))}
                <input className="field !w-[88px] !h-9 text-center" value={d.emoji} maxLength={4} disabled={disabled} onChange={(e) => set({ emoji: e.target.value })} aria-label={t("agents.f_emoji_own")} placeholder={t("agents.f_emoji_own")} />
              </div>
            </div>
          </div>
        </div>
        <Input label={t("agents.f_desc")} hint={t("agents.f_desc_hint")} value={d.description} maxLength={300} disabled={disabled} onChange={(e) => set({ description: e.target.value })} placeholder={t("agents.f_desc_ph")} data-testid="agent-desc" />
      </section>

      <section aria-labelledby="ag-role" className="flex flex-col gap-2">
        <h3 id="ag-role" className="section-label">{t("agents.sec_role")}</h3>
        <Textarea value={d.rolePrompt} rows={9} maxLength={8000} disabled={disabled} onChange={(e: any) => set({ rolePrompt: e.target.value })} placeholder={t("agents.f_role_ph")} aria-label={t("agents.sec_role")} data-testid="agent-role" />
        <div className="flex items-center justify-between text-[12px] text-fg-subtle gap-3">
          <span>{t("agents.f_role_hint")}</span><span className="tabular-nums shrink-0">{d.rolePrompt.length} / 8000</span>
        </div>
      </section>

      <section aria-labelledby="ag-safe" className="flex flex-col gap-1">
        <h3 id="ag-safe" className="section-label mb-1">{t("agents.sec_safety")}</h3>
        <Toggle checked={d.requireApproval} onChange={(v) => !disabled && set({ requireApproval: v })} label={<span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-ok" />{t("agents.f_approval")}</span>} description={t("agents.f_approval_hint")} />
        <Toggle checked={d.memoryEnabled} onChange={(v) => !disabled && set({ memoryEnabled: v })} label={t("agents.f_memory")} description={t("agents.f_memory_hint")} />
        {d.memoryEnabled && (
          <div className="pl-1 pt-1 max-w-[320px]">
            <Select label={t("agents.f_memory_limit")} value={String(d.memoryLimit)} disabled={disabled} onChange={(e: any) => set({ memoryLimit: Number(e.target.value) })}>
              {[2000, 6000, 12000, 20000].map((n) => <option key={n} value={n}>{t("agents.chars", { n: n.toLocaleString(getLocale()) })}</option>)}
              {![2000, 6000, 12000, 20000].includes(d.memoryLimit) && <option value={d.memoryLimit}>{t("agents.chars", { n: d.memoryLimit })}</option>}
            </Select>
          </div>
        )}
        <Toggle checked={d.enabled} onChange={(v) => !disabled && set({ enabled: v })} label={t("agents.f_enabled")} description={t("agents.f_enabled_hint")} />
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ Werkzeuge
export function ToolsTab({ gid, d, set, disabled }: { gid: string; d: Draft; set: (p: Partial<Draft>) => void; disabled?: boolean }) {
  const [areas, setAreas] = useState<CatalogArea[] | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { let on = true; api<{ areas: CatalogArea[] }>(`/guilds/${gid}/agent-catalog`).then((r) => on && setAreas(r.areas)).catch((e) => on && setErr(e.message)); return () => { on = false; }; }, [gid]);

  const setLevel = (id: string, v: Level) => {
    const access = { ...d.access };
    if (v === "none") delete access[id]; else access[id] = v;
    set({ access });
  };
  const toggleTool = (name: string, on: boolean) => set({ deniedTools: on ? d.deniedTools.filter((x) => x !== name) : [...new Set([...d.deniedTools, name])] });
  const total = useMemo(() => (areas ?? []).reduce((n, a) => n + a.tools.filter((x) => { const l = d.access[a.id]; return (l === "write" || (l === "read" && x.level === "read")) && !d.deniedTools.includes(x.name); }).length, 0), [areas, d.access, d.deniedTools]);

  if (err) return <div role="alert" className="text-[13px] text-danger">{err}</div>;
  if (!areas) return <div className="flex flex-col gap-2 max-w-[760px]">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-[62px] rounded-xl" />)}</div>;
  return (
    <div className="flex flex-col gap-3 max-w-[760px]" data-testid="agent-tools">
      <div className="text-[13px] text-fg-muted leading-relaxed">{t("agents.tools_intro")}</div>
      <div className="flex items-center gap-2 text-[12.5px] text-fg-subtle"><Sparkles size={13} className="text-claude" />{t("agents.tools_count", { n: total })}</div>
      {areas.map((a) => {
        const lvl = (d.access[a.id] ?? "none") as Level;
        const isOpen = open === a.id;
        const active = a.tools.filter((x) => (lvl === "write" || (lvl === "read" && x.level === "read")) && !d.deniedTools.includes(x.name)).length;
        return (
          <div key={a.id} className="surface rounded-[14px] overflow-hidden" data-testid={`area-${a.id}`}>
            <div className="flex items-center gap-3 px-4 py-3 max-sm:flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium text-fg-strong">{en() ? a.labelEn : a.label}</div>
                <div className="text-[12px] text-fg-subtle truncate">{en() ? a.hintEn : a.hint}</div>
              </div>
              <Segmented<Level> size="sm" value={lvl} onChange={(v) => !disabled && setLevel(a.id, v)}
                options={[{ value: "none", label: t("agents.lvl_none") }, { value: "read", label: t("agents.lvl_read") }, { value: "write", label: t("agents.lvl_write") }]} />
              <button type="button" onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen} aria-label={t("agents.tools_show", { name: en() ? a.labelEn : a.label })}
                className="press h-8 px-2 rounded-lg text-[12px] text-fg-muted hover:bg-bg-hover flex items-center gap-1 tabular-nums">
                {lvl === "none" ? a.tools.length : active}/{a.tools.length}<ChevronDown size={14} className={cx("transition-transform", isOpen && "rotate-180")} />
              </button>
            </div>
            <Collapse open={isOpen}>
              <div className="px-4 pb-3 pt-1 flex flex-col divide-y divide-[var(--separator)]" style={{ borderTop: "1px solid var(--separator)" }}>
                {a.tools.map((x) => {
                  const allowedByLevel = lvl === "write" || (lvl === "read" && x.level === "read");
                  const on = allowedByLevel && !d.deniedTools.includes(x.name);
                  return (
                    <label key={x.name} className={cx("flex items-start gap-3 py-2.5 text-left", allowedByLevel && !disabled ? "cursor-pointer" : "opacity-60")}>
                      <input type="checkbox" className="mt-1 accent-[var(--brand)]" checked={on} disabled={!allowedByLevel || disabled} onChange={(e) => toggleTool(x.name, e.target.checked)} aria-label={x.name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <code className="text-[12.5px] text-fg-strong">{x.name}</code>
                          <Badge tone={x.level === "write" ? "warn" : "neutral"}>{x.level === "write" ? t("agents.lvl_write") : t("agents.lvl_read")}</Badge>
                          {x.external && <Badge tone="info"><Send size={10} />{t("agents.badge_external")}</Badge>}
                          {x.approval && <Badge tone="danger"><Lock size={10} />{t("agents.badge_approval")}</Badge>}
                        </div>
                        <div className="text-[12px] text-fg-subtle leading-snug mt-0.5 line-clamp-2">{x.description}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </Collapse>
          </div>
        );
      })}
      <div className="text-[12px] text-fg-subtle leading-relaxed flex gap-2"><ShieldCheck size={14} className="shrink-0 mt-0.5 text-ok" />{t("agents.tools_never")}</div>
    </div>
  );
}

// ------------------------------------------------------------------ Kanäle
export function ChannelsTab({ guild, d, set, disabled }: { guild: any; d: Draft; set: (p: Partial<Draft>) => void; disabled?: boolean }) {
  const chans: any[] = (guild.channels ?? []).filter((c: any) => ["text", "claude"].includes(c.type));
  const modeOf = (id: string): "off" | Mode => d.channels.find((c) => c.channelId === id)?.mode ?? "off";
  const setMode = (id: string, m: "off" | Mode) => set({ channels: m === "off" ? d.channels.filter((c) => c.channelId !== id) : [...d.channels.filter((c) => c.channelId !== id), { channelId: id, mode: m }] });
  const none = d.channels.length === 0;
  return (
    <div className="flex flex-col gap-3 max-w-[720px]" data-testid="agent-channels">
      <div className={cx("rounded-[14px] px-4 py-3 text-[13px] leading-relaxed flex gap-2.5", none ? "bg-brand/10 text-fg" : "surface text-fg-muted")}>
        <Bot size={16} className="shrink-0 mt-0.5 text-brand" />
        <span>{none ? t("agents.ch_none") : t("agents.ch_some")}</span>
      </div>
      {chans.length === 0 && <div className="text-[13px] text-fg-muted">{t("agents.ch_empty")}</div>}
      <div className="surface rounded-[14px] divide-y divide-[var(--separator)]">
        {chans.map((c) => (
          <div key={c.id} data-testid={`ch-row-${c.name}`} className="flex items-center gap-3 px-4 py-2.5 max-sm:flex-wrap">
            <span className="w-7 h-7 rounded-lg flex items-center justify-center bg-bg-hover text-fg-muted shrink-0">{c.type === "claude" ? <Sparkles size={14} className="text-claude" /> : <Hash size={14} />}</span>
            <div className="min-w-0 flex-1 text-[13.5px] text-fg-strong truncate">{c.name}{c.type === "claude" && <span className="ml-2 text-[11.5px] text-fg-subtle">{t("agents.ch_claude_kind")}</span>}</div>
            <Segmented<"off" | Mode> size="sm" value={modeOf(c.id)} onChange={(v) => !disabled && setMode(c.id, v)}
              options={[{ value: "off", label: t("agents.mode_off") }, { value: "mention", label: t("agents.mode_mention") }, { value: "auto", label: t("agents.mode_auto") }]} />
          </div>
        ))}
      </div>
      <div className="text-[12px] text-fg-subtle leading-relaxed">{t("agents.ch_hint_auto")}</div>
    </div>
  );
}

