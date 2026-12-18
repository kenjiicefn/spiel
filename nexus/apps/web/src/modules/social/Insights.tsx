// Auswertung + Protokoll: Beiträge je Status/Plattform, Wochenverlauf, Zustellquote, Freigabedauer, beliebte Zeiten, Hashtags; Veröffentlichungsprotokoll.
import { t, getLocale } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { BarChart3, Send, CircleCheck, Clock, Info, ScrollText } from "lucide-react";
import { api, getSocket } from "../../api";
import { Segmented, Skeleton, Stat, StatGrid, Badge } from "../../components/ui";
import { PLATFORM, PlatformDot, cx, type PlatformId } from "./shared";

type A = {
  days: number; totals: { posts: number; published: number; planned: number; open: number }; perPlatform: { platform: PlatformId; posts: number; published: number }[]; weekly: { week: string; n: number }[];
  deliveries: { total: number; sent: number; failed: number; pending: number; avg_attempts: number }; approvals: { n: number; avg_hours: number }; bestSlots: { dow: number; hour: number; n: number }[];
  hashtags: { tag: string; count: number }[]; failures: { platform: string; n: number }[]; note: string;
};
type Log = { id: string; post_id: string | null; platform: string | null; level: "info" | "warn" | "error"; message: string; at: string; title: string | null };
const DOW = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export default function Insights({ gid, onOpenPost }: { gid: string; onOpenPost: (id: string) => void }) {
  const [days, setDays] = useState("90");
  const [a, setA] = useState<A | null>(null);
  const [log, setLog] = useState<Log[] | null>(null);
  const [lvl, setLvl] = useState<"all" | "error">("all");
  const load = useCallback(() => {
    api<A>(`/guilds/${gid}/social/analytics?days=${days}`).then(setA).catch(() => setA(null));
    api<Log[]>(`/guilds/${gid}/social/log?limit=60${lvl === "error" ? "&level=error" : ""}`).then(setLog).catch(() => setLog([]));
  }, [gid, days, lvl]);
  useEffect(() => {
    load();
    const s = getSocket();
    const h = (e: any) => { if (e?.guildId === gid && e?.module === "social") load(); };
    s.on("hub:update", h);
    return () => { s.off("hub:update", h); };
  }, [gid, load]);
  const maxW = Math.max(1, ...(a?.weekly.map((w) => w.n) ?? [1]));
  const rate = a && a.deliveries.total ? Math.round((a.deliveries.sent / Math.max(1, a.deliveries.sent + a.deliveries.failed)) * 100) : null;
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-5" data-testid="insights-view">
      <div className="flex items-center mb-4 gap-3"><div className="text-[13px] text-fg-muted flex-1">{t("socialInsights.planung_freigabe_und_zustellung_deiner")}</div>
        <Segmented size="sm" value={days} onChange={setDays} options={[{ value: "30", label: t("charts.30_tage") }, { value: "90", label: t("charts.90_tage") }, { value: "365", label: t("invoicesReports.jahr") }]} /></div>
      {!a ? <StatGrid>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 !rounded-2xl" />)}</StatGrid> : (
        <>
          <StatGrid min={170}>
            <Stat label={t("socialCampaigns.beitraege")} value={a.totals.posts} hint={`${a.totals.open} offen · ${a.totals.planned} geplant`} icon={BarChart3} color="#bf5af2" />
            <Stat label={t("socialInsights.veroeffentlicht")} value={a.totals.published} icon={CircleCheck} color="#30d158" />
            <Stat label={t("socialInsights.zustellquote")} value={rate == null ? "–" : `${rate} %`} hint={a.deliveries.total ? `${a.deliveries.sent} gesendet · ${a.deliveries.failed} fehlgeschlagen${a.deliveries.pending ? ` · ${a.deliveries.pending} offen` : ""}` : t("socialInsights.noch_nichts_per_api_gesendet")} icon={Send} color="#0a84ff" />
            <Stat label={t("socialInsights.freigabedauer")} value={a.approvals.n ? `${a.approvals.avg_hours.toLocaleString(getLocale())} h` : "–"} hint={a.approvals.n ? `${a.approvals.n} Freigaben` : t("socialInsights.noch_keine_freigabe")} icon={Clock} color="#ff9f0a" />
          </StatGrid>
          <div className="grid gap-4 mt-4 lg:grid-cols-2">
            <div className="surface p-4">
              <div className="section-label mb-3">{t("socialInsights.veroeffentlicht_pro_woche")}</div>
              {a.weekly.length ? (
                <div className="flex items-end gap-1.5 h-28" role="img" aria-label={t("socialInsights.veroeffentlichte_beitraege_pro_woche")}>
                  {a.weekly.map((w) => <div key={w.week} className="flex-1 min-w-[6px] flex flex-col justify-end items-center gap-1" title={`Woche ab ${new Date(w.week).toLocaleDateString(getLocale())}: ${w.n}`}>
                    <span className="text-[10px] text-fg-muted tabular-nums">{w.n}</span><div className="w-full rounded-t-md" style={{ height: `${(w.n / maxW) * 80}px`, minHeight: 3, background: "#bf5af2" }} /></div>)}
                </div>
              ) : <div className="text-[12.5px] text-fg-muted py-6 text-center">{t("socialInsights.noch_nichts_veroeffentlicht")}</div>}
            </div>
            <div className="surface p-4">
              <div className="section-label mb-3">{t("socialInsights.nach_plattform")}</div>
              {a.perPlatform.length ? <div className="grid gap-2">{a.perPlatform.map((p) => (
                <div key={p.platform} className="flex items-center gap-2.5 text-[12.5px]"><PlatformDot id={p.platform} size={18} /><span className="w-[84px] text-fg truncate">{PLATFORM[p.platform]?.label ?? p.platform}</span>
                  <div className="flex-1 h-2 rounded-full bg-bg-3 overflow-hidden"><div className="h-full" style={{ width: `${(p.published / Math.max(1, p.posts)) * 100}%`, background: PLATFORM[p.platform]?.color }} /></div>
                  <span className="text-fg-muted tabular-nums w-[58px] text-right">{p.published}/{p.posts}</span></div>))}</div> : <div className="text-[12.5px] text-fg-muted py-6 text-center">{t("socialInsights.keine_daten")}</div>}
            </div>
            <div className="surface p-4">
              <div className="section-label mb-3">{t("socialInsights.beliebteste_planzeiten")}</div>
              {a.bestSlots.length ? <ul className="grid gap-1.5">{a.bestSlots.map((s, i) => <li key={i} className="flex items-center text-[13px]"><span className="text-fg w-[110px]">{DOW[s.dow - 1]}, {String(s.hour).padStart(2, "0")}:00 Uhr</span><span className="text-fg-muted tabular-nums">{t("plural.posts", { count: s.n })}</span></li>)}</ul> : <div className="text-[12.5px] text-fg-muted py-4 text-center">{t("socialInsights.plane_beitraege_mit_termin_dann")}</div>}
            </div>
            <div className="surface p-4">
              <div className="section-label mb-3">{t("socialInsights.haeufige_hashtags")}</div>
              {a.hashtags.length ? <div className="flex flex-wrap gap-1.5">{a.hashtags.map((h) => <span key={h.tag} className="h-6 px-2 rounded-md text-[12px] bg-bg-3 text-fg border border-[var(--separator)] inline-flex items-center">#{h.tag}<span className="text-fg-muted ml-1 tabular-nums">{h.count}</span></span>)}</div> : <div className="text-[12.5px] text-fg-muted py-4 text-center">{t("socialInsights.noch_keine_hashtags")}</div>}
            </div>
          </div>
          <div className="flex gap-2 text-[12px] text-fg-muted mt-3"><Info size={14} className="shrink-0 mt-px" />{a.note}</div>
        </>
      )}
      <div className="flex items-center mt-6 mb-2 gap-3"><div className="section-label flex items-center gap-1.5 flex-1"><ScrollText size={13} />{t("socialInsights.veroeffentlichungsprotokoll")}</div>
        <Segmented size="sm" value={lvl} onChange={setLvl} options={[{ value: "all", label: t("socialInsights.alles") }, { value: "error", label: t("socialInsights.nur_fehler") }]} /></div>
      <div className="surface overflow-hidden" data-testid="social-log">
        {!log ? <Skeleton className="h-24" /> : !log.length ? <div className="text-[12.5px] text-fg-muted text-center py-8">{t("socialInsights.noch_keine_eintraege_hier_erscheinen")}</div> : log.map((l) => (
          <div key={l.id} className="flex items-start gap-2.5 px-3.5 py-2 border-b last:border-0 border-[var(--separator)] text-[12.5px]">
            <span className={cx("w-1.5 h-1.5 rounded-full mt-[6px] shrink-0", l.level === "error" ? "bg-danger" : l.level === "warn" ? "bg-warn" : "bg-ok")} />
            <div className="min-w-0 flex-1 break-words"><span className="text-fg">{l.platform ? <b className="font-medium">{PLATFORM[l.platform as PlatformId]?.label ?? l.platform}: </b> : null}{l.message}</span>
              {l.post_id && <button className="ml-2 text-brand hover:underline" onClick={() => onOpenPost(l.post_id!)}>{l.title || t("socialInsights.beitrag")}</button>}</div>
            {l.level === "error" && <Badge tone="danger">{t("designsounds.fehler")}</Badge>}
            <span className="text-fg-muted tabular-nums shrink-0">{new Date(l.at).toLocaleString(getLocale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
          </div>))}
      </div>
    </div>
  );
}
