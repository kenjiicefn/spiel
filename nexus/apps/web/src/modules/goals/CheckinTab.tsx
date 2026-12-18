// Reiter „Check-in“: kurzes Wochenformular je Person (was lief, was hakt, Fokus), für das Team sichtbar; Claude kann die Woche zusammenfassen (Vorschau → Freigabe).
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardCheck, Sparkles, Trash2, CheckCircle2, AlertCircle, Compass } from "lucide-react";
import { t, fmtDateTime } from "../../i18n";
import { api } from "../../api";
import { Avatar, Badge, Button, IconButton, Modal, Spinner, Textarea, confirmDialog, toast } from "../../components/ui";
import { HubEmpty, rise } from "../tasks/hubkit";
import { playUi } from "../../design/sounds";
import { COLOR, fmtDay, type CheckinItem, type Person, type Week } from "./shared";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const weekLabel = (w: Week) => `${fmtDay(w.week_start, { day: "numeric", month: "short" })} – ${fmtDay(w.week_end, { day: "numeric", month: "short", year: "numeric" })}`;

/** Markdown-light: Zeilen mit „- “ werden Aufzählung, sonst Absatz (Claude-Text bleibt reiner Text, kein HTML). */
export function SummaryText({ text }: { text: string }) {
  const lines = text.split("\n").filter((l) => l.trim());
  return <div className="space-y-1.5 text-[13.5px] leading-relaxed text-fg">{lines.map((l, i) => /^\s*[-*•]\s+/.test(l)
    ? <div key={i} className="flex gap-2"><span aria-hidden className="text-fg-subtle">•</span><span>{l.replace(/^\s*[-*•]\s+/, "")}</span></div>
    : <p key={i}>{l}</p>)}</div>;
}

function Block({ label, text, tone }: { label: string; text: string; tone?: "warn" }) {
  if (!text.trim()) return null;
  return <div><div className={cx("text-[11.5px] font-semibold mb-0.5", tone === "warn" ? "text-warn" : "text-fg-subtle")}>{label}</div><div className="text-[13.5px] text-fg whitespace-pre-wrap leading-relaxed">{text}</div></div>;
}
function Card({ c, i }: { c: CheckinItem; i: number }) {
  return (
    <article className={cx("surface p-4 min-w-0", rise(i).className)} style={rise(i).style} data-checkin-of={c.user.id}>
      <div className="flex items-center gap-2.5 mb-3"><Avatar user={{ display_name: c.user.name, avatar_url: c.user.avatar_url }} size={28} />
        <div className="min-w-0"><div className="text-[13.5px] font-semibold text-fg-strong truncate">{c.user.name}{c.mine && <span className="text-fg-subtle font-normal"> · {t("goals.ci_you")}</span>}</div>
          <div className="text-[11.5px] text-fg-subtle">{fmtDateTime(c.updated_at)}</div></div></div>
      <div className="space-y-3"><Block label={t("goals.ci_went_well")} text={c.went_well} /><Block label={t("goals.ci_stuck")} text={c.stuck} tone="warn" /><Block label={t("goals.ci_focus")} text={c.focus} /></div>
    </article>
  );
}

/** Claude-Zusammenfassung: Vorschau (bearbeitbar), erst nach „Für das Team speichern“ sichtbar. */
export function SummarizeDialog({ gid, week, onClose, onSaved }: { gid: string; week: string; onClose: () => void; onSaved: () => void }) {
  const [state, setState] = useState<"starting" | "running" | "ready" | "error">("starting");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const job = useRef<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    (async () => {
      try {
        const j = await api<any>(`/guilds/${gid}/goals/checkins/summarize`, { body: { week_start: week } });
        job.current = j.id; setState("running");
        for (let n = 0; n < 600 && alive.current; n++) {
          await new Promise((r) => setTimeout(r, 700));
          if (!alive.current) return;
          const s = await api<any>(`/goals/jobs/${j.id}`);
          if (s.state === "ready") { setText(s.preview.text); setState("ready"); return; }
          if (s.state === "error") { setError(s.error ?? t("goals.ci_ai_failed")); setState("error"); return; }
        }
      } catch (e: any) { if (alive.current) { setError(e.message); setState("error"); } }
    })();
    return () => { alive.current = false; };
  }, [gid, week]);
  const close = () => { if (job.current && state !== "ready") api(`/goals/jobs/${job.current}`, { method: "DELETE" }).catch(() => {}); onClose(); };
  const save = async () => {
    if (!job.current) return;
    setBusy(true);
    try { await api(`/goals/jobs/${job.current}/apply`, { body: { text } }); playUi("success"); toast(t("goals.ci_summary_saved")); onSaved(); job.current = null; onClose(); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const discard = () => { if (job.current) api(`/goals/jobs/${job.current}`, { method: "DELETE" }).catch(() => {}); job.current = null; onClose(); };
  return (
    <Modal title={t("goals.ci_ai_title")} subtitle={t("goals.ci_ai_sub")} icon={<Sparkles size={18} />} size="md" onClose={close}
      footer={state === "ready" ? <><Button kind="ghost" onClick={discard}>{t("goals.ci_ai_discard")}</Button><Button loading={busy} disabled={!text.trim()} onClick={save}>{t("goals.ci_ai_save")}</Button></> : <Button kind="ghost" onClick={close}>{state === "error" ? t("goals.close") : t("goals.cancel")}</Button>}>
      <div data-testid="summarize-dialog" data-phase={state} aria-live="polite">
        {(state === "starting" || state === "running") && <div className="flex items-center gap-3 py-8 justify-center text-fg-muted text-[13.5px]"><Spinner size={18} />{t("goals.ci_ai_running")}</div>}
        {state === "error" && <div role="alert" className="flex items-start gap-2 py-4 text-[13.5px] text-danger"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />{error}</div>}
        {state === "ready" && <>
          <Textarea label={t("goals.ci_ai_preview")} hint={t("goals.ci_ai_editable")} value={text} onChange={(e: any) => setText(e.target.value)} rows={9} maxLength={12000} />
          <p className="text-[12px] text-fg-subtle -mt-1">{t("goals.ci_ai_note")}</p>
        </>}
      </div>
    </Modal>
  );
}

export default function CheckinTab({ gid, tick, aiOpen, onAiClose, focusForm }: { gid: string; tick: number; aiOpen: boolean; onAiClose: () => void; focusForm: number }) {
  const [week, setWeek] = useState<string | undefined>(undefined);
  const [w, setW] = useState<Week | null>(null);
  const [form, setForm] = useState({ went_well: "", stuck: "", focus: "" });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const first = useRef<HTMLTextAreaElement | null>(null);
  const seq = useRef(0);
  const dirtyRef = useRef(false); dirtyRef.current = dirty;

  const load = useCallback(async () => {
    const my = ++seq.current;
    try {
      const x = await api<Week>(`/guilds/${gid}/goals/checkins${week ? `?week=${week}` : ""}`);
      if (my !== seq.current) return;
      setW(x); setErr("");
      const mine = x.items.find((i) => i.mine);
      if (!dirtyRef.current) setForm({ went_well: mine?.went_well ?? "", stuck: mine?.stuck ?? "", focus: mine?.focus ?? "" });
    } catch (e: any) { if (my === seq.current) setErr(e.message); }
  }, [gid, week]);
  useEffect(() => { setDirty(false); dirtyRef.current = false; }, [week]);
  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { if (focusForm && w) first.current?.focus(); }, [focusForm, !!w]);

  const mine = w?.items.find((i) => i.mine);
  const set = (k: keyof typeof form, v: string) => { setForm((f) => ({ ...f, [k]: v })); setDirty(true); };
  const empty = !form.went_well.trim() && !form.stuck.trim() && !form.focus.trim();
  const save = async () => {
    if (!w || empty) return;
    setBusy(true);
    try { const x = await api<Week>(`/guilds/${gid}/goals/checkins`, { method: "PUT", body: { week_start: w.week_start, ...form } }); setW(x); setDirty(false); playUi("success"); toast(t("goals.ci_saved")); }
    catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!w || !(await confirmDialog({ title: t("goals.ci_delete_title"), text: t("goals.ci_delete_text"), danger: true, confirm: t("goals.delete") }))) return;
    try { await api(`/guilds/${gid}/goals/checkins?week=${w.week_start}`, { method: "DELETE" }); setForm({ went_well: "", stuck: "", focus: "" }); setDirty(false); load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
  };

  if (err && !w) return <div className="text-[13px] text-danger text-center py-10" role="alert">{err}</div>;
  const others = (w?.items ?? []).filter((i) => !i.mine);
  return (
    <div className="flex flex-col gap-5" data-testid="checkin-tab">
      <div className="flex flex-wrap items-center gap-2">
        <IconButton label={t("goals.ci_prev")} disabled={!w} onClick={() => w && setWeek(w.prev_week)}><ChevronLeft size={17} /></IconButton>
        <div className="min-w-[200px] text-center"><div className="text-[14px] font-semibold text-fg-strong tabular-nums" data-testid="ci-week" aria-live="polite">{w ? weekLabel(w) : "…"}</div>
          {w && <div className="text-[11.5px] text-fg-subtle">{w.is_current ? t("goals.ci_this_week") : t("goals.ci_past_week")}</div>}</div>
        <IconButton label={t("goals.ci_next")} disabled={!w?.next_week} onClick={() => w?.next_week && setWeek(w.next_week)}><ChevronRight size={17} /></IconButton>
        {w && !w.is_current && <Button kind="ghost" size="sm" onClick={() => setWeek(undefined)}>{t("goals.ci_to_current")}</Button>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] items-start">
        <section className="surface p-5 min-w-0" aria-label={t("goals.ci_form")}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-[14px] font-semibold text-fg-strong flex items-center gap-2"><ClipboardCheck size={16} className="text-fg-muted" aria-hidden />{mine ? t("goals.ci_your") : t("goals.ci_write")}</h2>
            {mine && <Badge tone="ok"><CheckCircle2 size={12} aria-hidden />{t("goals.ci_done")}</Badge>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); save(); }}>
            <Textarea ref={first as any} label={t("goals.ci_went_well")} value={form.went_well} onChange={(e: any) => set("went_well", e.target.value)} rows={3} maxLength={3000} placeholder={t("goals.ci_went_well_ph")} disabled={!w} />
            <Textarea label={t("goals.ci_stuck")} value={form.stuck} onChange={(e: any) => set("stuck", e.target.value)} rows={3} maxLength={3000} placeholder={t("goals.ci_stuck_ph")} disabled={!w} />
            <Textarea label={t("goals.ci_focus")} value={form.focus} onChange={(e: any) => set("focus", e.target.value)} rows={2} maxLength={3000} placeholder={t("goals.ci_focus_ph")} disabled={!w} />
            <div className="flex items-center gap-2 justify-end">
              {mine && <Button type="button" kind="ghost" size="sm" icon={<Trash2 size={14} />} onClick={remove}>{t("goals.delete")}</Button>}
              <Button type="submit" loading={busy} disabled={!w || empty || (!dirty && !!mine)}>{mine ? t("goals.ci_update") : t("goals.ci_submit")}</Button>
            </div>
          </form>
          <p className="mt-3 text-[11.5px] text-fg-subtle">{t("goals.ci_visible")}</p>
        </section>

        <div className="flex flex-col gap-4 min-w-0">
          {w?.summary && (
            <section className="surface p-5 min-w-0" aria-label={t("goals.ci_summary")} data-testid="ci-summary" style={{ borderColor: "color-mix(in oklab, #d97757 35%, var(--separator))" }}>
              <div className="flex items-center gap-2 mb-2.5 text-[13px] font-semibold text-fg-strong"><Sparkles size={15} style={{ color: "#d97757" }} aria-hidden />{t("goals.ci_summary")}</div>
              <SummaryText text={w.summary.text} />
              <div className="mt-3 text-[11.5px] text-fg-subtle">{t("goals.ci_summary_by", { name: w.summary.by ?? "–", date: fmtDateTime(w.summary.at) })}</div>
            </section>
          )}
          {w && w.missing.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-fg-muted" data-testid="ci-missing"><span>{t("goals.ci_missing")}</span>
              {w.missing.map((p: Person) => <span key={p.id} className="inline-flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-full bg-bg-3"><Avatar user={{ display_name: p.name, avatar_url: p.avatar_url }} size={20} />{p.name}</span>)}</div>
          )}
          {!w ? <div className="surface h-[160px] skeleton" aria-busy="true" /> : w.items.length === 0 ? (
            <HubEmpty compact icon={<Compass size={26} />} color={COLOR} title={t("goals.ci_empty_title")} text={t("goals.ci_empty_text")} />
          ) : others.length === 0 ? <div className="text-[13px] text-fg-muted py-4">{t("goals.ci_only_you")}</div> : (
            <div className="grid gap-3 md:grid-cols-2">{others.map((c, i) => <Card key={c.id} c={c} i={i} />)}</div>
          )}
        </div>
      </div>
      {aiOpen && w && <SummarizeDialog gid={gid} week={w.week_start} onClose={onAiClose} onSaved={load} />}
    </div>
  );
}
