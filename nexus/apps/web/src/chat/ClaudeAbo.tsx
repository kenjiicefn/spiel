// Claude über das eigene Abo im Chat: Live-Status einer Antwort („Claude denkt …“, Abbrechen),
// Hinweis-Knopf zur Einrichtung und „Neuer Chat“ für Claude-Kanäle.
import { t } from "../i18n";
import { useState } from "react";
import { Square, Sparkles, SquarePen, Settings2, Ban, RefreshCw } from "lucide-react";
import { api } from "../api";
import { useStore } from "../store";
import { Button, IconButton, toast } from "../components/ui";
import { motion, AnimatePresence, tween, DUR } from "../design/motion";
import { playUi } from "../design/sounds";
import { ImportSessionButton } from "./ClaudeSessions";
import { CodeCard } from "./CodeCards";
import { CodeHeaderButton } from "./CodeHeaderButton";
import { AgentPicker } from "../modules/agents/Picker";

type Abo = { runId: string; state: "queued" | "running" | "done" | "cancelled" | "error" | "continued"; requester: string; requesterName?: string; activity?: string; ms?: number; tools?: number; trigger?: string };

const ACT_LABEL = (a?: string) => {
  if (!a) return "denkt nach";
  return a;
};

/** Pulsierende Punkte in Claude-Farbe. */
export function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="w-[5px] h-[5px] rounded-full bg-claude" animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
          transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.16, ease: "easeInOut" }} />
      ))}
    </span>
  );
}

/** Unter einer Claude-Nachricht: Status während der Antwort, Abbrechen, Hinweis „über das Abo von …“. */
export function AboStatus({ m, me, canManage }: { m: any; me: any; canManage: boolean }) {
  const abo: Abo | undefined = m.data?.abo;
  const [busy, setBusy] = useState(false);
  if (!abo || abo.state === "continued") return null;
  const live = abo.state === "queued" || abo.state === "running";
  const mayCancel = live && (abo.requester === me?.id || canManage);
  const regenerate = async () => {
    setBusy(true);
    try { await api(`/channels/${m.channelId}/claude-abo/regenerate`, { body: { messageId: m.id } }); playUi("tap"); }
    catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  const mayRegen = abo.requester === me?.id && !!abo.trigger && ["done", "error", "cancelled"].includes(abo.state);
  const cancel = async () => {
    setBusy(true);
    try { await api(`/claude-abo/runs/${abo.runId}/cancel`, { body: {} }); playUi("tap"); }
    catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  return (
    <AnimatePresence mode="wait" initial={false}>
      {live ? (
        <motion.div key="live" initial={{ opacity: 0, y: 3 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} transition={tween(DUR.base)}
          className="mt-1.5 flex items-center gap-2.5 text-[12.5px] text-fg-muted" role="status" aria-live="polite">
          <span className="inline-flex items-center gap-2 h-7 pl-2.5 pr-3 rounded-full bg-claude/10 text-claude font-medium">
            <ThinkingDots />
            <span key={abo.activity ?? abo.state} className="animate-fade-in">
              {abo.state === "queued" ? (abo.activity ? `Wartet – ${abo.activity}` : t("chatClaudeAbo.wartet")) : `Claude ${ACT_LABEL(abo.activity)} …`}
            </span>
          </span>
          {mayCancel && (
            <button type="button" onClick={cancel} disabled={busy} title={t("chatClaudeAbo.antwort_abbrechen")}
              className="press inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border border-[var(--separator)] text-fg-muted hover:text-fg hover:bg-bg-hover transition-colors disabled:opacity-50">
              <Square size={10} fill="currentColor" />{t("chatChatDialogs.abbrechen")}
            </button>
          )}
        </motion.div>
      ) : abo.state === "cancelled" ? (
        <motion.div key="cancel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-fg-subtle">
          <Ban size={11} /><span>{t("chatClaudeAbo.abgebrochen")}</span>
          {mayRegen && <button type="button" onClick={regenerate} disabled={busy} className="ml-2 inline-flex items-center gap-1 hover:text-fg transition-colors"><RefreshCw size={11} />{t("chatClaudeAbo.neu_generieren")}</button>}
        </motion.div>
      ) : abo.state === "done" && abo.requesterName ? (
        <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-fg-subtle select-none" title={abo.ms ? `${(abo.ms / 1000).toFixed(1)} s${abo.tools ? ` · ${abo.tools} Werkzeug${abo.tools === 1 ? "" : "e"}` : ""}` : undefined}>
          <Sparkles size={10} className="text-claude/70" />über das Claude-Abo von {abo.requesterName}
          {abo.tools ? <span className="ml-1.5">· {abo.tools} Werkzeug{abo.tools === 1 ? "" : "e"}</span> : null}
          {mayRegen && <button type="button" onClick={regenerate} disabled={busy} title={t("chatClaudeAbo.antwort_neu_generieren")} className="ml-2 inline-flex items-center gap-1 hover:text-fg transition-colors disabled:opacity-50"><RefreshCw size={11} />{t("chatClaudeAbo.neu_generieren")}</button>}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Wenn Claude für die Person noch nicht eingerichtet ist: Knopf direkt zur Einstellungsseite. */
export function AboHint({ m, me }: { m: any; me: any }) {
  if (m.data?.code) return <CodeCard m={m} me={me} />; // Code-Kanal: Freigabe-/Änderungs-Karten
  if (!m.data?.aboHint || m.data.aboHint !== me?.id) return null;
  return (
    <div className="mt-2">
      <Button size="sm" kind="secondary" icon={<Settings2 size={14} />} onClick={() => useStore.getState().openModal("userSettings", { tab: "claude-abo" })}>
        {t("chatClaudeAbo.claude_ueber_mein_abo_einrichten")}
      </Button>
    </div>
  );
}

/** Ist das ein Kanal, in dem jede Nachricht an Claude geht (Claude-Kanal, Thread darin, DM mit Claude)? */
export function isClaudeChat(channel: any, parent?: any, dm?: any) {
  if (channel?.type === "claude") return true;
  if (channel?.type === "thread" && parent?.type === "claude") return true;
  return !!dm?.recipients?.some((r: any) => r.id === "claude");
}

/** Kopfzeilen-Knopf „Neuer Chat“: Claude vergisst die bisherige Unterhaltung (nur für dich). */
export function NewChatButton({ channelId }: { channelId: string }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await api(`/channels/${channelId}/claude-abo/new-chat`, { body: {} }); playUi("success"); }
    catch (e: any) { toast(e.message); }
    setBusy(false);
  };
  return (
    <>
      <AgentPicker channelId={channelId} />
      <CodeHeaderButton channelId={channelId} />
      <ImportSessionButton channelId={channelId} />
      <IconButton label={t("chatClaudeAbo.neuer_chat_mit_claude")} onClick={go} disabled={busy}><SquarePen size={18} /></IconButton>
    </>
  );
}
