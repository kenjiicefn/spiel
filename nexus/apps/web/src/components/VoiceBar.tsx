import { Mic, MicOff, Headphones, HeadphoneOff, Settings, PhoneOff, Video, ScreenShare, Signal } from "lucide-react";
import { useStore, STATUS_LABEL } from "../store";
import { useVoice, toggleMute, toggleDeafen, leaveVoice, toggleVideo, toggleScreen } from "../voice";
import { Avatar } from "./ui";

export default function VoiceBar() {
  const { me, openModal, select } = useStore();
  const v = useVoice();
  return (
    <div className="bg-bg-0/60" style={{ background: "color-mix(in srgb, var(--bg-0) 60%, var(--bg-1))" }}>
      {(v.channelId || v.connecting) && (
        <div className="px-2 pt-2 pb-1 border-b border-bg-active/60">
          <div className="flex items-center gap-2">
            <Signal size={18} className={v.connecting ? "text-warn" : "text-ok"} />
            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => v.channelId && select(v.guildId, v.channelId)}>
              <div className={`text-sm font-semibold ${v.connecting ? "text-warn" : "text-ok"}`}>{v.connecting ? "Verbinde …" : "Sprachverbindung steht"}</div>
              <div className="text-xs text-fg-muted truncate hover:underline">{v.channelName}</div>
            </div>
            <button title="Trennen" onClick={leaveVoice} className="p-1.5 rounded hover:bg-bg-hover text-fg"><PhoneOff size={18} /></button>
          </div>
          {v.error && <div className="text-xs text-danger mt-1">{v.error}</div>}
          <div className="flex gap-2 mt-2">
            <button onClick={toggleVideo} className={`flex-1 py-1.5 rounded flex justify-center ${v.video ? "bg-ok text-white" : "bg-bg-active hover:brightness-125"}`} title="Kamera"><Video size={18} /></button>
            <button onClick={() => (v.screen ? toggleScreen() : openModal("screenShare"))} className={`flex-1 py-1.5 rounded flex justify-center ${v.screen ? "bg-ok text-white" : "bg-bg-active hover:brightness-125"}`} title="Bildschirm teilen"><ScreenShare size={18} /></button>
          </div>
        </div>
      )}
      <div className="h-[52px] px-2 flex items-center gap-1">
        <div className="flex items-center gap-2 flex-1 min-w-0 p-1 rounded hover:bg-bg-hover cursor-pointer" onClick={() => openModal("profile", { userId: me.id })}>
          <Avatar user={me} size={32} status={me.status === "invisible" ? "offline" : me.status} />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-fg-strong truncate">{me.display_name}</div>
            <div className="text-xs text-fg-muted truncate">{me.custom_status || STATUS_LABEL[me.status] || "@" + me.username}</div>
          </div>
        </div>
        <button onClick={() => toggleMute()} title={v.muted ? "Stummschaltung aufheben" : "Stummschalten"} className={`p-1.5 rounded hover:bg-bg-hover ${v.muted ? "text-danger" : ""}`}>{v.muted ? <MicOff size={19} /> : <Mic size={19} />}</button>
        <button onClick={toggleDeafen} title="Ton aus" className={`p-1.5 rounded hover:bg-bg-hover ${v.deafened ? "text-danger" : ""}`}>{v.deafened ? <HeadphoneOff size={19} /> : <Headphones size={19} />}</button>
        <button onClick={() => openModal("userSettings")} title="Einstellungen" className="p-1.5 rounded hover:bg-bg-hover"><Settings size={19} /></button>
      </div>
    </div>
  );
}
