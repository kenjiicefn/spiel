import { t } from "../i18n";
import { Mic, MicOff, Headphones, HeadphoneOff, Settings, PhoneOff, Video, ScreenShare, Signal } from "lucide-react";
import { useStore, STATUS_LABEL } from "../store";
import { useVoice, toggleMute, toggleDeafen, leaveVoice, toggleVideo, toggleScreen } from "../voice";
import { Avatar, IconButton } from "./ui";
import NowPlaying from "../modules/connectors/NowPlaying";
import { motion, AnimatePresence, spring, tween, DUR } from "../design/motion";

export default function VoiceBar() {
  const { me, openModal, select } = useStore();
  const v = useVoice();
  const inCall = !!(v.channelId || v.connecting);
  return (
    <div className="shrink-0 p-2 pt-0">
      <div className="glass-subtle edge rounded-[14px] overflow-hidden">
        <AnimatePresence initial={false}>
          {inCall && (
            <motion.div key="call" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0, transition: tween(DUR.fast) }} transition={spring} style={{ overflow: "hidden" }}>
              <div className="px-2.5 pt-2.5 pb-2" style={{ borderBottom: "1px solid var(--separator)" }}>
                <div className="flex items-center gap-2">
                  <span className={`relative w-7 h-7 rounded-lg flex items-center justify-center ${v.connecting ? "text-warn" : "text-ok"}`}
                    style={{ background: `color-mix(in oklab, var(${v.connecting ? "--warn" : "--ok"}) 16%, transparent)` }}>
                    <Signal size={15} />
                    {!v.connecting && <span className="absolute inset-0 rounded-lg animate-ping opacity-20" style={{ background: "var(--ok)", animationDuration: "2.4s" }} />}
                  </span>
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => v.channelId && select(v.guildId, v.channelId)}>
                    <div className={`text-[12.5px] font-semibold leading-tight truncate ${v.connecting ? "text-warn" : "text-ok"}`}>{v.connecting ? t("callLobby.verbinde") : t("voiceBar.sprachverbindung_steht")}</div>
                    <div className="text-[11.5px] text-fg-muted truncate hover:text-fg">{v.channelName}</div>
                  </div>
                  <IconButton label={t("chatCodeRepoTab.trennen")} size="sm" tone="danger" onClick={leaveVoice}><PhoneOff size={16} /></IconButton>
                </div>
                {v.error && <div className="text-[11.5px] text-danger mt-1.5">{v.error}</div>}
                <div className="flex gap-1.5 mt-2">
                  <button onClick={toggleVideo} title={t("callControls.kamera")}
                    className={`press flex-1 h-8 rounded-lg flex items-center justify-center transition-colors ${v.video ? "bg-ok text-white" : "bg-bg-3 text-fg hover:bg-bg-active"}`}><Video size={16} /></button>
                  <button onClick={() => (v.screen ? toggleScreen() : openModal("screenShare"))} title={t("callControls.bildschirm_teilen")}
                    className={`press flex-1 h-8 rounded-lg flex items-center justify-center transition-colors ${v.screen ? "bg-ok text-white" : "bg-bg-3 text-fg hover:bg-bg-active"}`}><ScreenShare size={16} /></button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="px-2 empty:hidden"><NowPlaying compact /></div>
        <div className="h-[52px] pl-1.5 pr-1 flex items-center gap-0.5">
          <div className="row-interactive flex items-center gap-2.5 flex-1 min-w-0 px-1.5 py-1 cursor-pointer" onClick={() => openModal("profile", { userId: me.id })}>
            <Avatar user={me} size={32} status={me.status === "invisible" ? "offline" : me.status} />
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-fg-strong truncate leading-tight">{me.display_name}</div>
              <div className="text-[11.5px] text-fg-muted truncate leading-tight mt-0.5">{me.custom_status || STATUS_LABEL[me.status] || "@" + me.username}</div>
            </div>
          </div>
          <IconButton label={v.muted ? t("voiceBar.stummschaltung_aufheben") : t("callControls.stummschalten")} size="sm" onClick={() => toggleMute()} className={v.muted ? "!text-danger" : ""}>{v.muted ? <MicOff size={16} /> : <Mic size={16} />}</IconButton>
          <IconButton label={t("voiceBar.ton_aus")} size="sm" onClick={toggleDeafen} className={v.deafened ? "!text-danger" : ""}>{v.deafened ? <HeadphoneOff size={16} /> : <Headphones size={16} />}</IconButton>
          <IconButton label={t("voiceBar.einstellungen")} size="sm" onClick={() => openModal("userSettings")}><Settings size={16} /></IconButton>
        </div>
      </div>
    </div>
  );
}
