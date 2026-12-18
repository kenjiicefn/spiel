// Modul „Ziele & Meilensteine“: Ziele (OKR) mit Key Results, Meilensteine mit Zeitleiste, Umsatz-Tracker, Wochen-Check-in.
import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardCheck, Flag, Plus, Sparkles, Target, Wallet } from "lucide-react";
import { t } from "../../i18n";
import { api } from "../../api";
import { can, P } from "../../store";
import { Button, PageBody, PageHeader, Tabs, toast } from "../../components/ui";
import { useHubUpdates } from "../tasks/shared";
import { MOBILE_HEADER } from "../crm/shared";
import { COLOR, type Goal, type MetricInfo, type Milestone } from "./shared";
import GoalsTab from "./GoalsTab";
import GoalDialog from "./GoalDialog";
import MilestonesTab, { MilestoneDialog } from "./MilestonesTab";
import RevenueTab from "./RevenueTab";
import CheckinTab from "./CheckinTab";

type Tab = "goals" | "milestones" | "revenue" | "checkin";
const TABS: Tab[] = ["goals", "milestones", "revenue", "checkin"];

export default function GoalsView({ guild }: { guild: any }) {
  const gid: string = guild.id;
  const perms: number = guild.permissions ?? 0;
  const canWrite = can(perms, P.MANAGE_DATA), canManage = can(perms, P.MANAGE_GUILD);
  const [tab, setTab] = useState<Tab>(() => { const s = sessionStorage.getItem(`nx.goals.tab.${gid}`); return TABS.includes(s as Tab) ? (s as Tab) : "goals"; });
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [milestones, setMilestones] = useState<Milestone[] | null>(null);
  const [metrics, setMetrics] = useState<MetricInfo[]>([]);
  const [err, setErr] = useState("");
  const [goalDlg, setGoalDlg] = useState<null | { goal: Goal | null }>(null);
  const [msDlg, setMsDlg] = useState<null | { ms: Milestone | null }>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [focusForm, setFocusForm] = useState(0);
  const [tick, setTick] = useState(0);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    try {
      const [g, m] = await Promise.all([api<Goal[]>(`/guilds/${gid}/goals`), api<Milestone[]>(`/guilds/${gid}/goals/milestones`)]);
      if (my === seq.current) { setGoals(g); setMilestones(m); setErr(""); }
    } catch (e: any) { if (my === seq.current) { setErr(e.message); setGoals([]); setMilestones([]); } }
  }, [gid]);
  useEffect(() => { setGoals(null); setMilestones(null); load(); api<{ metrics: MetricInfo[] }>(`/guilds/${gid}/goals/metrics`).then((r) => setMetrics(r.metrics)).catch(() => {}); }, [gid, load]);
  useHubUpdates(gid, ["goals", "tasks"], () => { load(); setTick((x) => x + 1); });
  useEffect(() => { sessionStorage.setItem(`nx.goals.tab.${gid}`, tab); }, [tab, gid]);

  // Einstieg aus der Befehlspalette
  useEffect(() => {
    try {
      if (sessionStorage.getItem("nexus.goals.new")) { sessionStorage.removeItem("nexus.goals.new"); setTab("goals"); if (canWrite) setGoalDlg({ goal: null }); else toast(t("goals.no_write")); }
      if (sessionStorage.getItem("nexus.goals.checkin")) { sessionStorage.removeItem("nexus.goals.checkin"); setTab("checkin"); setFocusForm(Date.now()); }
    } catch { /* ignore */ }
  }, [canWrite]);

  const actions = tab === "goals" ? (canWrite && <Button size="sm" icon={<Plus size={15} />} onClick={() => setGoalDlg({ goal: null })} data-testid="new-goal">{t("goals.new_goal")}</Button>)
    : tab === "milestones" ? (canWrite && <Button size="sm" icon={<Plus size={15} />} onClick={() => setMsDlg({ ms: null })} data-testid="new-milestone">{t("goals.ms_new")}</Button>)
    : tab === "checkin" ? <Button kind="glass" size="sm" icon={<Sparkles size={15} />} onClick={() => setAiOpen(true)} data-testid="ci-summarize">{t("goals.ci_ai_button")}</Button> : null;

  return (
    <div className="flex-1 min-w-0 min-h-0 flex flex-col">
      <PageHeader icon={Target} color={COLOR} title={t("goals.title")} subtitle={t("goals.subtitle")} className={MOBILE_HEADER} actions={actions}
        tabs={<Tabs<Tab> value={tab} onChange={setTab} tabs={[
          { value: "goals", label: <span className="inline-flex items-center gap-1.5"><Target size={14} aria-hidden />{t("goals.tab_goals")}</span> },
          { value: "milestones", label: <span className="inline-flex items-center gap-1.5"><Flag size={14} aria-hidden />{t("goals.tab_milestones")}</span> },
          { value: "revenue", label: <span className="inline-flex items-center gap-1.5"><Wallet size={14} aria-hidden />{t("goals.tab_revenue")}</span> },
          { value: "checkin", label: <span className="inline-flex items-center gap-1.5"><ClipboardCheck size={14} aria-hidden />{t("goals.tab_checkin")}</span> },
        ]} />} />
      <PageBody max={1240}>
        {err && <div role="alert" className="text-[13px] text-danger">{err}</div>}
        {tab === "goals" && <GoalsTab gid={gid} goals={goals} milestones={milestones ?? []} canWrite={canWrite} canManage={canManage} onNew={() => setGoalDlg({ goal: null })} onEdit={(g) => setGoalDlg({ goal: g })} reload={load} />}
        {tab === "milestones" && <MilestonesTab gid={gid} milestones={milestones} canWrite={canWrite} onNew={() => setMsDlg({ ms: null })} onEdit={(m) => setMsDlg({ ms: m })} reload={load} />}
        {tab === "revenue" && <RevenueTab gid={gid} canManage={canManage} tick={tick} />}
        {tab === "checkin" && <CheckinTab gid={gid} tick={tick} aiOpen={aiOpen} onAiClose={() => setAiOpen(false)} focusForm={focusForm} />}
      </PageBody>
      {goalDlg && <GoalDialog gid={gid} goal={goalDlg.goal} metrics={metrics} onClose={() => setGoalDlg(null)} onSaved={load} />}
      {msDlg && <MilestoneDialog gid={gid} ms={msDlg.ms} goals={goals ?? []} onClose={() => setMsDlg(null)} onSaved={load} />}
    </div>
  );
}
