// Dialog „Ziel anlegen/bearbeiten“ inklusive Key Results (manuell oder aus einer Kennzahl eines anderen Moduls).
import { useMemo, useState } from "react";
import { Plus, Trash2, Zap, ArrowUp, ArrowDown } from "lucide-react";
import { t } from "../../i18n";
import { api } from "../../api";
import { useStore } from "../../store";
import { Button, Chip, IconButton, Input, Modal, Select, Textarea, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { fmtKr, fromInput, quarterRange, toInput, yearRange, type Goal, type MetricInfo, type Unit } from "./shared";

interface Draft { id?: string; title: string; source: string; unit: Unit; unit_label: string; start: string; target: string; current: string }
const emptyKr = (): Draft => ({ title: "", source: "", unit: "count", unit_label: "", start: "0", target: "", current: "0" });
const fromGoal = (g: Goal): Draft[] => g.key_results.map((k) => ({
  id: k.id, title: k.title, source: k.source ?? "", unit: k.unit, unit_label: k.unit_label, start: toInput(k.unit, k.start_value), target: toInput(k.unit, k.target_value), current: toInput(k.unit, k.value),
}));
const GROUPS: Record<string, () => string> = { finance: () => t("goals.group_finance"), crm: () => t("goals.group_crm"), tasks: () => t("goals.group_tasks") };

export default function GoalDialog({ gid, goal, metrics, onClose, onSaved }: { gid: string; goal: Goal | null; metrics: MetricInfo[]; onClose: () => void; onSaved: () => void }) {
  const me = useStore((s) => s.me);
  const members = (useStore((s) => s.members[gid]) ?? []).filter((m: any) => !m.is_bot);
  const q = quarterRange(0);
  const [title, setTitle] = useState(goal?.title ?? "");
  const [description, setDescription] = useState(goal?.description ?? "");
  const [start, setStart] = useState(goal?.period_start ?? q.start);
  const [end, setEnd] = useState(goal?.period_end ?? q.end);
  const [status, setStatus] = useState<Goal["status"]>(goal?.status ?? "active");
  const [owners, setOwners] = useState<string[]>(goal ? goal.owners.map((o) => o.id) : me ? [me.id] : []);
  const [krs, setKrs] = useState<Draft[]>(goal ? fromGoal(goal) : [emptyKr()]);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const byId = useMemo(() => new Map(metrics.map((m) => [m.id, m])), [metrics]);
  const groups = useMemo(() => { const g = new Map<string, MetricInfo[]>(); for (const m of metrics) g.set(m.group, [...(g.get(m.group) ?? []), m]); return [...g]; }, [metrics]);

  const unitOf = (k: Draft): Unit => (k.source ? byId.get(k.source)?.unit ?? "count" : k.unit);
  const patchKr = (i: number, p: Partial<Draft>) => setKrs((l) => l.map((k, j) => (j === i ? { ...k, ...p } : k)));
  const move = (i: number, d: -1 | 1) => setKrs((l) => { const a = [...l]; [a[i], a[i + d]] = [a[i + d], a[i]]; return a; });

  const payload = () => {
    const out: any[] = [];
    for (const k of krs) {
      const unit = unitOf(k);
      const target = fromInput(unit, k.target), startV = fromInput(unit, k.start) ?? 0;
      if (!k.title.trim() || target == null || target === startV) return null;
      const cur = fromInput(unit, k.current);
      out.push({ ...(k.id ? { id: k.id } : {}), title: k.title.trim(), source: k.source || null, unit, unit_label: unit === "custom" ? k.unit_label.trim() : "", start_value: startV, target_value: target, ...(!k.source && cur != null ? { current_value: cur } : {}) });
    }
    return out;
  };
  const periodOk = !!start && !!end && end >= start;
  const save = async () => {
    setTried(true);
    const kr = payload();
    if (!title.trim() || !periodOk || kr == null || !owners.length) return;
    setBusy(true);
    try {
      const body = { title: title.trim(), description: description.trim(), period_start: start, period_end: end, owner_ids: owners, key_results: kr, ...(goal ? { status } : {}) };
      if (goal) await api(`/guilds/${gid}/goals/${goal.id}`, { method: "PATCH", body }); else await api(`/guilds/${gid}/goals`, { body });
      playUi("success"); toast(goal ? t("goals.goal_saved") : t("goals.goal_created")); onSaved(); onClose();
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const krErr = (k: Draft) => {
    if (!tried) return undefined;
    const unit = unitOf(k), tv = fromInput(unit, k.target), sv = fromInput(unit, k.start) ?? 0;
    if (!k.title.trim()) return t("goals.err_kr_title");
    if (tv == null) return t("goals.err_kr_target");
    if (tv === sv) return t("goals.err_kr_same");
    return undefined;
  };

  return (
    <Modal title={goal ? t("goals.edit_goal") : t("goals.new_goal")} subtitle={t("goals.goal_sub")} size="lg" onClose={onClose}
      footer={<><Button kind="ghost" onClick={onClose}>{t("goals.cancel")}</Button><Button loading={busy} onClick={save}>{goal ? t("goals.save") : t("goals.create_goal")}</Button></>}>
      <div data-testid="goal-dialog">
        <Input autoFocus label={t("goals.title")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={t("goals.title_ph")} error={tried && !title.trim() ? t("goals.err_title") : undefined} />
        <Textarea label={t("goals.description")} value={description} onChange={(e: any) => setDescription(e.target.value)} maxLength={4000} rows={2} />

        <div className="grid sm:grid-cols-2 gap-x-3">
          <Input label={t("goals.period_start")} type="date" value={start} max={end || undefined} onChange={(e) => setStart(e.target.value)} />
          <Input label={t("goals.period_end")} type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} error={tried && !periodOk ? t("goals.err_period") : undefined} />
        </div>
        <div className="flex flex-wrap gap-2 -mt-1 mb-4">
          <Chip onClick={() => { const r = quarterRange(0); setStart(r.start); setEnd(r.end); }}>{t("goals.this_quarter")}</Chip>
          <Chip onClick={() => { const r = quarterRange(1); setStart(r.start); setEnd(r.end); }}>{t("goals.next_quarter")}</Chip>
          <Chip onClick={() => { const r = yearRange(); setStart(r.start); setEnd(r.end); }}>{t("goals.this_year")}</Chip>
        </div>

        <div className="mb-4">
          <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{t("goals.owners")}</div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("goals.owners")}>
            {members.map((m: any) => <Chip key={m.id} active={owners.includes(m.id)} onClick={() => setOwners((o) => (o.includes(m.id) ? o.filter((x) => x !== m.id) : [...o, m.id]))}>{m.display_name}</Chip>)}
          </div>
          {tried && !owners.length && <div role="alert" className="text-[12px] text-danger mt-1">{t("goals.err_owner")}</div>}
        </div>

        {goal && (
          <Select label={t("goals.status")} value={status} onChange={(e: any) => setStatus(e.target.value)}>
            <option value="active">{t("goals.status_active")}</option><option value="achieved">{t("goals.status_achieved")}</option><option value="dropped">{t("goals.status_dropped")}</option>
          </Select>
        )}

        <div className="flex items-end justify-between mb-2 mt-1">
          <div><h3 className="text-[13.5px] font-semibold text-fg-strong">{t("goals.key_results")}</h3><p className="text-[12px] text-fg-subtle">{t("goals.kr_hint")}</p></div>
          <Button kind="glass" size="sm" icon={<Plus size={14} />} disabled={krs.length >= 12} onClick={() => setKrs((l) => [...l, emptyKr()])}>{t("goals.add_kr")}</Button>
        </div>
        <ul className="space-y-3">
          {krs.map((k, i) => {
            const unit = unitOf(k), auto = !!k.source, err = krErr(k);
            const unitSuffix = unit === "cents" ? "€" : unit === "percent" ? "%" : unit === "custom" ? k.unit_label : "";
            return (
              <li key={i} className="rounded-xl border border-[var(--separator)] p-3 bg-[color-mix(in_oklab,var(--bg-3)_55%,transparent)]" data-kr-draft={i}>
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0"><Input label={t("goals.kr_title")} value={k.title} onChange={(e) => patchKr(i, { title: e.target.value })} maxLength={160} placeholder={t("goals.kr_title_ph")} wrapClassName="!mb-2" /></div>
                  <div className="pt-6 flex">
                    <IconButton label={t("goals.kr_up")} size="sm" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></IconButton>
                    <IconButton label={t("goals.kr_down")} size="sm" disabled={i === krs.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></IconButton>
                    <IconButton label={t("goals.kr_remove")} size="sm" tone="danger" onClick={() => setKrs((l) => l.filter((_, j) => j !== i))}><Trash2 size={14} /></IconButton>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-x-3">
                  <Select label={t("goals.kr_source")} value={k.source} onChange={(e: any) => patchKr(i, { source: e.target.value })} hint={auto ? (byId.get(k.source)?.mode === "snapshot" ? t("goals.mode_snapshot") : t("goals.mode_period")) : undefined}>
                    <option value="">{t("goals.source_manual")}</option>
                    {groups.map(([g, ms]) => <optgroup key={g} label={GROUPS[g]?.() ?? g}>{ms.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</optgroup>)}
                  </Select>
                  {!auto && (
                    <Select label={t("goals.kr_unit")} value={k.unit} onChange={(e: any) => patchKr(i, { unit: e.target.value })}>
                      <option value="count">{t("goals.unit_count")}</option><option value="cents">{t("goals.unit_cents")}</option><option value="percent">{t("goals.unit_percent")}</option><option value="custom">{t("goals.unit_custom")}</option>
                    </Select>
                  )}
                  {!auto && k.unit === "custom" && <Input label={t("goals.unit_label")} value={k.unit_label} onChange={(e) => patchKr(i, { unit_label: e.target.value })} maxLength={24} placeholder={t("goals.unit_label_ph")} />}
                </div>
                <div className={`grid gap-x-3 ${auto ? "grid-cols-2" : "grid-cols-3"}`}>
                  <Input label={`${t("goals.start_value")}${unitSuffix ? ` (${unitSuffix})` : ""}`} inputMode="decimal" value={k.start} onChange={(e) => patchKr(i, { start: e.target.value })} wrapClassName="!mb-0" />
                  {!auto && <Input label={`${t("goals.current_value")}${unitSuffix ? ` (${unitSuffix})` : ""}`} inputMode="decimal" value={k.current} onChange={(e) => patchKr(i, { current: e.target.value })} wrapClassName="!mb-0" />}
                  <Input label={`${t("goals.target")}${unitSuffix ? ` (${unitSuffix})` : ""}`} inputMode="decimal" value={k.target} onChange={(e) => patchKr(i, { target: e.target.value })} wrapClassName="!mb-0" />
                </div>
                {auto && <div className="mt-2 text-[12px] text-fg-subtle inline-flex items-center gap-1"><Zap size={11} aria-hidden />{byId.get(k.source)?.description}{fromInput(unit, k.target) != null ? ` · ${t("goals.target")}: ${fmtKr({ unit, unit_label: "" }, fromInput(unit, k.target)!)}` : ""}</div>}
                {err && <div role="alert" className="text-[12px] text-danger mt-1.5">{err}</div>}
              </li>
            );
          })}
        </ul>
        {krs.length === 0 && <div className="text-[12.5px] text-fg-subtle py-2">{t("goals.no_krs")}</div>}
      </div>
    </Modal>
  );
}
