// Agent-Auswahl in der Kopfzeile eines Claude-Kanals: „Mit wem sprichst du?“ – normales Claude oder ein benannter Agent (nur für dich).
import { t } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Check, ChevronDown, Sparkles } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Avatar, toast } from "../../components/ui";
import { Floating } from "../../chat/Floating";
import { playUi } from "../../design/sounds";
import { useHubUpdates } from "../tasks/shared";
import type { Agent } from "./shared";

type Resp = { agents: Agent[]; pick: string | null; canUse: boolean };

export function AgentPicker({ channelId }: { channelId: string }) {
  // Primitive Werte auswählen (ein neues Objekt pro Aufruf würde endlos neu rendern)
  const gidOf = useStore((s) => s.guilds.find((g: any) => g.channels.some((x: any) => x.id === channelId))?.id as string | undefined);
  const isClaude = useStore((s) => {
    const g = s.guilds.find((x: any) => x.channels.some((c: any) => c.id === channelId));
    const c = g?.channels.find((x: any) => x.id === channelId);
    const parent = c?.type === "thread" ? g?.channels.find((x: any) => x.id === c.parent_id) : c;
    return parent?.type === "claude";
  });
  const found = gidOf ? { gid: gidOf, claude: isClaude } : null;
  const [r, setR] = useState<Resp | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const ok = !!found?.claude;
  const load = useCallback(() => { if (ok) api<Resp>(`/channels/${channelId}/agents`).then(setR).catch(() => setR(null)); }, [channelId, ok]);
  useEffect(() => { setR(null); setOpen(false); load(); }, [load]);
  useHubUpdates(found?.gid ?? "", ["agents"], load);
  if (!ok || !r || !r.agents.length) return null;

  const cur = r.agents.find((a) => a.id === r.pick) ?? null;
  const choose = async (id: string | null) => {
    setBusy(true);
    try { const x = await api<{ agentId: string | null }>(`/channels/${channelId}/agent-pick`, { method: "PUT", body: { agentId: id } }); setR({ ...r, pick: x.agentId }); playUi("tap"); setOpen(false); }
    catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy(false);
  };
  const row = (selected: boolean, onClick: () => void, icon: React.ReactNode, title: string, sub: string, key: string) => (
    <button key={key} type="button" role="menuitemradio" aria-checked={selected} onClick={onClick} disabled={busy} data-testid={`pick-${key}`}
      className="press w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-bg-hover transition-colors disabled:opacity-60">
      {icon}
      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium text-fg-strong truncate">{title}</span><span className="block text-[12px] text-fg-muted truncate">{sub}</span></span>
      {selected && <Check size={15} className="text-brand shrink-0" />}
    </button>
  );
  return (
    <>
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} title={t("agents.pick_tooltip")} data-testid="agent-picker"
        className="press inline-flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-full text-[13px] font-medium border border-[var(--separator)] hover:bg-bg-hover transition-colors max-w-[200px]">
        {cur ? <Avatar user={{ display_name: cur.name, avatar_url: cur.avatarUrl, accent_color: cur.color }} size={24} />
          : <span className="w-6 h-6 rounded-full flex items-center justify-center text-white" style={{ background: "linear-gradient(135deg,#e08a6a,#c4623f)" }}><Sparkles size={12} /></span>}
        <span className="truncate text-fg-strong max-sm:hidden">{cur ? cur.name : "Claude"}</span>
        <ChevronDown size={14} className="text-fg-subtle shrink-0" />
      </button>
      {open && (
        <Floating anchor={btn.current} onClose={() => setOpen(false)} placement="bottom-end">
          <div role="menu" aria-label={t("agents.pick_tooltip")} className="glass-strong rounded-2xl shadow-3 p-1.5 w-[300px] max-w-[calc(100vw-24px)]">
            <div className="px-3 pt-1.5 pb-1 text-[11.5px] text-fg-subtle">{t("agents.pick_title2")}</div>
            {row(!cur, () => choose(null), <span className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: "linear-gradient(135deg,#e08a6a,#c4623f)" }}><Sparkles size={15} /></span>, "Claude", t("agents.pick_default"), "claude")}
            {r.agents.map((a) => row(cur?.id === a.id, () => choose(a.id), <Avatar user={{ display_name: a.name, avatar_url: a.avatarUrl, accent_color: a.color }} size={32} />, a.name, a.description || t("agents.no_desc"), a.id))}
            <div className="px-3 pt-2 pb-1.5 text-[11.5px] text-fg-subtle flex gap-1.5 leading-snug"><Bot size={12} className="mt-0.5 shrink-0" />{t("agents.pick_note")}</div>
          </div>
        </Floating>
      )}
    </>
  );
}
