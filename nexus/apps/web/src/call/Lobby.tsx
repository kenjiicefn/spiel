import { t } from "../i18n";
import { useState } from "react";
import { Phone, Settings2, Link2, Radio, Mic2 } from "lucide-react";
import { useVoice, joinVoice } from "../voice";
import { Avatar, Button, IconTile, toast } from "../components/ui";
import { motion, AnimatePresence, spring } from "../design/motion";
import { DevicePanel, CameraPreview } from "./Devices";
import { callLink } from "./link";

/** Lobby vor dem Beitritt: Anwesende, Geräte & Mikrofon-Test, Link kopieren. */
export function Lobby({ channelId, title, guildId, Icon, present, memberMap, isStage, isDm }: {
  channelId: string; title: string; guildId: string | null; Icon: any; present: { userId: string }[]; memberMap: Record<string, any>; isStage: boolean; isDm: boolean;
}) {
  const v = useVoice();
  const [setup, setSetup] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(callLink(channelId)); toast(t("callControls.link_zum_call_kopiert"), { kind: "success" }); } catch { toast(t("callControls.kopieren_nicht_moeglich"), { kind: "error" }); } };
  return (
    <div className="flex-1 overflow-y-auto relative">
      <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(60% 50% at 50% 30%, color-mix(in oklab, var(--ok) 14%, transparent), transparent 70%)" }} />
      <div className="relative min-h-full flex items-center justify-center p-8 max-md:px-4 max-md:py-6">
        <motion.div className={`flex gap-10 items-center max-w-3xl w-full justify-center max-md:flex-col max-md:gap-6`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <div className="flex flex-col items-center text-center gap-4 w-full max-w-sm">
            <IconTile icon={Icon} color="var(--ok)" size={68} className="shadow-2" />
            <h2 className="text-[26px] max-md:text-[23px] font-semibold text-fg-strong tracking-tight break-words max-w-full" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
            {isStage && <p className="text-[12.5px] text-fg-muted inline-flex items-center gap-1.5"><Radio size={13} className="text-ok" />{t("callLobby.buehne_moderatoren_sprechen_alle_anderen")}</p>}
            {present.length ? (
              <div className="flex flex-col items-center gap-2">
                <div className="flex -space-x-2.5">{present.slice(0, 6).map((s) => <div key={s.userId} className="rounded-full" style={{ boxShadow: "0 0 0 3px var(--status-ring)" }}><Avatar user={memberMap[s.userId]} size={40} /></div>)}</div>
                <p className="text-fg-muted text-[13.5px]">{present.length === 1 ? t("callLobby.v_ist_hier", { v: memberMap[present[0].userId]?.display_name ?? t("callLobby.jemand") }) : t("callLobby.length_personen_im_kanal", { length: present.length })}</p>
              </div>
            ) : <p className="text-fg-muted text-[13.5px]">{t("callLobby.niemand_ist_gerade_hier_tritt")}</p>}
            <Button kind="success" size="lg" icon={<Phone size={17} />} loading={v.connecting} onClick={() => joinVoice(channelId, title, guildId)} className="mt-1 w-full min-w-56 max-md:min-w-0">
              {v.connecting ? t("callLobby.verbinde") : t("callLobby.sprachkanal_beitreten")}
            </Button>
            <div className="flex gap-2 w-full">
              <Button kind="secondary" size="sm" icon={<Settings2 size={14} />} onClick={() => setSetup(!setup)} aria-expanded={setup} className="flex-1">{t("callLobby.geraete_test")}</Button>
              {!isDm && <Button kind="secondary" size="sm" icon={<Link2 size={14} />} onClick={copy} className="flex-1">{t("callLobby.link_kopieren")}</Button>}
            </div>
            <p className="text-[12px] text-fg-subtle">{t("callLobby.mikrofon_kamera_und_bildschirm_schaltest")} <kbd className="kbd">M</kbd> {t("callLobby.mikro")} <kbd className="kbd">H</kbd> Hand, <kbd className="kbd">?</kbd> {t("callLobby.kuerzel")}</p>
            {v.error && <div className="text-danger text-[13px]">{v.error}</div>}
          </div>
          <AnimatePresence initial={false}>
            {setup && (
              <motion.div key="setup" className="w-full max-w-sm glass-strong shadow-2 rounded-2xl p-4 overflow-hidden" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={spring} data-testid="lobby-setup">
                <div className="flex items-center gap-2 mb-3 text-fg-strong font-semibold text-[14px]"><Mic2 size={15} />{t("callLobby.geraete_mikrofon_test")}</div>
                <DevicePanel compact />
                <div className="mt-3"><CameraPreview /></div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
