// Bearbeitbare Vorschau je Ergebnisart. Jede Komponente bekommt die Daten und meldet Änderungen zurück – übernommen wird erst im Dialog.
import { t, fmtCurrency, getLang } from "../../i18n";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Input, Select, Textarea } from "../../components/ui";
import type { Job } from "./shared";

type P<T = any> = { data: T; onChange: (d: T) => void; job: Job; members: { id: string; display_name: string; nick?: string | null }[] };

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");
const sel = "h-4 w-4 rounded accent-[var(--brand)] shrink-0";

function Picker({ count, total, onAll, onNone }: { count: number; total: number; onAll: () => void; onNone: () => void }) {
  return (
    <div className="flex items-center gap-3 text-[12px] text-fg-muted mb-2">
      <span aria-live="polite">{t("assist.picked", { count, total })}</span>
      <button type="button" className="text-brand hover:underline" onClick={onAll}>{t("assist.pick_all")}</button>
      <button type="button" className="text-brand hover:underline" onClick={onNone}>{t("assist.pick_none")}</button>
    </div>
  );
}

export function TextPreview({ data, onChange }: P) {
  return <Textarea label={t("assist.f_text")} value={data.text} rows={12} onChange={(e: any) => onChange({ ...data, text: e.target.value })} data-testid="assist-text" />;
}

export function MailPreview({ data, onChange, job }: P) {
  const reply = job.action === "mail.reply";
  const to: string[] = data.to ?? job.defaults.to ?? [];
  return (
    <div>
      {!reply && <Input label={t("assist.f_to")} value={to.join(", ")} onChange={(e) => onChange({ ...data, to: e.target.value.split(/[,;\s]+/).filter(Boolean) })} data-testid="assist-to" />}
      {reply && <p className="text-[12.5px] text-fg-muted mb-3">{t("assist.f_to_reply")}</p>}
      <Input label={t("assist.f_subject")} value={data.subject ?? ""} onChange={(e) => onChange({ ...data, subject: e.target.value })} data-testid="assist-subject" />
      <Textarea label={t("assist.f_body")} value={data.body} rows={12} onChange={(e: any) => onChange({ ...data, body: e.target.value })} data-testid="assist-body" />
    </div>
  );
}

export function DocumentPreview({ data, onChange }: P) {
  const items: any[] = data.items ?? [];
  const set = (i: number, patch: any) => onChange({ ...data, items: items.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const net = items.reduce((a, i) => a + Math.round(Number(i.quantity) * Number(i.unit_price_cents)), 0);
  return (
    <div>
      <Input label={t("assist.f_subject")} value={data.subject ?? ""} onChange={(e) => onChange({ ...data, subject: e.target.value })} data-testid="assist-subject" />
      <Textarea label={t("assist.f_intro")} value={data.intro_text ?? ""} rows={3} onChange={(e: any) => onChange({ ...data, intro_text: e.target.value })} />
      <div className="section-label mb-1.5">{t("assist.f_items")}</div>
      <div className="space-y-2" role="list">
        {items.map((it, i) => (
          <div key={i} role="listitem" className="surface rounded-xl p-2.5 [&>.block]:!mb-0 grid grid-cols-[1fr_72px_88px_104px_72px_32px] max-md:grid-cols-2 gap-2 items-end" data-testid="assist-item">
            <Input label={i === 0 ? t("assist.item_title") : undefined} aria-label={t("assist.item_title")} value={it.title} onChange={(e) => set(i, { title: e.target.value })} wrapClassName="!mb-0 max-md:col-span-2" />
            <Input label={i === 0 ? t("assist.item_qty") : undefined} aria-label={t("assist.item_qty")} type="number" step="any" value={it.quantity} onChange={(e) => set(i, { quantity: Number(e.target.value) })} wrapClassName="!mb-0" />
            <Input label={i === 0 ? t("assist.item_unit") : undefined} aria-label={t("assist.item_unit")} value={it.unit} onChange={(e) => set(i, { unit: e.target.value })} wrapClassName="!mb-0" />
            <Input label={i === 0 ? t("assist.item_price") : undefined} aria-label={t("assist.item_price")} type="number" step="0.01" value={(it.unit_price_cents / 100).toString()} onChange={(e) => set(i, { unit_price_cents: Math.round(Number(e.target.value) * 100) })} wrapClassName="!mb-0" />
            <Select aria-label={t("assist.item_tax")} value={it.tax_rate} onChange={(e: any) => set(i, { tax_rate: Number(e.target.value) })} className="!mb-0">{[19, 7, 0].map((r) => <option key={r} value={r}>{r} %</option>)}</Select>
            <IconButton label={t("assist.item_remove")} size="sm" onClick={() => onChange({ ...data, items: items.filter((_, k) => k !== i) })}><Trash2 size={14} /></IconButton>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between mt-2 mb-3">
        <Button kind="ghost" size="sm" icon={<Plus size={14} />} onClick={() => onChange({ ...data, items: [...items, { title: "", description: "", quantity: 1, unit: "Stk.", unit_price_cents: 0, tax_rate: 19 }] })}>{t("assist.item_add")}</Button>
        <div className="text-[13px] text-fg-muted tabular-nums">{t("assist.net_total")}: <b className="text-fg-strong">{fmtCurrency(net)}</b></div>
      </div>
      <Textarea label={t("assist.f_outro")} value={data.outro_text ?? ""} rows={2} onChange={(e: any) => onChange({ ...data, outro_text: e.target.value })} />
      <p className="text-[12px] text-fg-subtle">{t("assist.draft_note")}</p>
    </div>
  );
}

export function TaskPreview({ data, onChange }: P) {
  return (
    <div>
      <Input label={t("assist.f_title")} value={data.title} onChange={(e) => onChange({ ...data, title: e.target.value })} data-testid="assist-title" />
      <Textarea label={t("assist.f_desc")} value={data.description ?? ""} rows={8} onChange={(e: any) => onChange({ ...data, description: e.target.value })} />
      <Input label={t("assist.f_due")} type="date" value={data.due_date ?? ""} onChange={(e) => onChange({ ...data, due_date: e.target.value || null })} wrapClassName="max-w-[220px]" />
    </div>
  );
}

export function TaskUpdatePreview({ data, onChange, job }: P) {
  return (
    <div>
      {job.defaults.task_title && <p className="text-[12.5px] text-fg-muted mb-3">{t("assist.prev_title", { title: job.defaults.task_title })}</p>}
      <Input label={t("assist.f_title")} value={data.title} onChange={(e) => onChange({ ...data, title: e.target.value })} data-testid="assist-title" />
      <Textarea label={t("assist.f_desc")} value={data.description ?? ""} rows={12} onChange={(e: any) => onChange({ ...data, description: e.target.value })} data-testid="assist-desc" />
    </div>
  );
}

export function TasksPreview({ data, onChange, members, job }: P) {
  const list: any[] = data.tasks ?? [];
  const set = (i: number, patch: any) => onChange({ ...data, tasks: list.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const count = list.filter((x) => x.selected !== false).length;
  const withWho = job.action === "meeting.tasks";
  return (
    <div>
      <Picker count={count} total={list.length} onAll={() => onChange({ ...data, tasks: list.map((x) => ({ ...x, selected: true })) })} onNone={() => onChange({ ...data, tasks: list.map((x) => ({ ...x, selected: false })) })} />
      <div className="space-y-2" role="list">
        {list.map((x, i) => (
          <div key={i} role="listitem" data-testid="assist-task" className={cx("surface rounded-xl p-3 flex gap-3 items-start transition-opacity", x.selected === false && "opacity-55")}>
            <input type="checkbox" className={cx(sel, "mt-2.5")} checked={x.selected !== false} aria-label={t("assist.task_pick", { n: i + 1 })} onChange={(e) => set(i, { selected: e.target.checked })} />
            <div className="flex-1 min-w-0 space-y-2 [&_.block]:!mb-0">
              <Input aria-label={t("assist.f_title")} value={x.title} onChange={(e) => set(i, { title: e.target.value })} wrapClassName="!mb-0" />
              {x.description && <Textarea aria-label={t("assist.f_desc")} value={x.description} rows={2} onChange={(e: any) => set(i, { description: e.target.value })} className="!mb-0" />}
              {withWho && (
                <div className="grid grid-cols-2 max-sm:grid-cols-1 gap-2 [&>.block]:!mb-0">
                  <Select aria-label={t("assist.f_assignee")} value={x.assignee_id ?? ""} onChange={(e: any) => set(i, { assignee_id: e.target.value || null })} className="!mb-0">
                    <option value="">{t("assist.f_nobody")}</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.nick || m.display_name}</option>)}
                  </Select>
                  <Input aria-label={t("assist.f_due")} type="date" value={x.due_date ?? ""} onChange={(e) => set(i, { due_date: e.target.value || null })} wrapClassName="!mb-0" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PlanPreview({ data, onChange }: P) {
  const list: any[] = data.items ?? [];
  const set = (i: number, patch: any) => onChange({ ...data, items: list.map((x, k) => (k === i ? { ...x, ...patch } : x)) });
  const count = list.filter((x) => x.selected !== false).length;
  const days = [...new Set(list.map((x) => x.due_date))].sort();
  return (
    <div>
      {data.summary && <p className="text-[13.5px] text-fg leading-relaxed mb-3">{data.summary}</p>}
      <Picker count={count} total={list.length} onAll={() => onChange({ ...data, items: list.map((x) => ({ ...x, selected: true })) })} onNone={() => onChange({ ...data, items: list.map((x) => ({ ...x, selected: false })) })} />
      <div className="space-y-3">
        {days.map((day) => (
          <div key={day}>
            <div className="section-label mb-1">{new Date(day + "T12:00:00").toLocaleDateString(getLang() === "de" ? "de-DE" : "en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
            <div className="space-y-1.5" role="list">
              {list.map((x, i) => x.due_date !== day ? null : (
                <label key={i} role="listitem" data-testid="assist-plan-item" className={cx("surface rounded-xl px-3 py-2 flex gap-3 items-center cursor-pointer", x.selected === false && "opacity-55")}>
                  <input type="checkbox" className={sel} checked={x.selected !== false} aria-label={t("assist.plan_pick", { title: x.title ?? x.task_id })} onChange={(e) => set(i, { selected: e.target.checked })} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] text-fg-strong truncate"><span className="text-fg-subtle tabular-nums mr-1.5">{x.key}</span>{x.title ?? x.task_id}</div>
                    <div className="text-[12px] text-fg-muted truncate">{x.reason}{x.old_due ? ` · ${t("assist.old_due", { date: x.old_due })}` : ` · ${t("assist.no_due")}`}</div>
                  </div>
                  <input type="date" aria-label={t("assist.f_due")} value={x.due_date} onChange={(e) => e.target.value && set(i, { due_date: e.target.value })} className="h-8 rounded-lg bg-bg-2 border border-[var(--separator)] px-2 text-[12.5px] text-fg" />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
