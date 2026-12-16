import { t } from "../i18n";
import { Keyboard } from "lucide-react";
import { useCallFx } from "./features";
import { useCallUi, setHelp } from "./ui";
import { motion, AnimatePresence, spring } from "../design/motion";
import { Kbd, Modal } from "../components/ui";

/** Schwebende Reaktionen über dem Call. */
export function ReactionLayer({ nameOf }: { nameOf: (identity: string) => string }) {
  const rs = useCallFx((s) => s.reactions);
  return (
    <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden z-[5]" data-testid="reaction-layer">
      <AnimatePresence>
        {rs.map((r) => (
          <motion.div key={r.id} className="absolute bottom-24 flex flex-col items-center" style={{ left: `${r.x}%` }} data-reaction={r.emoji}
            initial={{ y: 0, opacity: 0, scale: 0.5 }} animate={{ y: -320, opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1, 1] }} transition={{ duration: 3.4, ease: "easeOut", times: [0, 0.1, 0.7, 1] }}>
            <span className="text-[42px] leading-none drop-shadow-lg">{r.emoji}</span>
            <span className="mt-1 px-2 py-0.5 rounded-full text-[11px] text-white" style={{ background: "rgb(10 10 14 / .5)" }}>{nameOf(r.identity)}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

const KEYS: [string, string][] = [["M", t("callOverlay.mikrofon_an_aus")], ["V", t("callOverlay.kamera_an_aus")], ["S", "Bildschirm teilen / beenden"], ["H", "Hand heben / senken"], ["C", "Call-Chat"], ["P", "Teilnehmerliste"], ["F", "Vollbild"], ["G", "Layout wechseln"], ["?", "Diese Hilfe"]];
export function ShortcutsHelp() {
  const open = useCallUi((s) => s.help);
  if (!open) return null;
  return (
    <Modal title={t("callOverlay.tastenkuerzel_im_call")} subtitle={t("callOverlay.funktionieren_solange_du_kein_textfeld")} icon={<Keyboard size={18} />} onClose={() => setHelp(false)}>
      <div className="space-y-1.5" data-testid="shortcut-help">
        {KEYS.map(([k, l]) => <div key={k} className="flex items-center justify-between text-[13.5px]"><span className="text-fg">{l}</span><Kbd>{k}</Kbd></div>)}
      </div>
    </Modal>
  );
}
