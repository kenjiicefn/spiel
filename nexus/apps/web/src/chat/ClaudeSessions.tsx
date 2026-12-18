// „Sitzung übernehmen“: eine bestehende Claude-Code-Sitzung von diesem PC im Claude-Kanal weiterführen.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "../design/motion";
import { FolderInput, Search, MessageSquare, Cloud, Monitor, Check, FolderOpen } from "lucide-react";
import { api } from "../api";
import { Modal, Button, IconButton, Input, EmptyState, Skeleton, Badge, toast, confirmDialog } from "../components/ui";
import { playUi } from "../design/sounds";

export type LocalSession = { id: string; project: string; projectPath: string | null; title: string; at: string; messages: number; size: number; tooLarge: boolean; partial: boolean };

/** „vor 5 Min.“, „gestern“, sonst Datum. */
export function relDate(iso: string, now = Date.now()) {
  const t = new Date(iso).getTime();
  const m = Math.max(0, Math.round((now - t) / 60000));
  if (m < 1) return "gerade eben";
  if (m < 60) return `vor ${m} Min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} Std.`;
  const d = Math.round(h / 24);
  if (d === 1) return "gestern";
  if (d < 7) return tr("chatClaudeSessions.vor_d_tagen", { d });
  return new Date(t).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : "numeric" });
}

/** Kopfzeilen-Knopf; nur sichtbar, wenn für dieses Konto ein Claude-Abo verbunden ist. */
export function ImportSessionButton({ channelId }: { channelId: string }) {
  const [open, setOpen] = useState(false);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    let alive = true;
    api<{ connected: boolean }>(`/channels/${channelId}/claude-abo`).then((r) => alive && setConnected(r.connected)).catch(() => {});
    return () => { alive = false; };
  }, [channelId]);
  if (!connected) return null;
  return (
    <>
      <IconButton label={tr("chatClaudeSessions.sitzung_uebernehmen")} onClick={() => setOpen(true)}><FolderInput size={18} /></IconButton>
      <AnimatePresence>{open && <SessionsModal channelId={channelId} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function SessionsModal({ channelId, onClose }: { channelId: string; onClose: () => void }) {
  const [state, setState] = useState<"loading" | "remote" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [list, setList] = useState<LocalSession[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const st = await api<{ canImportSessions?: boolean }>("/me/claude-abo");
        if (!alive) return;
        if (!st.canImportSessions) { setState("remote"); return; }
        const r = await api<{ sessions: LocalSession[] }>("/me/claude-sessions");
        if (!alive) return;
        setList(r.sessions); setState("ready");
      } catch (e: any) { if (alive) { setError(e.message); setState("error"); } }
    })();
    return () => { alive = false; };
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((s) => `${s.title} ${s.project} ${s.projectPath ?? ""}`.toLowerCase().includes(t)) : list;
  }, [list, q]);
  const chosen = list.find((s) => s.id === sel) ?? null;

  const adopt = async () => {
    if (!chosen) return;
    const ok = await confirmDialog({
      title: "Sitzung übernehmen?",
      text: tr("chatClaudeSessions.title_wird_in_diesem_kanal", { title: chosen.title }),
      confirm: tr("chatClaudeSessions.uebernehmen"),
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/channels/${channelId}/claude-abo/adopt`, { body: { sessionId: chosen.id } });
      playUi("success");
      toast(tr("chatClaudeSessions.sitzung_title_uebernommen", { title: chosen.title }), { kind: "success" });
      onClose();
    } catch (e: any) { toast(e.message); setBusy(false); }
  };

  return (
    <Modal title={tr("chatClaudeSessions.sitzung_uebernehmen")} icon={<FolderInput size={18} />} onClose={onClose} size="lg"
      subtitle={tr("chatClaudeSessions.fuehre_eine_claude_code_sitzung")}
      footer={state === "ready" ? <>
        <Button kind="ghost" onClick={onClose}>{tr("chatChatDialogs.abbrechen")}</Button>
        <Button onClick={adopt} disabled={!chosen || chosen.tooLarge} loading={busy} icon={<Check size={15} />}>{tr("chatClaudeSessions.uebernehmen")}</Button>
      </> : <Button kind="ghost" onClick={onClose}>{tr("callRoster.schliessen")}</Button>}>
      {state === "loading" && <div className="space-y-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[56px] rounded-xl" />)}</div>}
      {state === "remote" && (
        <EmptyState icon={<Monitor size={24} />} title={tr("chatClaudeSessions.nur_in_der_desktop_app")}
          text={tr("chatClaudeSessions.deine_claude_code_sitzungen_liegen")} />
      )}
      {state === "error" && <EmptyState icon={<FolderOpen size={24} />} title={tr("chatClaudeSessions.sitzungen_konnten_nicht_geladen_werden")} text={error} />}
      {state === "ready" && (
        <>
          <Input autoFocus icon={<Search size={15} />} placeholder={tr("chatClaudeSessions.sitzungen_durchsuchen_2")} aria-label={tr("chatClaudeSessions.sitzungen_durchsuchen")} value={q} onChange={(e) => setQ(e.target.value)} wrapClassName="!mb-2.5" />
          {list.length === 0 ? (
            <EmptyState icon={<MessageSquare size={24} />} title={tr("chatClaudeSessions.keine_sitzungen_gefunden")} text={tr("chatClaudeSessions.auf_diesem_pc_liegen_noch")} />
          ) : shown.length === 0 ? (
            <div className="text-center text-[13.5px] text-fg-muted py-8">{tr("chatClaudeSessions.nichts_gefunden_fuer_q", { q })}</div>
          ) : (
            <ul role="listbox" aria-label={tr("chatClaudeSessions.lokale_claude_code_sitzungen")} className="max-h-[46vh] overflow-y-auto -mx-1.5 px-1.5 space-y-1">
              {shown.map((s) => {
                const on = s.id === sel;
                return (
                  <li key={s.id} role="option" aria-selected={on}>
                    <button type="button" disabled={s.tooLarge} onClick={() => setSel(on ? null : s.id)} onDoubleClick={() => !s.tooLarge && setSel(s.id)}
                      className={`press w-full text-left rounded-xl px-3.5 py-2.5 flex items-start gap-3 border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${on ? "border-claude/60 bg-claude/10" : "border-transparent hover:bg-bg-hover"}`}>
                      <span className={`mt-0.5 w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${on ? "border-claude bg-claude text-white" : "border-[var(--separator)]"}`}>{on && <Check size={11} strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium text-fg-strong truncate">{s.title}</span>
                        <span className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[12px] text-fg-muted mt-0.5">
                          <span className="inline-flex items-center gap-1 min-w-0 max-w-full truncate" title={s.projectPath ?? s.project}><FolderOpen size={11} className="shrink-0" /><span className="truncate">{s.project}</span></span>
                          <span>·</span><span>{relDate(s.at)}</span>
                          <span>·</span><span>{s.messages}{s.partial ? "+" : ""} Nachricht{s.messages === 1 ? "" : "en"}</span>
                          {s.tooLarge && <Badge tone="warn">{tr("chatClaudeSessions.zu_gross")}</Badge>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      <div className="mt-4 rounded-xl bg-bg-2 px-3.5 py-3 flex gap-3 text-[12.5px] text-fg-muted leading-relaxed">
        <Cloud size={16} className="shrink-0 mt-0.5 text-fg-subtle" />
        <div>
          {tr("chatClaudeSessions.sitzungen_aus")} <b className="text-fg">claude.ai</b> {tr("chatClaudeSessions.oder_der_cloud_lassen_sich")} <code className="px-1 rounded bg-bg-hover text-fg">claude --teleport</code> {tr("chatClaudeSessions.holst_du_eine_cloud_sitzung")}
        </div>
      </div>
    </Modal>
  );
}
