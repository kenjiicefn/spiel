// Schwebende Anruf-Karten oben rechts: eingehende Direktanrufe (Annehmen/Ablehnen) und
// der eigene ausgehende Anruf („Rufe … an“). Einmal global in App.tsx einhängen: <IncomingCall />
import { t } from "../i18n";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Phone, PhoneOff, PhoneOutgoing } from "lucide-react";
import { useStore } from "../store";
import { motion, AnimatePresence, spring } from "../design/motion";
import { Avatar } from "../components/ui";
import { useCalls, initCalls, acceptCall, declineCall, cancelOutgoing, dmTitle, findUser } from "./calls";

initCalls();

function PulseAvatar({ user, size = 52, tone = "var(--ok)" }: { user: any; size?: number; tone?: string }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {[0, 1].map((i) => (
        <motion.span key={i} aria-hidden className="absolute inset-0 rounded-full" style={{ border: `2px solid ${tone}` }}
          initial={{ scale: 1, opacity: 0.55 }} animate={{ scale: 1.55, opacity: 0 }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut", delay: i * 0.9 }} />
      ))}
      <Avatar user={user} size={size} />
    </div>
  );
}

function Elapsed({ since }: { since: number }) {
  const [, set] = useState(0);
  useEffect(() => { const h = setInterval(() => set((x) => x + 1), 1000); return () => clearInterval(h); }, []);
  const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
  return <span className="tabular-nums">{s}s</span>;
}

const RoundAction = ({ kind, label, onClick, children }: { kind: "ok" | "danger"; label: string; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} aria-label={label} title={label}
    className="press flex-1 h-10 max-md:h-12 rounded-xl flex items-center justify-center gap-1.5 text-white text-[13.5px] font-semibold hover:brightness-110 transition"
    style={{ background: `var(--${kind})`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / .22), 0 8px 20px -8px color-mix(in oklab, var(--${kind}) 80%, transparent)` }}>
    {children}{label}
  </button>
);

export default function IncomingCall() {
  const { incoming, outgoing } = useCalls();
  const dms = useStore((s) => s.dms);
  const me = useStore((s) => s.me);
  if (!me) return null;
  const outChannel = outgoing ? dms.find((d) => d.id === outgoing.channelId) : undefined;
  const outPeer = outChannel?.recipients?.find((r: any) => r.id !== me.id);
  return createPortal(
    <div className="fixed top-[max(1rem,var(--sat,0px))] right-4 max-md:right-3 z-[90] flex flex-col gap-3 w-[320px] max-w-[calc(100vw-2rem)] pointer-events-none" aria-live="assertive">
      <AnimatePresence initial={false}>
        {incoming.map((c) => {
          const ch = dms.find((d) => d.id === c.channelId);
          const caller = findUser(c.callerId);
          const group = ch?.type === "group_dm";
          return (
            <motion.div key={c.channelId} layout role="alertdialog" aria-label={t("callIncomingCall.eingehender_anruf_von_display_name", { display_name: caller.display_name })}
              className="glass-strong pointer-events-auto rounded-2xl p-4 shadow-3"
              initial={{ opacity: 0, y: -16, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40, scale: 0.96 }} transition={spring}>
              <div className="flex items-center gap-3.5">
                <PulseAvatar user={caller} />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-fg-muted flex items-center gap-1.5"><Phone size={12} className="text-ok" />{group ? t("callIncomingCall.gruppenanruf") : t("callIncomingCall.eingehender_anruf")}</div>
                  <div className="text-[16px] font-semibold text-fg-strong truncate tracking-tight">{caller.nick ?? caller.display_name}</div>
                  {group && <div className="text-[12px] text-fg-subtle truncate">{dmTitle(ch)}</div>}
                </div>
              </div>
              <div className="flex gap-2 mt-4">
                <RoundAction kind="danger" label={t("callIncomingCall.ablehnen")} onClick={() => declineCall(c.channelId)}><PhoneOff size={16} /></RoundAction>
                <RoundAction kind="ok" label={t("callIncomingCall.annehmen")} onClick={() => acceptCall(c.channelId)}><Phone size={16} /></RoundAction>
              </div>
            </motion.div>
          );
        })}
        {outgoing && (
          <motion.div key={"out-" + outgoing.channelId} layout className="glass-strong pointer-events-auto rounded-2xl p-4 shadow-3"
            initial={{ opacity: 0, y: -16, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.96 }} transition={spring}>
            <div className="flex items-center gap-3.5">
              <PulseAvatar user={outPeer ?? { display_name: dmTitle(outChannel) }} tone="var(--brand)" />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-fg-muted flex items-center gap-1.5"><PhoneOutgoing size={12} className="text-brand" />{t("callIncomingCall.rufe_an")} <Elapsed since={outgoing.since} /></div>
                <div className="text-[16px] font-semibold text-fg-strong truncate tracking-tight">{dmTitle(outChannel)}</div>
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <RoundAction kind="danger" label={t("callControls.auflegen")} onClick={() => cancelOutgoing()}><PhoneOff size={16} /></RoundAction>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
