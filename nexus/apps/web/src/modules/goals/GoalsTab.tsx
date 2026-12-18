// Reiter „Ziele“: Übersicht, Zielkarten mit Fortschritt und Key Results (manuell oder automatisch aus anderen Modulen).
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, Flag, Pencil, Plus, Target, Trash2, TrendingUp, XCircle, Zap, Clock } from "lucide-react";
import { t, fmtNumber } from "../../i18n";
import { api } from "../../api";
import { Avatar, Badge, Button, Chip, IconButton, Modal, Input, Stat, StatGrid, confirmDialog, toast } from "../../components/ui";
import { CountUp, HubEmpty, rise } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { COLOR, PACE_LABEL, PACE_TONE, fmtKr, fmtPeriod, fmtDay, fromInput, pct, toInput, type Goal, type KeyResult, type Milestone, type Pace } from "./shared";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const PACE_ICON: Record<Pace, any> = { not_started: CircleDashed, on_track: TrendingUp, behind: AlertTriangle, achieved: CheckCircle2, missed: XCircle, no_krs: CircleDashed, dropped: XCircle };

/** Fortschrittsbalken mit Marke „so viel Zeit ist vergangen“; Füllung wird ab 100 % grün (zusätzlich zur Zahl – Farbe allein trägt keine Information). */
export function Progress({ value, elapsed, label, h = 8 }: { value: number; elapsed?: number | null; label: string; h?: number }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative" style={{ height: h }}>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, value) * 100)} aria-valuetext={`${Math.round(value * 100)} %`}
        className="absolute inset-0 rounded-full overflow-hidden" style={{ background: "color-mix(in oklab, var(--fg-muted) 22%, transparent)" }}>
        <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${v * 100}%`, background: value >= 1 ? "var(--ok)" : "var(--brand)" }} />
      </div>
      {elapsed != null && elapsed > 0 && elapsed < 1 && <span aria-hidden title={t("goals.time_elapsed", { pct: Math.round(elapsed * 100) })} className="absolute rounded-full" style={{ left: `calc(${elapsed * 100}% - 1px)`, top: -3, bottom: -3, width: 2, background: "var(--fg-strong)", opacity: 0.55 }} />}
    </div>
  );
}

function PaceBadge({ pace }: { pace: Pace }) {
  const I = PACE_ICON[pace];
  return <Badge tone={PACE_TONE[pace]}><I size={12} aria-hidden />{PACE_LABEL[pace]()}</Badge>;
}

function KrRow({ k, elapsed, canWrite, onValue }: { k: KeyResult; elapsed: number; canWrite: boolean; onValue: () => void }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0 min-w-0" data-kr={k.id}>
      <div className="flex items-start gap-2 justify-between min-w-0">
        <div className="min-w-0">
          <div className="text-[13.5px] text-fg font-medium leading-snug">{k.title}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-fg-subtle">
            {k.auto ? <span className="inline-flex items-center gap-1" title={k.mode === "snapshot" ? t("goals.mode_snapshot") : t("goals.mode_period")}><Zap size={11} aria-hidden />{t("goals.auto")}: {k.source_label}</span> : <span>{t("goals.manual")}</span>}
            {k.auto && k.mode === "snapshot" && <span>· {t("goals.snapshot_hint")}</span>}
          </div>
        </div>
        <div className="text-right shrink-0">
          {k.error ? <span className="text-[12px] text-danger inline-flex items-center gap-1"><AlertTriangle size={12} aria-hidden />{t("goals.error_value")}</span> : (
            <div className="text-[13.5px] tabular-nums text-fg-strong font-semibold" data-kr-value>{fmtKr(k, k.value)}<span className="text-fg-subtle font-normal"> / {fmtKr(k, k.target_value)}</span></div>
          )}
          {!k.error && <div className="text-[11.5px] tabular-nums text-fg-subtle">{pct(k.fraction)}</div>}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex-1 min-w-0"><Progress value={k.error ? 0 : k.fraction} elapsed={elapsed} label={k.title} h={6} /></div>
        {!k.auto && canWrite && <Button kind="glass" size="sm" onClick={onValue} className="shrink-0 max-md:min-h-11">{t("goals.update_value")}</Button>}
      </div>
    </li>
  );
}

function GoalCard({ g, i, canWrite, canManage, onEdit, onValue, onDelete }: { g: Goal; i: number; canWrite: boolean; canManage: boolean; onEdit: () => void; onValue: (k: KeyResult) => void; onDelete: () => void }) {
  return (
    <article className={cx("surface p-5 min-w-0", rise(i).className)} style={rise(i).style} data-goal={g.id} aria-label={g.title}>
      <div className="flex items-start gap-3 justify-between min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[16px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{g.title}</h3>
            <PaceBadge pace={g.pace} />
          </div>
          <div className="mt-1 text-[12.5px] text-fg-muted">{fmtPeriod(g.period_start, g.period_end)}</div>
          {g.description && <p className="mt-2 text-[13px] text-fg-muted leading-relaxed whitespace-pre-wrap">{g.description}</p>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <div className="flex -space-x-1.5 mr-1" aria-label={t("goals.owners")}>{g.owners.slice(0, 4).map((o) => <span key={o.id} title={o.name} className="rounded-full ring-2 ring-[var(--bg-2)]"><Avatar user={{ display_name: o.name, avatar_url: o.avatar_url }} size={26} /></span>)}</div>
          {canWrite && <IconButton label={t("goals.edit_goal")} onClick={onEdit}><Pencil size={15} /></IconButton>}
          {canManage && <IconButton label={t("goals.delete_goal")} tone="danger" onClick={onDelete}><Trash2 size={15} /></IconButton>}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="flex-1 min-w-0"><Progress value={g.progress ?? 0} elapsed={g.elapsed} label={t("goals.progress_of", { title: g.title })} h={10} /></div>
        <div className="text-[18px] font-semibold tabular-nums text-fg-strong w-[56px] text-right" data-goal-progress>{g.progress == null ? "–" : pct(g.progress)}</div>
      </div>
      <div className="mt-1 text-[11.5px] text-fg-subtle">{t("goals.time_elapsed", { pct: Math.round(g.elapsed * 100) })}</div>

      {g.key_results.length > 0 ? (
        <ul className="mt-4 pt-4 border-t border-[var(--separator)] divide-y divide-[var(--separator)] [&>li]:border-0 space-y-0" aria-label={t("goals.key_results")}>
          {g.key_results.map((k) => <KrRow key={k.id} k={k} elapsed={g.elapsed} canWrite={canWrite} onValue={() => onValue(k)} />)}
        </ul>
      ) : (
        <div className="mt-4 pt-4 border-t border-[var(--separator)] text-[12.5px] text-fg-subtle flex items-center gap-2">{t("goals.no_krs")}{canWrite && <Button kind="ghost" size="sm" onClick={onEdit}>{t("goals.add_kr")}</Button>}</div>
      )}
      {g.milestones.total > 0 && <div className="mt-4 text-[12px] text-fg-muted inline-flex items-center gap-1.5"><Flag size={13} aria-hidden />{t("goals.milestones_done", { done: g.milestones.done, total: g.milestones.total })}</div>}
    </article>
  );
}

/** Dialog: aktuellen Wert eines manuellen Key Results eintragen. */
function ValueDialog({ gid, k, onClose, onSaved }: { gid: string; k: KeyResult; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState(toInput(k.unit, k.value));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const n = fromInput(k.unit, v);
  const save = async () => {
    if (n == null) return;
    setBusy(true);
    try { await api(`/guilds/${gid}/goals/key-results/${k.id}/value`, { body: { value: n, note: note.trim() || undefined } }); playUi("success"); toast(t("goals.value_saved")); onSaved(); onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const unitLabel = k.unit === "cents" ? "€" : k.unit === "percent" ? "%" : k.unit_label;
  return (
    <Modal title={t("goals.update_value")} subtitle={k.title} size="sm" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("goals.cancel")}</Button><Button loading={busy} disabled={n == null} onClick={save}>{t("goals.save")}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Input autoFocus label={`${t("goals.current_value")}${unitLabel ? ` (${unitLabel})` : ""}`} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} hint={`${t("goals.target")}: ${fmtKr(k, k.target_value)}`}
          error={v.trim() && n == null ? t("goals.invalid_number") : undefined} />
        <Input label={t("goals.note")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t("goals.note_ph")} />
      </form>
    </Modal>
  );
}

type Filter = "active" | "achieved" | "dropped" | "all";
export default function GoalsTab({ gid, goals, milestones, canWrite, canManage, onNew, onEdit, reload }: {
  gid: string; goals: Goal[] | null; milestones: Milestone[]; canWrite: boolean; canManage: boolean; onNew: () => void; onEdit: (g: Goal) => void; reload: () => void;
}) {
  const [filter, setFilter] = useState<Filter>("active");
  const [valueFor, setValueFor] = useState<KeyResult | null>(null);
  const shown = useMemo(() => (goals ?? []).filter((g) => filter === "all" || g.status === filter), [goals, filter]);
  const active = (goals ?? []).filter((g) => g.status === "active");
  const withProgress = active.filter((g) => g.progress != null);
  const avg = withProgress.length ? withProgress.reduce((a, g) => a + Math.min(1, g.progress ?? 0), 0) / withProgress.length : null;
  const behind = active.filter((g) => g.pace === "behind").length;
  const next = milestones.filter((m) => m.status !== "done").sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const count = (f: Filter) => (goals ?? []).filter((g) => f === "all" || g.status === f).length;

  const remove = async (g: Goal) => {
    if (!(await confirmDialog({ title: t("goals.delete_title"), text: t("goals.delete_text", { title: g.title }), danger: true, confirm: t("goals.delete") }))) return;
    try { await api(`/guilds/${gid}/goals/${g.id}`, { method: "DELETE" }); toast(t("goals.deleted")); reload(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  if (goals && goals.length === 0) {
    return <HubEmpty icon={<Target size={30} />} color={COLOR} title={t("goals.empty_title")} text={t("goals.empty_text")} actions={canWrite ? <Button icon={<Plus size={15} />} onClick={onNew}>{t("goals.first_goal")}</Button> : <span className="text-[12.5px] text-fg-subtle">{t("goals.no_write")}</span>} />;
  }
  return (
    <>
      <StatGrid min={190}>
        <Stat label={t("goals.stat_active")} value={goals ? fmtNumber(active.length) : "–"} icon={Target} color={COLOR} loading={!goals} />
        <Stat label={t("goals.stat_progress")} value={avg == null ? "–" : <CountUp value={avg * 100} format={(n) => `${fmtNumber(Math.round(n))} %`} />} hint={t("goals.stat_progress_hint")} icon={TrendingUp} color="#0a84ff" loading={!goals} />
        <Stat label={t("goals.stat_behind")} value={goals ? fmtNumber(behind) : "–"} hint={behind ? t("goals.stat_behind_hint") : t("goals.stat_behind_ok")} icon={AlertTriangle} color="#ff9f0a" loading={!goals} />
        <Stat label={t("goals.stat_next")} value={next ? fmtDay(next.due_date, { day: "numeric", month: "short" }) : "–"} hint={next?.title ?? t("goals.stat_next_none")} icon={Clock} color="#bf5af2" loading={!goals} />
      </StatGrid>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("goals.filter")}>
        {(["active", "achieved", "dropped", "all"] as Filter[]).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)} count={goals ? count(f) : undefined}>{t(`goals.filter_${f}`)}</Chip>)}
      </div>

      {!goals ? <div className="surface h-[220px] skeleton" aria-busy="true" /> : shown.length === 0 ? (
        <div className="text-[13px] text-fg-muted text-center py-10">{t("goals.filter_empty")}</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          {shown.map((g, i) => <GoalCard key={g.id} g={g} i={i} canWrite={canWrite} canManage={canManage} onEdit={() => onEdit(g)} onValue={setValueFor} onDelete={() => remove(g)} />)}
        </div>
      )}
      {valueFor && <ValueDialog gid={gid} k={valueFor} onClose={() => setValueFor(null)} onSaved={reload} />}
    </>
  );
}
