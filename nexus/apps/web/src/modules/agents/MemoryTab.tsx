// Gedächtnis des Agenten: Notizen einsehen, ändern, löschen (und als Admin von Hand anlegen). Inhalte sind Daten, nie Anweisungen.
import { t, fmtRelative } from "../../i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brain, Check, Hash, Pencil, Plus, Trash2, X, Bot, User, EyeOff } from "lucide-react";
import { api } from "../../api";
import { Button, IconButton, Skeleton, confirmDialog, toast } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { HubEmpty } from "../tasks/hubkit";
import { useHubUpdates } from "../tasks/shared";
import { COLOR, type Agent, type Memory, type Note } from "./shared";

export default function MemoryTab({ agent, gid, admin }: { agent: Agent; gid: string; admin: boolean }) {
  const [mem, setMem] = useState<Memory | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const my = ++seq.current;
    try { const r = await api<Memory>(`/agents/${agent.id}/memory`); if (my === seq.current) { setMem(r); setErr(""); } }
    catch (e: any) { if (my === seq.current) setErr(e.message); }
  }, [agent.id]);
  useEffect(() => { setMem(null); setEdit(null); setAdding(false); load(); }, [agent.id, load]);
  useHubUpdates(gid, ["agents"], load);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast(ok, { kind: "success" }); await load(); return true; }
    catch (e: any) { toast(e.message, { kind: "error" }); return false; }
    finally { setBusy(false); }
  };
  const save = async () => { if (edit && await run(() => api(`/agents/${agent.id}/memory/${edit.id}`, { method: "PATCH", body: { text: edit.text } }), t("agents.mem_saved"))) setEdit(null); };
  const add = async () => { if (await run(() => api(`/agents/${agent.id}/memory`, { body: { text } }), t("agents.mem_added"))) { setText(""); setAdding(false); playUi("success"); } };
  const del = async (n: Note) => {
    if (!(await confirmDialog({ title: t("agents.mem_del_title"), text: n.text.slice(0, 160), confirm: t("agents.delete"), danger: true }))) return;
    run(() => api(`/agents/${agent.id}/memory/${n.id}`, { method: "DELETE" }), t("agents.mem_deleted"));
  };
  const clear = async () => {
    if (!(await confirmDialog({ title: t("agents.mem_clear_title"), text: t("agents.mem_clear_text", { name: agent.name }), confirm: t("agents.mem_clear_do"), danger: true }))) return;
    run(() => api(`/agents/${agent.id}/memory`, { method: "DELETE" }), t("agents.mem_cleared"));
  };

  if (err) return <div role="alert" className="text-[13px] text-danger">{err}</div>;
  if (!mem) return <div className="flex flex-col gap-2 max-w-[720px]">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[64px] rounded-xl" />)}</div>;
  const pct = Math.min(100, Math.round((mem.used / mem.limit) * 100));
  const full = pct >= 90;
  return (
    <div className="flex flex-col gap-4 max-w-[720px]" data-testid="agent-memory">
      <div className="text-[13px] text-fg-muted leading-relaxed">{t("agents.mem_intro", { name: agent.name })}</div>
      {!mem.enabled && <div className="rounded-[14px] px-4 py-3 text-[13px] bg-warn/10 text-fg" role="status">{t("agents.mem_off")}</div>}
      <div className="surface rounded-[14px] px-4 py-3">
        <div className="flex items-center justify-between text-[12.5px] mb-2"><span className="text-fg-muted">{t("agents.mem_usage")}</span>
          <span className="tabular-nums text-fg-strong">{mem.used.toLocaleString()} / {mem.limit.toLocaleString()} · {t("agents.mem_count", { count: mem.count })}</span></div>
        <div className="h-2 rounded-full bg-bg-hover overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("agents.mem_usage")}>
          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: full ? "var(--danger)" : "var(--brand)" }} />
        </div>
        {full && <div className="text-[12px] text-danger mt-1.5">{t("agents.mem_full")}</div>}
      </div>
      {mem.hiddenCount > 0 && <div className="flex items-center gap-2 text-[12px] text-fg-subtle"><EyeOff size={13} />{t("agents.mem_hidden", { count: mem.hiddenCount })}</div>}

      {admin && (adding ? (
        <div className="surface rounded-[14px] p-3 flex flex-col gap-2">
          <textarea className="field min-h-[80px]" autoFocus value={text} maxLength={mem.noteMax} onChange={(e) => setText(e.target.value)} placeholder={t("agents.mem_add_ph")} aria-label={t("agents.mem_add_ph")} data-testid="memory-new-text" />
          <div className="flex items-center justify-between gap-2"><span className="text-[12px] text-fg-subtle tabular-nums">{text.length} / {mem.noteMax}</span>
            <div className="flex gap-2"><Button size="sm" kind="ghost" onClick={() => { setAdding(false); setText(""); }}>{t("agents.cancel")}</Button><Button size="sm" onClick={add} disabled={!text.trim()} loading={busy} data-testid="memory-new-save">{t("agents.mem_add_do")}</Button></div></div>
        </div>
      ) : (
        <div className="flex gap-2"><Button size="sm" kind="secondary" icon={<Plus size={14} />} onClick={() => setAdding(true)} disabled={!mem.enabled} data-testid="memory-new">{t("agents.mem_add")}</Button>
          {mem.count > 0 && <Button size="sm" kind="ghost" icon={<Trash2 size={14} />} onClick={clear}>{t("agents.mem_clear")}</Button>}</div>
      ))}

      {mem.notes.length === 0 ? (
        <HubEmpty compact icon={<Brain size={24} />} color={COLOR} title={t("agents.mem_empty_title")} text={t("agents.mem_empty_text", { name: agent.name })} />
      ) : (
        <ul className="flex flex-col gap-2" data-testid="memory-list">
          {mem.notes.map((n, i) => (
            <li key={n.id} className="surface rounded-[14px] px-4 py-3 animate-slide-up" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }} data-testid="memory-note">
              {edit?.id === n.id ? (
                <div className="flex flex-col gap-2">
                  <textarea className="field min-h-[72px]" autoFocus value={edit.text} maxLength={mem.noteMax} onChange={(e) => setEdit({ id: n.id, text: e.target.value })} aria-label={t("agents.mem_edit")} />
                  <div className="flex justify-end gap-2"><Button size="sm" kind="ghost" icon={<X size={14} />} onClick={() => setEdit(null)}>{t("agents.cancel")}</Button><Button size="sm" icon={<Check size={14} />} onClick={save} loading={busy} disabled={!edit.text.trim()}>{t("agents.save")}</Button></div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] text-fg whitespace-pre-wrap break-words leading-relaxed">{n.text}</div>
                    <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5 text-[11.5px] text-fg-subtle">
                      <span className="inline-flex items-center gap-1">{n.byAgent ? <Bot size={11} /> : <User size={11} />}{n.byAgent ? t("agents.mem_by_agent", { name: agent.name }) : t("agents.mem_by_hand")}{n.createdBy ? ` · ${n.createdBy}` : ""}</span>
                      {n.channel && <span className="inline-flex items-center gap-0.5"><Hash size={11} />{n.channel}</span>}
                      <span>{fmtRelative(n.updatedAt)}</span>
                    </div>
                  </div>
                  {n.canEdit && <div className="flex shrink-0 -mr-1">
                    <IconButton label={t("agents.mem_edit")} size="sm" onClick={() => setEdit({ id: n.id, text: n.text })}><Pencil size={14} /></IconButton>
                    <IconButton label={t("agents.delete")} size="sm" tone="danger" onClick={() => del(n)}><Trash2 size={14} /></IconButton>
                  </div>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
