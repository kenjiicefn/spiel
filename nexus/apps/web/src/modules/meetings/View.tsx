// Modul „Besprechungen“: Liste vergangener und laufender Besprechungen (Protokolle aus Calls) mit Suche; Detail rechts bzw. als eigene Seite am Handy.
import { t, fmtDateTime } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { NotebookPen, Plus, Search, X, Lock, Sparkles, ChevronLeft } from "lucide-react";
import { api } from "../../api";
import { Avatar, Badge, Button, PageHeader, Skeleton } from "../../components/ui";
import { HubEmpty } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { MOBILE_HEADER } from "../crm/shared";
import { useDeepLink } from "../../deeplink";
import { COLOR, fmtSpan, type Meeting } from "./shared";
import { NewMeetingDialog } from "./Dialogs";
import Detail from "./Detail";

export default function MeetingsView({ guild }: { guild: any }) {
  const gid: string = guild.id;
  const [items, setItems] = useState<Meeting[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [err, setErr] = useState("");
  const seq = useRef(0);
  const qRef = useRef(q); qRef.current = q;

  const load = useCallback(async () => {
    const my = ++seq.current;
    try {
      const r = await api<Meeting[]>(`/guilds/${gid}/meetings?limit=100${qRef.current.trim() ? `&q=${encodeURIComponent(qRef.current.trim())}` : ""}`);
      if (my === seq.current) { setItems(r); setErr(""); }
    } catch (e: any) { if (my === seq.current) { setErr(e.message); setItems([]); } }
  }, [gid]);
  useEffect(() => { setItems(null); load(); }, [gid, load]);
  useEffect(() => { try { if (sessionStorage.getItem("nexus.meetings.new")) { sessionStorage.removeItem("nexus.meetings.new"); setNewOpen(true); } } catch { /* ignore */ } }, []);
  useEffect(() => { const h = setTimeout(load, 220); return () => clearTimeout(h); }, [q, load]);
  useHubUpdates(gid, ["meetings"], load);
  useDeepLink({ hub: "meetings" }, (tg) => { if (tg.kind === "meeting") setSel(tg.id); });

  const live = items?.filter((m) => m.status === "live") ?? [];
  const past = items?.filter((m) => m.status !== "live") ?? [];

  const row = (m: Meeting) => (
    <button key={m.id} onClick={() => setSel(m.id)} data-testid="meeting-row" aria-current={sel === m.id}
      className={`press w-full text-left px-3.5 py-3 rounded-xl flex flex-col gap-1.5 transition-colors ${sel === m.id ? "bg-bg-active" : "hover:bg-bg-hover"}`}>
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[14px] font-medium text-fg-strong truncate flex-1">{m.title}</span>
        {m.status === "live" && <Badge tone="danger"><span className="w-1.5 h-1.5 rounded-full bg-danger animate-pulse" />{t("meetings.live")}</Badge>}
        {m.restricted && <Lock size={13} className="text-fg-subtle shrink-0" aria-label={t("meetings.restricted")} />}
        {!m.restricted && m.summary_status === "done" && <Sparkles size={13} className="text-brand shrink-0" aria-label={t("meetings.has_summary")} />}
      </div>
      <div className="text-[12px] text-fg-muted truncate">{m.status === "live" ? fmtDateTime(m.started_at) : fmtSpan(m)}</div>
      <div className="flex items-center gap-1.5">
        <div className="flex -space-x-1.5">{m.participants.filter((p) => p.consent === "granted").slice(0, 5).map((p) => <span key={p.user_id} className="rounded-full" style={{ boxShadow: "0 0 0 2px var(--bg-1)" }}><Avatar user={{ display_name: p.display_name, avatar_url: p.avatar_url }} size={20} /></span>)}</div>
        {!m.restricted && m.segment_count > 0 && <span className="text-[11.5px] text-fg-subtle">{t("meetings.segments", { count: m.segment_count })}</span>}
      </div>
    </button>
  );

  const showDetail = sel !== null;
  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0" data-testid="meetings-view">
      <PageHeader icon={<NotebookPen size={17} />} color={COLOR} title={t("meetings.title")} subtitle={t("meetings.subtitle")} className={MOBILE_HEADER}
        actions={<><div className="flex-1" /><Button size="sm" icon={<Plus size={15} />} onClick={() => setNewOpen(true)} data-testid="meeting-new">{t("meetings.new")}</Button></>} />
      <div className="flex-1 min-h-0 flex">
        <div className={`w-[360px] max-md:w-full shrink-0 flex flex-col min-h-0 ${showDetail ? "max-md:hidden" : ""}`} style={{ borderRight: "1px solid var(--separator)" }}>
          <div className="p-3 shrink-0">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" aria-hidden />
              <input className="field pl-9 pr-8" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("meetings.search_ph")} aria-label={t("meetings.search_ph")} data-testid="meeting-search" />
              {q && <button onClick={() => setQ("")} aria-label={t("meetings.clear")} className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md flex items-center justify-center text-fg-muted hover:bg-bg-hover"><X size={14} /></button>}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-4" data-testid="meeting-list">
            {items === null && <div className="flex flex-col gap-2 px-1">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[74px] rounded-xl" />)}</div>}
            {err && <div role="alert" className="text-[12.5px] text-danger px-3 py-2">{err}</div>}
            {items?.length === 0 && !err && (q.trim()
              ? <HubEmpty compact icon={<Search size={26} />} color={COLOR} title={t("meetings.no_hits")} text={t("meetings.no_hits_text")} />
              : <HubEmpty icon={<NotebookPen size={28} />} color={COLOR} title={t("meetings.empty_title")} text={t("meetings.empty_text")} actions={<Button size="sm" onClick={() => setNewOpen(true)}>{t("meetings.new")}</Button>} />)}
            {live.length > 0 && <div className="px-2 pt-1 pb-1 text-[11.5px] uppercase tracking-wide text-fg-subtle">{t("meetings.running")}</div>}
            {live.map(row)}
            {past.length > 0 && live.length > 0 && <div className="px-2 pt-3 pb-1 text-[11.5px] uppercase tracking-wide text-fg-subtle">{t("meetings.past")}</div>}
            {past.map(row)}
          </div>
        </div>
        <div className={`flex-1 min-w-0 flex flex-col min-h-0 ${showDetail ? "" : "max-md:hidden"}`}>
          {sel
            ? <>
                <button onClick={() => setSel(null)} className="md:hidden press h-11 px-4 flex items-center gap-1.5 text-[13px] text-fg-muted shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}><ChevronLeft size={16} />{t("meetings.back")}</button>
                <Detail key={sel} gid={gid} id={sel} q={q} onGone={() => { setSel(null); load(); }} onChanged={load} />
              </>
            : <div className="flex-1 flex items-center justify-center max-md:hidden"><HubEmpty compact icon={<NotebookPen size={24} />} color={COLOR} title={t("meetings.pick_title")} text={t("meetings.pick_text")} /></div>}
        </div>
      </div>
      {newOpen && <NewMeetingDialog gid={gid} onClose={() => setNewOpen(false)} onCreated={(m) => { load(); setSel(m.id); }} />}
    </div>
  );
}
