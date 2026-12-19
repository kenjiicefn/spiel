// Modul „Team-Stand“: wer arbeitet woran – Aufgabe, Branch, letzter Commit, Claude läuft, geänderte Dateien, Konflikte. Nur Metadaten, live über hub:update.
import { t as tr } from "../../i18n";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Users, GitBranch, GitCommit, Bot, Loader2, AlertTriangle, RefreshCw, FileText, ChevronDown, CheckCircle2, Clock } from "lucide-react";
import { api } from "../../api";
import { Button, Badge, Avatar, PageHeader, PageBody, Skeleton, toast } from "../../components/ui";
import { MOBILE_HEADER } from "../crm/shared";
import { HubEmpty, rise } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { type Person, type TeamStatus, STATE_TEXT, relTime, useNow } from "./shared";

const COLOR = "#5e5ce6";

function PersonCard({ p, i, now, gid }: { p: Person; i: number; now: number; gid: string }) {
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
      ) : (
        <div className="mt-3 text-[13px] text-fg-muted">
          {p.openTasks ? tr("teamView.opentasks_offene_v_zugewiesen_arbeitet", { openTasks: p.openTasks, v: p.openTasks === 1 ? tr("calendarEventDialog.aufgabe") : tr("crmDetail.aufgaben") }) : tr("teamView.keine_offenen_aufgaben_zugewiesen")}
          {p.lastFinished && <div className="mt-1.5 flex items-center gap-1.5 text-ok"><CheckCircle2 size={13} /><span className="text-fg-muted">{tr("teamView.zuletzt_fertig")} <span className="font-mono">{p.lastFinished.key}</span> {relTime(p.lastFinished.finishedAt, now)}</span></div>}
        </div>
      )}
    </article>
  );
}

export default function TeamView({ guild }: { guild: any }) {
  const gid = guild.id;
  const [data, setData] = useState<TeamStatus | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const now = useNow();
  const load = useCallback(async () => {
    try { setData(await api<TeamStatus>(`/guilds/${gid}/team/status`)); setErr(""); } catch (e: any) { setErr(e.message); }
  }, [gid]);
  useEffect(() => { setData(null); load(); }, [load]);
  useHubUpdates(gid, ["team"], load);
  const refresh = async () => { setBusy(true); try { await api(`/guilds/${gid}/team/refresh`, { body: {} }); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); } setBusy(false); };

  const active = useMemo(() => (data?.people ?? []).filter((p) => p.current), [data]);
  const conflicts = data?.conflicts;
  const nConf = (conflicts?.files.length ?? 0) + (conflicts?.sameTask.length ?? 0);

  return (
    <div className="flex-1 min-w-0 flex flex-col min-h-0">
      <PageHeader icon={Users} color={COLOR} title={tr("modulesindex.team_stand")} className={MOBILE_HEADER}
        subtitle={data ? tr("teamView.length_v_gerade_mit_claude", { length: active.length, v: active.length === 1 ? tr("teamView.person_arbeitet") : tr("teamView.personen_arbeiten") }) : undefined}
        actions={<Button kind="secondary" size="sm" icon={<RefreshCw size={14} className={busy ? "animate-spin" : ""} />} onClick={refresh} disabled={busy}>{tr("insights.aktualisieren")}</Button>} />
      <PageBody max={1100}>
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
        {data && !data.people.some((p) => p.current || p.openTasks) && (
          <HubEmpty icon={<Users size={30} />} color={COLOR} title={tr("teamView.noch_niemand_am_arbeiten")} text={tr("teamView.weise_aufgaben_zu_und_uebergib")} />
        )}
        {data && data.people.some((p) => p.current || p.openTasks) && (
          <div className="grid gap-3 md:grid-cols-2">{data.people.map((p, i) => <PersonCard key={p.id} p={p} i={i} now={now} gid={gid} />)}</div>
        )}
        {data && <p className="text-[12px] text-fg-subtle">{tr("teamView.nur_metadaten_aufgabe_branch_commit")}</p>}
      </PageBody>
    </div>
  );
}
