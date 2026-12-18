// Team-Stand → Aktivität: Feed pro Person und gesamt mit Zeitraum, Person und Kategorien. Nur Objekte, die du sehen darfst, und nur, was die Person teilt.
import { t } from "../../i18n";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckSquare, Receipt, Building2, Mail, BookOpen, Zap, Bot, Sparkles, Lock, Loader2, AlertTriangle, ShieldCheck } from "lucide-react";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, Skeleton } from "../../components/ui";
import { openTarget, type DeepKind } from "../../deeplink";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { type Category, type FeedEvent, type FeedResult, type RangeId, type Link, CATEGORIES, dayLabel, fmtClock } from "./standApi";

export const CAT_META: Record<Category, { icon: typeof CheckSquare; color: string }> = {
  tasks: { icon: CheckSquare, color: "#5e5ce6" }, invoices: { icon: Receipt, color: "#ff9f0a" }, customers: { icon: Building2, color: "#0a84ff" }, mail: { icon: Mail, color: "#30b0c7" },
  wiki: { icon: BookOpen, color: "#32ade6" }, automation: { icon: Zap, color: "#14c8a8" }, agents: { icon: Bot, color: "#d97757" }, claude: { icon: Sparkles, color: "#d97757" },
};
const RANGE_OPTIONS: { v: RangeId; k: string }[] = [
  { v: "today", k: "teamstand.range.today" }, { v: "yesterday", k: "teamstand.range.yesterday" }, { v: "week", k: "teamstand.range.week" }, { v: "last_week", k: "teamstand.range.last_week" },
  { v: "7d", k: "teamstand.range.7d" }, { v: "30d", k: "teamstand.range.30d" }, { v: "custom", k: "teamstand.range.custom" },
];
const DEEP: Record<string, DeepKind> = { task: "task", company: "company", contact: "contact", deal: "deal", document: "document", wiki: "wiki" };
const HUB_DEFAULT: Record<string, string> = { mail: "mail", automation: "automations", agent: "agents" };

/** Öffnet das Objekt hinter einem Ereignis (Deep-Link) bzw. das Modul. */
export function openLink(gid: string, l: Link) {
  if (!l) return;
  const kind = DEEP[l.kind];
  if (kind && l.id) openTarget({ guildId: gid, channelId: l.hub ? `hub:${l.hub}` : l.channelId ?? null, kind, id: l.id });
  else if (HUB_DEFAULT[l.kind] || l.hub) useStore.getState().select(gid, `hub:${l.hub ?? HUB_DEFAULT[l.kind]}`);
}

export function eventText(e: FeedEvent): { label: string; extra: string } {
  const label = t(`teamstand.kind.${e.kind}`);
  let extra = "";
  if (e.kind === "task.status") extra = t(`teamstand.status.${e.detail}`);
  else if (e.kind === "task.assigned") extra = e.detail ? `→ ${e.detail}` : "";
  else if (e.kind === "crm.note") extra = e.detail ? t(`teamstand.crmtype.${e.detail}`) : "";
  else if (e.kind === "automation.changed") extra = e.detail ? t(`teamstand.autoact.${e.detail}`) : "";
  else if (e.kind === "claude.run") { const [n, st] = String(e.detail ?? "0").split("|"); extra = t("teamstand.claude.actions", { count: Number(n) || 0 }) + (st ? ` · ${t("teamstand.claude.failed_short")}` : ""); }
  else if (e.detail) extra = e.detail;
  return { label, extra };
}

function Row({ e, i, gid }: { e: FeedEvent; i: number; gid: string }) {
  const m = CAT_META[e.category];
  const { label, extra } = eventText(e);
  const Icon = m.icon;
  const who = e.actor ?? t("teamstand.system");
  const clickable = !!e.link && (!!DEEP[e.link.kind] || !!e.link.hub || !!HUB_DEFAULT[e.link.kind]);
  const body = (
    <>
      <span className="w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0" style={{ background: `color-mix(in oklab, ${m.color} 18%, transparent)`, color: m.color }} aria-hidden><Icon size={16} /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] text-fg leading-snug">
          <b className="text-fg-strong font-semibold">{who}</b> <span className="text-fg-muted">{label}</span>
          {e.title && <> <span className="text-fg-strong">{e.title}</span></>}
          {extra && <span className="text-fg-muted"> · {extra}</span>}
        </div>
        <div className="text-[11.5px] text-fg-subtle mt-0.5">{t(`teamstand.cat.${e.category}`)}</div>
      </div>
      <time className="text-[12px] text-fg-subtle tabular-nums shrink-0" dateTime={e.at}>{fmtClock(e.at)}</time>
    </>
  );
  const cls = "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left min-h-11";
  return (
    <li {...rise(i)} className={rise(i).className} data-event={e.kind}>
      {clickable
        ? <button type="button" onClick={() => openLink(gid, e.link)} className={`${cls} hover:bg-bg-hover press`} title={t("teamstand.open_object")}>{body}</button>
        : <div className={cls}>{body}</div>}
    </li>
  );
}

export default function Feed({ guild, onPrivacy, focusPerson }: { guild: any; onPrivacy: () => void; focusPerson?: string | null }) {
  const gid = guild.id as string;
  const [range, setRange] = useState<RangeId>("today");
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [person, setPerson] = useState<string>(focusPerson ?? "");
  const [cats, setCats] = useState<Category[]>([]);
  const [data, setData] = useState<FeedResult | null>(null);
  const [more, setMore] = useState<FeedEvent[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => { if (focusPerson !== undefined && focusPerson !== null) setPerson(focusPerson); }, [focusPerson]);

  const qs = useMemo(() => {
    const q = new URLSearchParams({ range, limit: "40" });
    if (range === "custom") { if (from) q.set("from", from); if (to) q.set("to", to); }
    if (person) q.set("person", person);
    if (cats.length) q.set("categories", cats.join(","));
    return q;
  }, [range, from, to, person, cats]);

  const load = useCallback(async () => {
    const my = ++seq.current;
    try {
      const r = await api<FeedResult>(`/guilds/${gid}/team/feed?${qs}`);
      if (my !== seq.current) return;
      setData(r); setMore([]); setNext(r.next); setErr("");
    } catch (e: any) { if (my === seq.current) setErr(e.message); }
  }, [gid, qs]);
  useEffect(() => { setData(null); load(); }, [load]);
  // Live: bei Änderungen in den beteiligten Modulen neu laden (höchstens alle 2 s)
  const last = useRef(0);
  useHubUpdates(gid, ["tasks", "crm", "invoices", "mail", "automations", "agents", "team", "meetings"], () => { if (Date.now() - last.current > 2000) { last.current = Date.now(); load(); } });

  const loadMore = async () => {
    if (!next) return;
    setBusy(true);
    try {
      const q = new URLSearchParams(qs); q.set("before", next);
      const r = await api<FeedResult>(`/guilds/${gid}/team/feed?${q}`);
      setMore((m) => [...m, ...r.events]); setNext(r.next);
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  const events = useMemo(() => (data ? [...data.events, ...more] : []), [data, more]);
  const groups = useMemo(() => {
    const out: { day: string; items: FeedEvent[] }[] = [];
    for (const e of events) { const d = dayLabel(e.at); const g = out[out.length - 1]; if (g && g.day === d) g.items.push(e); else out.push({ day: d, items: [e] }); }
    return out;
  }, [events]);
  const toggle = (c: Category) => setCats((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]));
  let idx = 0;

  return (
    <section className="flex flex-col gap-4" aria-label={t("teamstand.tab.feed")} data-testid="team-feed">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block text-[12px] text-fg-muted">
          <span className="block mb-1">{t("teamstand.filter.range")}</span>
          <select className="field appearance-none pr-8 h-9 min-w-[150px]" value={range} onChange={(e) => setRange(e.target.value as RangeId)} aria-label={t("teamstand.filter.range")} data-testid="feed-range">
            {RANGE_OPTIONS.map((o) => <option key={o.v} value={o.v}>{t(o.k)}</option>)}
          </select>
        </label>
        {range === "custom" && (
          <>
            <label className="block text-[12px] text-fg-muted"><span className="block mb-1">{t("teamstand.filter.from")}</span><input type="date" className="field h-9" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} /></label>
            <label className="block text-[12px] text-fg-muted"><span className="block mb-1">{t("teamstand.filter.to")}</span><input type="date" className="field h-9" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} /></label>
          </>
        )}
        <label className="block text-[12px] text-fg-muted">
          <span className="block mb-1">{t("teamstand.filter.person")}</span>
          <select className="field appearance-none pr-8 h-9 min-w-[160px]" value={person} onChange={(e) => setPerson(e.target.value)} aria-label={t("teamstand.filter.person")} data-testid="feed-person">
            <option value="">{t("teamstand.filter.everyone")}</option>
            {(data?.people ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}{p.isMe ? ` (${t("teamTaskWork.du")})` : ""}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("teamstand.filter.categories")}>
        {CATEGORIES.map((c) => {
          const m = CAT_META[c]; const on = cats.includes(c); const n = data?.counts[c];
          return (
            <button key={c} type="button" aria-pressed={on} onClick={() => toggle(c)} data-cat={c}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-[12.5px] font-medium border transition-colors max-md:min-h-11 ${on ? "text-fg-strong" : "text-fg-muted hover:text-fg border-[var(--separator)]"}`}
              style={on ? { background: `color-mix(in oklab, ${m.color} 18%, transparent)`, borderColor: `color-mix(in oklab, ${m.color} 55%, transparent)` } : undefined}>
              <m.icon size={13} style={{ color: m.color }} />{t(`teamstand.cat.${c}`)}{n ? <span className="text-fg-subtle tabular-nums">{n}</span> : null}
            </button>
          );
        })}
        {cats.length > 0 && <button type="button" className="h-8 px-2 text-[12.5px] text-brand" onClick={() => setCats([])}>{t("teamstand.filter.reset")}</button>}
      </div>

      {!data && !err && <div className="space-y-2" aria-busy="true" aria-label={t("app.laedt")}>{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 !rounded-xl" />)}</div>}
      {err && !data && <div className="py-10 text-center"><AlertTriangle className="mx-auto text-danger mb-2" size={22} /><div className="text-[13.5px] text-fg-muted">{err}</div><Button kind="secondary" className="mt-3" onClick={load}>{t("chatCodePanel.nochmal_versuchen")}</Button></div>}
      {data && events.length === 0 && (
        <HubEmpty icon={<Sparkles size={30} />} color="#5e5ce6" title={t("teamstand.feed.empty_title")} text={t("teamstand.feed.empty_text")}
          actions={<Button kind="secondary" icon={<ShieldCheck size={15} />} onClick={onPrivacy}>{t("teamstand.privacy.open")}</Button>} />
      )}
      {groups.map((g) => (
        <div key={g.day}>
          <h3 className="section-label px-1 mb-1">{g.day}</h3>
          <ul className="surface p-1.5 space-y-0.5">{g.items.map((e) => <Row key={e.id} e={e} i={idx++} gid={gid} />)}</ul>
        </div>
      ))}
      {next && <div className="text-center"><Button kind="secondary" onClick={loadMore} disabled={busy} icon={busy ? <Loader2 size={14} className="animate-spin" /> : undefined}>{t("teamstand.feed.more")}</Button></div>}
      {data && data.hiddenPeople > 0 && (
        <p className="text-[12px] text-fg-subtle flex items-start gap-1.5"><Lock size={12} className="mt-0.5 shrink-0" />{t("teamstand.feed.hidden_note", { count: data.hiddenPeople })}</p>
      )}
    </section>
  );
}
