// Aufgaben-Schublade: „An Claude übergeben“, Stand der Arbeit an dieser Aufgabe, Zurücknehmen/Abschließen.
import { t } from "../../i18n";
import { useCallback, useEffect, useState } from "react";
import { Bot, GitBranch, Undo2, CheckCheck, Loader2 } from "lucide-react";
import { api } from "../../api";
import { Button, Badge, toast, confirmDialog } from "../../components/ui";
import { playUi } from "../../design/sounds";
import { useHubUpdates } from "../tasks/shared";
import { type WorkView, STATE_TEXT, relTime } from "./shared";

type TW = { work: (WorkView & { userId: string; name: string; mine: boolean })[]; canHandover: boolean; blockedReason: string | null; workspace: { branch: string; repo: string } | null; canRelease: boolean; canFinish: boolean; mineTask: boolean };

export default function TaskWorkSection({ guildId, taskId, open }: { guildId: string; taskId: string; open: boolean }) {
  const [d, setD] = useState<TW | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setD(await api<TW>(`/guilds/${guildId}/tasks/${taskId}/work`)); setErr(""); } catch (e: any) { setErr(e.message); }
  }, [guildId, taskId]);
  useEffect(() => { setD(null); load(); }, [load]);
  useHubUpdates(guildId, ["team", "tasks"], load);

  const run = async (key: string, fn: () => Promise<any>, ok: string) => {
    setBusy(key);
    try { await fn(); toast(ok, { kind: "success" }); playUi("success"); await load(); } catch (e: any) { toast(e.message, { kind: "error" }); }
    setBusy("");
  };
  const handover = () => run("h", () => api(`/guilds/${guildId}/tasks/${taskId}/work/handover`, { body: {} }), "An Claude übergeben – der Auftrag steht in deinem Code-Kanal");
  const release = async () => {
    if (!(await confirmDialog({ title: "Arbeit zurücknehmen?", text: t("teamTaskWork.die_verknuepfung_mit_claude_und"), confirm: t("teamTaskWork.zuruecknehmen") }))) return;
    run("r", () => api(`/guilds/${guildId}/tasks/${taskId}/work/release`, { body: {} }), "Zurückgenommen");
  };
  const finish = () => run("f", () => api(`/guilds/${guildId}/tasks/${taskId}/work/finish`, { body: {} }), "Abgeschlossen und mit dem letzten Commit verknüpft");

  if (err && !d) return null;
  if (!d) return <section className="mt-7"><div className="section-label mb-2">Claude</div><div className="skeleton h-12 w-full !rounded-xl" aria-busy="true" /></section>;
  const active = d.work.filter((w) => w.state === "handed_over" || w.state === "working");
  const show = d.work.filter((w) => w.state !== "released").slice(0, 4);
  if (!show.length && (!open || !d.mineTask)) return null;
  return (
    <section className="mt-7" aria-label={t("teamTaskWork.arbeit_mit_claude")}>
      <div className="section-label mb-2">Claude</div>
      {show.map((w) => (
        <div key={w.userId} className="surface p-3 mb-2 text-[13px]">
          <div className="flex items-center gap-2 flex-wrap">
            <Bot size={15} className={w.claudeRunning ? "text-info" : "text-fg-subtle"} />
            <span className="text-fg-strong font-medium">{w.mine ? t("teamTaskWork.du") : w.name}</span>
            <Badge tone={w.state === "finished" ? "ok" : w.state === "working" ? "info" : "brand"}>{STATE_TEXT[w.state]}</Badge>
            {w.claudeRunning && <Badge tone="info"><Loader2 size={11} className="animate-spin" />{t("teamTaskWork.claude_laeuft")}</Badge>}
            <span className="text-fg-muted ml-auto text-[12px]">{relTime(w.lastActivityAt)}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[12.5px] text-fg-muted">
            {w.branch && <span className="inline-flex items-center gap-1 font-mono"><GitBranch size={12} />{w.branch}</span>}
            {(w.finishedCommit ?? w.lastCommit) && <span>Commit <code className="font-mono text-fg">{w.finishedCommit ?? w.lastCommit}</code></span>}
            {w.files.length > 0 && <span>{w.files.length} {w.files.length === 1 ? t("chatChatPanel.datei") : t("chatCodeCards.dateien")} geändert</span>}
          </div>
        </div>
      ))}
      <div className="flex items-center gap-2 flex-wrap">
        {d.canHandover && <Button icon={<Bot size={14} />} loading={busy === "h"} onClick={handover} title={t("teamTaskWork.erzeugt_einen_arbeitsauftrag_im_code", { v: d.workspace?.branch ?? "" })}>{t("teamTaskWork.an_claude_uebergeben")}</Button>}
        {d.canFinish && <Button kind="secondary" icon={<CheckCheck size={14} />} loading={busy === "f"} onClick={finish}>{t("teamTaskWork.abschliessen")}</Button>}
        {d.canRelease && active.length > 0 && <Button kind="ghost" icon={<Undo2 size={14} />} loading={busy === "r"} onClick={release}>{t("teamTaskWork.zuruecknehmen")}</Button>}
      </div>
      {!d.canHandover && d.blockedReason && !active.some((w) => w.mine) && <div className="text-[12.5px] text-fg-muted mt-2 max-w-md leading-relaxed" role="note">{d.blockedReason}</div>}
    </section>
  );
}
