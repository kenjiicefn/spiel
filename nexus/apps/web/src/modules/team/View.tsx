// Modul „Team-Stand“: wer arbeitet woran – Aufgabe, Branch, letzter Commit, Claude läuft, geänderte Dateien, Konflikte. Nur Metadaten, live über hub:update.
import { t as tr } from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, GitBranch, GitCommit, Bot, Loader2, AlertTriangle, RefreshCw, FileText, ChevronDown, CheckCircle2, Clock, ShieldCheck, Lock, Phone, BellOff, Circle, History, ListFilter } from "lucide-react";
import { api } from "../../api";
import { Button, Badge, Avatar, PageHeader, PageBody, Skeleton, Tabs, toast } from "../../components/ui";
import { MOBILE_HEADER } from "../crm/shared";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { type Person, type TeamStatus, STATE_TEXT, relTime, useNow } from "./shared";
import { HUB_MODULES } from "..";
import { type Board, type BoardPerson, useMyPrefs } from "./standApi";
import Feed, { openLink } from "./Feed";
import ClaudeTab from "./ClaudeTab";
import Review from "./Review";
import PrivacySheet from "./Privacy";

const COLOR = "#5e5ce6";

function PersonCard({ p, i, now, gid, b, onFeed }: { p: Person & { hidden?: boolean }; i: number; now: number; gid: string; b?: BoardPerson; onFeed: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const w = p.current;
  const files = all ? p.files : p.files.slice(0, 6);
  const conflict = new Set(p.conflictFiles);
  return (
    <article {...rise(i)} className={`surface p-4 min-w-0 ${rise(i).className}`} aria-label={tr("teamView.arbeitsstand_von_name", { name: p.name })} data-person={p.name}
      style={p.conflictFiles.length ? { boxShadow: "0 0 0 1.5px color-mix(in oklab, var(--warn) 65%, transparent)" } : undefined}>
      <header className="flex items-center gap-3 min-w-0">
        <Avatar user={p} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0"><span className="font-semibold text-fg-strong truncate">{p.name}</span>{p.isMe && <Badge tone="neutral">{tr("teamTaskWork.du")}</Badge>}</div>
          <div className="text-[12.5px] text-fg-muted flex items-center gap-1.5"><Clock size={12} />{p.lastActivityAt ? `Aktiv ${relTime(p.lastActivityAt, now)}` : tr("teamView.noch_keine_aktivitaet")}</div>
        </div>
        {b?.presence && <PresenceChip pr={b.presence} />}
        {p.claudeRunning ? <Badge tone="info"><Loader2 size={11} className="animate-spin" />{tr("teamTaskWork.claude_laeuft")}</Badge> : w ? <Badge tone="neutral"><Bot size={11} />{tr("teamView.claude_wartet")}</Badge> : null}
      </header>
      {w ? (
        <div className="mt-3 space-y-2.5">
          <a href={`#/${gid}/hub:tasks`} className="block text-left w-full rounded-lg -mx-1 px-1 py-0.5 hover:bg-bg-hover min-h-9" title={tr("teamView.in_den_aufgaben_oeffnen")}>
            <div className="text-[11.5px] uppercase tracking-wide text-fg-subtle font-semibold">Aktuelle Aufgabe · {STATE_TEXT[w.state]}</div>
            <div className="text-[14px] text-fg-strong"><span className="font-mono text-fg-muted mr-1.5">{w.key}</span>{w.title}</div>
          </a>
          <div className="flex items-center gap-x-4 gap-y-1 flex-wrap text-[12.5px] text-fg-muted">
            <span className="inline-flex items-center gap-1 font-mono min-w-0"><GitBranch size={13} className="shrink-0" /><span className="truncate" title={w.branch}>{w.branch || tr("teamView.branch_unbekannt")}</span></span>
            <span className="inline-flex items-center gap-1 min-w-0"><GitCommit size={13} className="shrink-0" />{w.lastCommit ? <><code className="font-mono text-fg">{w.lastCommit}</code><span className="truncate max-w-[200px]" title={w.lastCommitSubject ?? ""}>{w.lastCommitSubject}</span></> : "noch kein Commit"}</span>
          </div>
          <div>
            <div className="text-[12px] text-fg-muted mb-1 flex items-center gap-1.5"><FileText size={12} />{p.files.length === 0 ? tr("teamView.noch_keine_geaenderten_dateien") : tr("teamView.length_v_geaendert", { length: p.files.length, v: p.files.length === 1 ? tr("chatChatPanel.datei") : tr("chatCodeCards.dateien") })}</div>
            {files.length > 0 && (
              <ul className="space-y-0.5">
                {files.map((f) => (
                  <li key={f} className="flex items-center gap-1.5 min-w-0 text-[12px] font-mono">
                    {conflict.has(f) ? <AlertTriangle size={12} className="text-warn shrink-0" aria-label={tr("teamView.konflikt")} /> : <span className="w-3 shrink-0" />}
                    <span className={`truncate ${conflict.has(f) ? "text-fg-strong" : "text-fg-muted"}`} title={f}>{f}</span>
                  </li>
                ))}
              </ul>
            )}
            {p.files.length > 6 && <button type="button" className="mt-1 text-[12px] text-brand inline-flex items-center gap-1 min-h-8" onClick={() => setAll(!all)} aria-expanded={all}><ChevronDown size={12} className={all ? "rotate-180" : ""} />{all ? tr("teamView.weniger") : `Alle ${p.files.length} zeigen`}</button>}
          </div>
          {p.others.length > 0 && <div className="text-[12px] text-fg-muted">Weitere: {p.others.map((o) => o.key).join(", ")}</div>}
        </div>
      ) : p.hidden ? (
        <div className="mt-3 text-[13px] text-fg-muted flex items-center gap-1.5" data-testid="person-hidden"><Lock size={13} className="shrink-0" />{tr("teamstand.person.tasks_hidden", { name: p.name })}</div>
      ) : (
        <div className="mt-3 text-[13px] text-fg-muted">
          {p.openTasks ? tr("teamView.opentasks_offene_v_zugewiesen_arbeitet", { openTasks: p.openTasks, v: p.openTasks === 1 ? tr("calendarEventDialog.aufgabe") : tr("crmDetail.aufgaben") }) : tr("teamView.keine_offenen_aufgaben_zugewiesen")}
          {p.lastFinished && <div className="mt-1.5 flex items-center gap-1.5 text-ok"><CheckCircle2 size={13} /><span className="text-fg-muted">{tr("teamView.zuletzt_fertig")} <span className="font-mono">{p.lastFinished.key}</span> {relTime(p.lastFinished.finishedAt, now)}</span></div>}
        </div>
      )}
      <PersonExtras p={p} b={b} gid={gid} now={now} onFeed={onFeed} />
    </article>
  );
}

const STATE_META = {
  online: { tone: "ok" as const, icon: Circle, key: "teamstand.state.online" }, call: { tone: "info" as const, icon: Phone, key: "teamstand.state.call" },
  focus: { tone: "warn" as const, icon: BellOff, key: "teamstand.state.focus" }, offline: { tone: "neutral" as const, icon: Circle, key: "teamstand.state.offline" },
};
function PresenceChip({ pr }: { pr: NonNullable<BoardPerson["presence"]> }) {
  const m = STATE_META[pr.state];
  return <Badge tone={m.tone} className="shrink-0"><m.icon size={10} fill={pr.state === "online" ? "currentColor" : "none"} />{tr(m.key)}</Badge>;
}
const hubLabel = (id: string | null | undefined) => (id ? HUB_MODULES.find((m) => m.id === id)?.label ?? null : null);

/** Anwesenheit, zuletzt geöffnete Objekte, Datenschutz-Hinweis und Sprung in die Aktivität – jeweils nur, was die Person teilt. */
function PersonExtras({ p, b, gid, now, onFeed }: { p: Person & { hidden?: boolean }; b?: BoardPerson; gid: string; now: number; onFeed: (id: string) => void }) {
  const pr = b?.presence;
  const view = pr?.view === "chat" ? tr("teamstand.person.in_chat") : pr?.view === "call" ? null : hubLabel(pr?.view);
  const shared = b ? Object.entries(b.sharing).filter(([k, v]) => v && k !== "tasks").length : 0;
  return (
    <div className="mt-3 pt-3 border-t border-[var(--separator)] space-y-2" data-testid="person-extras">
      {pr && (
        <div className="text-[12.5px] text-fg-muted flex items-center gap-x-3 gap-y-1 flex-wrap" data-testid="person-presence" data-state={pr.state}>
          {pr.call && <span className="inline-flex items-center gap-1"><Phone size={12} />{pr.call.name ? tr("teamstand.person.call_in", { name: pr.call.name }) : tr("teamstand.person.call_private")}</span>}
          {pr.focusUntil && <span className="inline-flex items-center gap-1"><BellOff size={12} />{tr("teamstand.person.focus_until", { time: new Date(pr.focusUntil).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) })}</span>}
          {view && pr.state !== "offline" && <span>{tr("teamstand.person.working_in", { where: view })}</span>}
          {pr.lastSeenAt && pr.state === "offline" && <span>{tr("teamstand.person.last_seen", { when: relTime(pr.lastSeenAt, now) })}</span>}
        </div>
      )}
      {b?.recent && b.recent.length > 0 && (
        <div data-testid="person-recent">
          <div className="text-[11.5px] text-fg-subtle font-semibold mb-1 flex items-center gap-1"><History size={11} />{tr("teamstand.person.recent")}</div>
          <ul className="flex flex-wrap gap-1.5">
            {b.recent.slice(0, 5).map((r) => (
              <li key={`${r.kind}:${r.id}`}><button type="button" onClick={() => openLink(gid, r.link)} className="inline-flex items-center gap-1 max-w-[220px] h-7 px-2 rounded-lg text-[12px] bg-bg-3 hover:bg-bg-hover text-fg max-md:min-h-11" title={`${tr(`teamstand.recentkind.${r.kind}`)} · ${relTime(r.at, now)}`}><span className="truncate">{r.title}</span></button></li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        <button type="button" className="text-[12.5px] text-brand inline-flex items-center gap-1 min-h-8" onClick={() => onFeed(p.id)} data-testid="person-feed"><ListFilter size={12} />{tr("teamstand.person.show_activity")}</button>
        {b && !p.isMe && shared === 0 && <span className="text-[11.5px] text-fg-subtle inline-flex items-center gap-1"><Lock size={11} />{tr("teamstand.person.only_tasks")}</span>}
        {b && p.isMe && <span className="text-[11.5px] text-fg-subtle">{tr("teamstand.person.you_share", { count: shared })}</span>}
      </div>
    </div>
  );
}

type Tab = "stand" | "feed" | "claude" | "review";
const TAB_KEY = "nexus.team.tab";

export default function TeamView({ guild }: { guild: any }) {
  const gid = guild.id;
  const [tab, setTab] = useState<Tab>("stand");
  const [data, setData] = useState<TeamStatus | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [feedPerson, setFeedPerson] = useState<string | null>(null);
  const [handover, setHandover] = useState(false);
  const { prefs, setPrefs } = useMyPrefs(gid);
  const now = useNow();
  const load = useCallback(async () => {
    try { setData(await api<TeamStatus>(`/guilds/${gid}/team/status`)); setErr(""); } catch (e: any) { setErr(e.message); }
    api<Board>(`/guilds/${gid}/team/board`).then(setBoard).catch(() => {});
  }, [gid]);
  useEffect(() => { setData(null); setBoard(null); load(); }, [load]);
  useHubUpdates(gid, ["team"], load);
  // Anwesenheit ändert sich ohne Ereignis → alle 30 s auffrischen, solange der Reiter „Stand“ offen ist
  useEffect(() => { if (tab !== "stand") return; const tm = setInterval(() => { if (!document.hidden) api<Board>(`/guilds/${gid}/team/board`).then(setBoard).catch(() => {}); }, 30_000); return () => clearInterval(tm); }, [gid, tab]);
  const refresh = async () => { setBusy(true); try { await api(`/guilds/${gid}/team/refresh`, { body: {} }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } setBusy(false); };

  // Einstieg aus der Befehlspalette: Reiter über sessionStorage + Ereignis
  useEffect(() => {
    const go = () => {
      let v: string | null = null;
      try { v = sessionStorage.getItem(TAB_KEY); sessionStorage.removeItem(TAB_KEY); } catch { /* egal */ }
      if (!v) return;
      if (v === "feed") setTab("feed"); else if (v === "claude") setTab("claude");
      else if (v === "privacy") setPrivacy(true);
      else if (v === "handover") { setTab("review"); setHandover(true); }
      else if (v === "review" || v === "day" || v === "week") setTab("review");
    };
    go();
    window.addEventListener("nexus:team-open", go);
    return () => window.removeEventListener("nexus:team-open", go);
  }, []);

  const active = useMemo(() => (data?.people ?? []).filter((p) => p.current), [data]);
  const byId = useMemo(() => new Map((board?.people ?? []).map((b) => [b.id, b])), [board]);
  const conflicts = data?.conflicts;
  const nConf = (conflicts?.files.length ?? 0) + (conflicts?.sameTask.length ?? 0);
  const anyShared = !!board?.people.some((b) => b.presence || b.recent);
  const showFeed = (id: string) => { setFeedPerson(id); setTab("feed"); };

  return (
    <div className="flex-1 min-w-0 flex flex-col min-h-0">
      <PageHeader icon={Users} color={COLOR} title={tr("modulesindex.team_stand")} className={MOBILE_HEADER}
        subtitle={data ? tr("teamView.length_v_gerade_mit_claude", { length: active.length, v: active.length === 1 ? tr("teamView.person_arbeitet") : tr("teamView.personen_arbeiten") }) : undefined}
        tabs={<div className="max-w-full overflow-x-auto [scrollbar-width:none]"><Tabs<Tab> value={tab} onChange={(v) => { setTab(v); if (v !== "feed") setFeedPerson(null); }} tabs={[
          { value: "stand", label: tr("teamstand.tab.stand") }, { value: "feed", label: tr("teamstand.tab.feed") }, { value: "claude", label: tr("teamstand.tab.claude") }, { value: "review", label: tr("teamstand.tab.review") },
        ]} /></div>}
        actions={<>
          <Button kind="secondary" size="sm" icon={<ShieldCheck size={14} />} onClick={() => setPrivacy(true)} data-testid="team-privacy-open">{tr("teamstand.privacy.button")}</Button>
          <Button kind="secondary" size="sm" icon={<RefreshCw size={14} className={busy ? "animate-spin" : ""} />} onClick={refresh} disabled={busy}>{tr("insights.aktualisieren")}</Button>
        </>} />
      <PageBody max={1100}>
        {tab === "stand" && (
          <>
            {!data && !err && <div className="grid gap-3 md:grid-cols-2" aria-busy="true" aria-label={tr("app.laedt")}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[190px] !rounded-2xl" />)}</div>}
            {err && !data && <div className="py-12 text-center"><AlertTriangle className="mx-auto text-danger mb-2" size={22} /><div className="text-[14px] text-fg-strong font-medium">{tr("teamView.der_team_stand_konnte_nicht")}</div><div className="text-[13px] text-fg-muted mt-1">{err}</div><Button kind="secondary" className="mt-4" onClick={load}>{tr("chatCodePanel.nochmal_versuchen")}</Button></div>}
        {data && nConf > 0 && (
          <div role="alert" aria-label={tr("teamConflictBanner.konflikt_warnung")} className="rounded-2xl p-4 border" style={{ borderColor: "color-mix(in oklab, var(--warn) 50%, transparent)", background: "color-mix(in oklab, var(--warn) 12%, transparent)" }}>
            <div className="flex items-center gap-2 font-semibold text-fg-strong"><AlertTriangle size={16} className="text-warn" />{tr("teamView.konflikt_warnung_ueberschneidungen_im_team")}</div>
            <p className="text-[13px] text-fg-muted mt-1">{tr("teamView.mehrere_personen_aendern_dieselben_dateien")}</p>
            <ul className="mt-2.5 space-y-1.5">
              {conflicts!.files.map((f) => (
                <li key={f.file} className="flex items-baseline gap-x-3 gap-y-0.5 flex-wrap min-w-0"><code className="font-mono text-[12.5px] text-fg-strong break-all">{f.file}</code><span className="text-[12.5px] text-fg-muted">{f.people.map((x) => x.name).join(" und ")} · {f.tasks.join(", ")}</span></li>
              ))}
              {conflicts!.sameTask.map((t) => <li key={t.task} className="text-[12.5px] text-fg-muted"><b className="text-fg-strong">{t.task}</b> wird von {t.people.map((x) => x.name).join(" und ")} bearbeitet.</li>)}
            </ul>
          </div>
        )}
            {data && !data.people.some((p) => p.current || p.openTasks) && !anyShared && (
              <HubEmpty icon={<Users size={30} />} color={COLOR} title={tr("teamView.noch_niemand_am_arbeiten")} text={tr("teamView.weise_aufgaben_zu_und_uebergib")} />
            )}
            {data && (data.people.some((p) => p.current || p.openTasks) || anyShared) && (
              <div className="grid gap-3 md:grid-cols-2">{data.people.map((p, i) => <PersonCard key={p.id} p={p as any} i={i} now={now} gid={gid} b={byId.get(p.id)} onFeed={showFeed} />)}</div>
            )}
            {data && <p className="text-[12px] text-fg-subtle">{tr("teamView.nur_metadaten_aufgabe_branch_commit")}</p>}
          </>
        )}
        {tab === "feed" && <Feed guild={guild} onPrivacy={() => setPrivacy(true)} focusPerson={feedPerson} />}
        {tab === "claude" && <ClaudeTab guild={guild} onPrivacy={() => setPrivacy(true)} />}
        {tab === "review" && <Review guild={guild} openHandover={handover} onHandoverOpened={() => setHandover(false)} />}
      </PageBody>
      {privacy && <PrivacySheet gid={gid} prefs={prefs} onChange={(p) => { setPrefs(p); load(); }} onClose={() => setPrivacy(false)} />}
    </div>
  );
}
