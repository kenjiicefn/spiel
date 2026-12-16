// Zeiterfassung plus: Stundenzettel-Leiste (Woche einreichen/freigeben) und Auswertung je Kunde/Projekt/Person mit CSV-Export.
import { t } from "../../i18n";
import { Fragment, useEffect, useState } from "react";
import { Check, Download, Send, Undo2, X, RotateCcw, BarChart3 } from "lucide-react";
import { Avatar, Badge, Button, EmptyState, Skeleton, toast, confirmDialog } from "../../components/ui";
import { api, BASE } from "../../api";
import { useStore } from "../../store";
import { TZ, addDays, cx, fmtEUR, fmtHM, startOfWeek, ymd } from "./lib";

export type Company = { id: string; name: string };
export const useCompanies = (gid: string) => {
  const [list, setList] = useState<Company[]>([]);
  useEffect(() => { api<any>(`/guilds/${gid}/companies`).then((r) => setList((Array.isArray(r) ? r : r?.items ?? []).map((c: any) => ({ id: c.id, name: c.name })))).catch(() => {}); }, [gid]);
  return list;
};

type Sheet = { user_id: string; week_start: string; status: "submitted" | "approved" | "rejected"; total_minutes: number; note: string; submitted_at: string };
type SheetData = { week: string; manager: boolean; mine: Sheet | null; myMinutes: number; myRunning: boolean; sheets: Sheet[] };
const LABEL = { submitted: t("calendarTimeExtras.eingereicht"), approved: t("chatMessageItem.freigegeben"), rejected: t("chatCodeCards.abgelehnt") } as const;
const TONE = { submitted: "warn", approved: "ok", rejected: "danger" } as const;

export function SheetBar({ guild, week, reloadKey, onChanged }: { guild: any; week: Date; reloadKey: number; onChanged: () => void }) {
  const members = useStore((s) => s.members[guild.id]) ?? [];
  const [data, setData] = useState<SheetData | null>(null);
  const [busy, setBusy] = useState(false);
  const wk = ymd(week);
  const load = () => api<SheetData>(`/guilds/${guild.id}/time/timesheets?week=${wk}&tz=${encodeURIComponent(TZ)}`).then(setData).catch(() => setData(null));
  useEffect(() => { load(); }, [guild.id, wk, reloadKey]);
  if (!data) return null;
  const act = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    try { await fn(); toast(ok, { kind: "success" }); await load(); onChanged(); } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const submit = () => act(() => api(`/guilds/${guild.id}/time/timesheets/submit`, { method: "POST", body: { week: wk, tz: TZ } }), "Stundenzettel eingereicht");
  const withdraw = () => act(() => api(`/guilds/${guild.id}/time/timesheets/withdraw`, { method: "POST", body: { week: wk } }), t("calendarTimeExtras.zurueckgezogen"));
  const decide = async (u: string, decision: "approve" | "reject" | "reopen") => {
    let note = "";
    if (decision === "reject") { note = window.prompt(t("calendarTimeExtras.grund_fuer_die_ablehnung_optional")) ?? ""; }
    if (decision === "reopen" && !(await confirmDialog({ title: "Woche wieder öffnen?", text: t("calendarTimeExtras.die_zeiten_sind_danach_wieder"), confirm: t("chatchatState.oeffnen") }))) return;
    act(() => api(`/guilds/${guild.id}/time/timesheets/${u}/decide`, { method: "POST", body: { week: wk, decision, note } }), decision === "approve" ? t("chatMessageItem.freigegeben") : decision === "reject" ? t("chatCodeCards.abgelehnt") : t("calendarTimeExtras.wieder_geoeffnet"));
  };
  const mine = data.mine;
  const others = data.sheets.filter((s) => s.user_id !== useStore.getState().me?.id);
  const pending = data.manager ? data.sheets.filter((s) => s.status === "submitted") : [];
  return (
    <div className="surface px-4 py-3 flex flex-col gap-2" data-testid="sheet-bar">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="text-[13.5px] font-semibold text-fg-strong">{t("calendarTimeExtras.stundenzettel")}</div>
        {mine ? <Badge tone={TONE[mine.status]}>{LABEL[mine.status]}</Badge> : <Badge>{t("insights.offen")}</Badge>}
        <span className="text-[13px] text-fg-muted tabular-nums">{fmtHM(mine ? mine.total_minutes : data.myMinutes)} h in dieser Woche</span>
        {mine?.status === "rejected" && mine.note && <span className="text-[12.5px] text-danger">„{mine.note}“</span>}
        <div className="flex-1" />
        {(!mine || mine.status === "rejected") && <Button size="sm" icon={<Send size={13} />} onClick={submit} loading={busy} disabled={data.myMinutes <= 0 || data.myRunning}
          title={data.myRunning ? t("calendarTimeExtras.stoppe_zuerst_den_timer") : data.myMinutes <= 0 ? t("calendarTimeExtras.keine_zeiten_in_dieser_woche") : undefined}>{t("calendarTimeExtras.woche_einreichen")}</Button>}
        {mine && mine.status !== "approved" && <Button size="sm" kind="secondary" icon={<Undo2 size={13} />} onClick={withdraw} loading={busy}>{t("calendarTimeExtras.zurueckziehen")}</Button>}
      </div>
      {mine?.status === "approved" && <div className="text-[12.5px] text-fg-muted">{t("calendarTimeExtras.diese_woche_ist_freigegeben_zeiten")}</div>}
      {data.manager && others.length > 0 && (
        <div className="flex flex-col border-t border-[var(--separator)] pt-1">
          {others.map((s) => {
            const m = members.find((x: any) => x.id === s.user_id);
            return (
              <div key={s.user_id} className="flex items-center gap-3 h-10">
                <Avatar user={m} size={22} /><span className="text-[13.5px] text-fg-strong flex-1 truncate">{m?.display_name ?? "?"}</span>
                <span className="text-[13px] tabular-nums text-fg-muted">{fmtHM(s.total_minutes)} h</span><Badge tone={TONE[s.status]}>{LABEL[s.status]}</Badge>
                {s.status === "submitted" && <><Button size="sm" kind="success" icon={<Check size={13} />} onClick={() => decide(s.user_id, "approve")} loading={busy}>{t("chatMessageItem.freigeben")}</Button>
                  <Button size="sm" kind="secondary" icon={<X size={13} />} onClick={() => decide(s.user_id, "reject")} loading={busy}>{t("callIncomingCall.ablehnen")}</Button></>}
                {s.status === "approved" && <Button size="sm" kind="ghost" icon={<RotateCcw size={13} />} onClick={() => decide(s.user_id, "reopen")}>{t("chatchatState.oeffnen")}</Button>}
              </div>
            );
          })}
        </div>
      )}
      {data.manager && mine?.status === "submitted" && pending.some((p) => p.user_id === mine.user_id) && (
        <div className="flex justify-end"><Button size="sm" kind="success" icon={<Check size={13} />} onClick={() => decide(mine.user_id, "approve")}>{t("calendarTimeExtras.selbst_freigeben")}</Button></div>
      )}
    </div>
  );
}

type Row = { key: string; label: string; minutes: number; billableMinutes: number; cents: number; children?: Row[] };
type Report = { rows: Row[]; total: { minutes: number; billableMinutes: number; cents: number } };
type Dim = "customer" | "project" | "person";
const DIMS: { v: Dim; l: string }[] = [{ v: "customer", l: t("calendarTimeExtras.kunde") }, { v: "project", l: t("calendarTimeExtras.projekt") }, { v: "person", l: "Person" }];

export function ReportView({ guild }: { guild: any }) {
  const [from, setFrom] = useState(() => ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => ymd(new Date()));
  const [group, setGroup] = useState<Dim>("customer");
  const [then, setThen] = useState<"" | Dim>("project");
  const [billable, setBillable] = useState<"" | "1" | "0">("");
  const [rep, setRep] = useState<Report | null>(null);
  const qs = () => {
    const f = new Date(`${from}T00:00`), t = addDays(new Date(`${to}T00:00`), 1);
    return `from=${encodeURIComponent(f.toISOString())}&to=${encodeURIComponent(t.toISOString())}&tz=${encodeURIComponent(TZ)}&group=${group}${then && then !== group ? `&then=${then}` : ""}${billable ? `&billable=${billable}` : ""}`;
  };
  useEffect(() => {
    if (!(from <= to)) return;
    setRep(null);
    api<Report>(`/guilds/${guild.id}/time/report?${qs()}`).then(setRep).catch((e) => { toast(e.message, { kind: "error" }); setRep({ rows: [], total: { minutes: 0, billableMinutes: 0, cents: 0 } }); });
  }, [guild.id, from, to, group, then, billable]);
  const sel = "field h-8 text-[13px]";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 flex-wrap">
        <input type="date" className={cx(sel, "w-[140px]")} value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label={t("calendarTimeExtras.von")} />
        <span className="text-fg-muted">–</span>
        <input type="date" className={cx(sel, "w-[140px]")} value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label={t("calendarTimeExtras.bis")} />
        <select className={cx(sel, "w-[130px]")} value={group} onChange={(e) => { const v = e.target.value as Dim; setGroup(v); if (then === v) setThen(""); }} aria-label={t("calendarTimeExtras.gruppieren_nach")}>{DIMS.map((d) => <option key={d.v} value={d.v}>{t("calendarTimeExtras.nach_l", { l: d.l })}</option>)}</select>
        <select className={cx(sel, "w-[150px]")} value={then} onChange={(e) => setThen(e.target.value as any)} aria-label={t("calendarTimeExtras.dann_nach")}><option value="">{t("calendarTimeExtras.keine_2_ebene")}</option>{DIMS.filter((d) => d.v !== group).map((d) => <option key={d.v} value={d.v}>{t("calendarTimeExtras.dann_l", { l: d.l })}</option>)}</select>
        <select className={cx(sel, "w-[150px]")} value={billable} onChange={(e) => setBillable(e.target.value as any)} aria-label={t("calendarTimeExtras.abrechenbarkeit")}><option value="">{t("calendarTimeExtras.alle_zeiten")}</option><option value="1">{t("calendarTimeExtras.nur_abrechenbar")}</option><option value="0">{t("calendarTimeExtras.nur_intern")}</option></select>
        <div className="flex-1" />
        <a href={`${BASE}/api/guilds/${guild.id}/time/report?${qs()}&format=csv`} download className="press inline-flex items-center gap-2 h-8 px-3 text-[12.5px] rounded-lg font-medium bg-bg-3 text-fg-strong hover:bg-bg-active border border-[var(--separator)]"><Download size={14} />CSV</a>
      </div>
      {!rep ? <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</div> : !rep.rows.length ? (
        <div className="surface"><EmptyState icon={<BarChart3 size={26} />} title={t("calendarTimeExtras.keine_zeiten_im_zeitraum")} text={t("calendarTimeExtras.waehle_einen_anderen_zeitraum_oder")} /></div>
      ) : (
        <div className="surface overflow-x-auto" data-testid="report-table">
          <table className="w-full text-[13px] tabular-nums">
            <thead><tr className="text-fg-muted text-[12px]"><th className="text-left font-medium px-4 py-2.5">{DIMS.find((d) => d.v === group)!.l}</th>
              <th className="text-right font-medium px-3">{t("chatChatDialogs.dauer")}</th><th className="text-right font-medium px-3">{t("calendarTimeExtras.abrechenbar")}</th><th className="text-right font-medium px-4">{t("calendarTimeExtras.betrag")}</th></tr></thead>
            <tbody>
              {rep.rows.map((r) => (
                <Fragment key={r.key}>
                  <tr className="border-t border-[var(--separator)] font-semibold text-fg-strong"><td className="px-4 py-2">{r.label}</td><td className="text-right px-3">{fmtHM(r.minutes)} h</td><td className="text-right px-3">{fmtHM(r.billableMinutes)} h</td><td className="text-right px-4">{fmtEUR(r.cents)}</td></tr>
                  {r.children?.map((c) => <tr key={r.key + c.key} className="text-fg-muted"><td className="pl-9 pr-4 py-1.5">{c.label}</td><td className="text-right px-3">{fmtHM(c.minutes)} h</td><td className="text-right px-3">{fmtHM(c.billableMinutes)} h</td><td className="text-right px-4">{fmtEUR(c.cents)}</td></tr>)}
                </Fragment>
              ))}
              <tr className="border-t-2 border-[var(--separator)] font-semibold text-fg-strong"><td className="px-4 py-2.5">{t("calendarTimeExtras.summe")}</td><td className="text-right px-3">{fmtHM(rep.total.minutes)} h</td><td className="text-right px-3">{fmtHM(rep.total.billableMinutes)} h</td><td className="text-right px-4">{fmtEUR(rep.total.cents)}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export { startOfWeek };
