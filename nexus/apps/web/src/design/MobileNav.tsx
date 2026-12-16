// Handy-Navigation (unter 768 px): untere Tab-Leiste (Chat · Heute · Anrufe · Profil) und das Anrufe-Sheet.
// Wird von App.tsx eingebunden; auf dem Desktop rendert nichts davon.
import { t as tr } from "../i18n";
import { useEffect, useState } from "react";
import { MessageCircle, LayoutDashboard, Phone, UserRound, Volume2, Mic2, MicOff, Mic, PhoneOff, Headphones, HeadphoneOff } from "lucide-react";
import { useStore } from "../store";
import { useVoice, leaveVoice, toggleMute, toggleDeafen } from "../voice";
import { Sheet, EmptyState, IconButton, ListRow, Avatar, Badge } from "../components/ui";
import { setDrawer, useNavUi } from "../components/Shortcuts";
import { isHub } from "../modules";
import { motion, springSnappy } from "./motion";
import { playUi } from "./sounds";
import { useMobileUi, setCallsSheet } from "./mobile";

const VOICE_TYPES = ["voice", "stage"];
const CHAT_TYPES = ["text", "announcement", "claude", "forum"];

export function TabBar({ hidden }: { hidden: boolean }) {
  const { guildId, channelId, guilds, dms, select, openModal, me, unread } = useStore();
  const drawer = useNavUi((s) => s.drawer);
  const calls = useMobileUi((s) => s.calls);
  const v = useVoice();
  const guild = guilds.find((g) => g.id === guildId);
  const cur = guild?.channels.find((c) => c.id === channelId) ?? dms.find((d) => d.id === channelId);
  const hub = isHub(channelId);
  const inVoiceView = !!cur && VOICE_TYPES.includes(cur.type);
  const mentions = Object.values(unread).reduce((n: number, u: any) => n + (u?.mention ? u.count : 0), 0);
  const [lastChat, setLastChat] = useState<string | null>(null);
  useEffect(() => { if (cur && !hub && !inVoiceView) setLastChat(cur.id); }, [cur?.id, hub, inVoiceView]);

  const goChat = () => {
    if (!hub && !inVoiceView && (guildId || channelId)) { setDrawer(!drawer); return; } // zweiter Tipp: Kanalliste
    if (guild) {
      const target = guild.channels.find((c) => c.id === lastChat) ?? guild.channels.find((c) => CHAT_TYPES.includes(c.type));
      select(guild.id, target?.id ?? null);
    } else select(null, lastChat && dms.some((d) => d.id === lastChat) ? lastChat : null);
  };
  const goToday = () => { if (guild) select(guild.id, "hub:today"); else setDrawer(true); };

  const tabs = [
    { id: "chat", label: "Chat", icon: MessageCircle, active: !hub && !inVoiceView && !calls, badge: mentions, onClick: goChat },
    { id: "today", label: tr("designMobileNav.heute"), icon: LayoutDashboard, active: hub && !calls, onClick: goToday },
    { id: "calls", label: tr("designMobileNav.anrufe"), icon: Phone, active: calls || inVoiceView, dot: !!v.channelId, onClick: () => { playUi("tap"); setCallsSheet(true); } },
    { id: "me", label: tr("designMobileNav.profil"), icon: UserRound, active: false, onClick: () => { playUi("tap"); openModal("profile", { userId: me?.id }); } },
  ];
  return (
    <nav className="tabbar" data-hidden={hidden} aria-label={tr("designMobileNav.hauptnavigation")}>
      {tabs.map((t) => (
        <button key={t.id} onClick={t.onClick} aria-current={t.active ? "page" : undefined} data-tab={t.id}
          className={`touch-keep relative flex-1 min-w-0 h-[60px] flex flex-col items-center justify-center gap-0.5 transition-colors ${t.active ? "text-fg-strong" : "text-fg-muted"}`}>
          {t.active && <motion.span layoutId="tab-pill" className="absolute top-1.5 h-[30px] w-14 rounded-full" transition={springSnappy}
            style={{ background: "color-mix(in oklab, var(--brand) 20%, transparent)", boxShadow: "inset 0 0 0 0.5px color-mix(in oklab, var(--brand) 40%, transparent)" }} />}
          <span className="relative h-[30px] flex items-center justify-center">
            <t.icon size={21} strokeWidth={t.active ? 2.3 : 1.9} className={t.active ? "text-brand" : ""} />
            {t.badge ? <span className="absolute -top-0.5 left-[calc(50%+6px)] min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-bold tabular-nums flex items-center justify-center" style={{ boxShadow: "0 0 0 2px var(--glass-strong)" }}>{t.badge > 99 ? "99+" : t.badge}</span> : null}
            {t.dot ? <span className="absolute top-0.5 left-[calc(50%+7px)] w-2.5 h-2.5 rounded-full bg-ok" style={{ boxShadow: "0 0 0 2px var(--glass-strong)" }} /> : null}
          </span>
          <span className="relative text-[10.5px] font-medium leading-none">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

/** Anrufe: laufender Anruf mit Schnellsteuerung + Sprachkanäle des Servers. */
export function CallsSheet() {
  const open = useMobileUi((s) => s.calls);
  const { guilds, guildId, select, voice, members } = useStore();
  const v = useVoice();
  if (!open) return null;
  const guild = guilds.find((g) => g.id === guildId);
  const chans = (guild?.channels ?? []).filter((c) => VOICE_TYPES.includes(c.type));
  const memberMap = Object.fromEntries((members[guildId ?? ""] ?? []).map((m: any) => [m.id, m]));
  const go = (gid: string | null, cid: string) => { setCallsSheet(false); select(gid, cid); };
  return (
    <Sheet title={tr("designMobileNav.anrufe")} onClose={() => setCallsSheet(false)}>
      {v.channelId && (
        <div className="surface-brand p-3.5 mb-5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center text-ok" style={{ background: "color-mix(in oklab, var(--ok) 16%, transparent)" }}><Volume2 size={18} /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ok">{v.connecting ? tr("callLobby.verbinde") : tr("designMobileNav.verbunden")}</div>
              <div className="text-[13px] text-fg-strong truncate">{v.channelName}</div>
            </div>
            <button className="text-[13px] text-brand font-semibold px-2 min-h-11" onClick={() => go(v.guildId, v.channelId!)}>{tr("chatchatState.oeffnen")}</button>
          </div>
          <div className="flex gap-2 mt-3">
            <IconButton label={v.muted ? tr("voiceBar.stummschaltung_aufheben") : tr("callControls.stummschalten")} size="lg" onClick={() => toggleMute()} className={`flex-1 !w-auto bg-bg-3 ${v.muted ? "!text-danger" : ""}`}>{v.muted ? <MicOff size={19} /> : <Mic size={19} />}</IconButton>
            <IconButton label={tr("voiceBar.ton_aus")} size="lg" onClick={toggleDeafen} className={`flex-1 !w-auto bg-bg-3 ${v.deafened ? "!text-danger" : ""}`}>{v.deafened ? <HeadphoneOff size={19} /> : <Headphones size={19} />}</IconButton>
            <IconButton label={tr("chatCodeRepoTab.trennen")} size="lg" tone="danger" onClick={leaveVoice} className="flex-1 !w-auto bg-danger/12"><PhoneOff size={19} /></IconButton>
          </div>
        </div>
      )}
      {guild ? (
        chans.length ? (
          <>
            <div className="section-label px-1 mb-2">{tr("designMobileNav.sprachkanaele_in_name", { name: guild.name })}</div>
            <div className="surface overflow-hidden [&>*+*]:border-t [&>*+*]:border-[var(--separator)]">
              {chans.map((c) => {
                const vs = voice[c.id] ?? [];
                return (
                  <ListRow key={c.id} icon={c.type === "stage" ? Mic2 : Volume2} color={c.type === "stage" ? "#bf5af2" : "#30d158"} title={c.name}
                    subtitle={vs.length ? vs.map((s: any) => memberMap[s.userId]?.nick ?? memberMap[s.userId]?.display_name ?? "…").join(", ") : tr("designMobileNav.niemand_da")}
                    right={vs.length ? <span className="flex -space-x-2">{vs.slice(0, 3).map((s: any) => <Avatar key={s.userId} user={memberMap[s.userId]} size={24} />)}</span> : c.id === v.channelId ? <Badge tone="ok">{tr("designMobileNav.verbunden")}</Badge> : undefined}
                    onClick={() => go(guild.id, c.id)} />
                );
              })}
            </div>
          </>
        ) : <EmptyState icon={<Phone size={24} />} title={tr("designMobileNav.keine_sprachkanaele")} text={tr("designMobileNav.lege_in_diesem_server_einen")} />
      ) : !v.channelId && <EmptyState icon={<Phone size={24} />} title={tr("designMobileNav.waehle_einen_server")} text={tr("designMobileNav.sprachkanaele_findest_du_in_deinen")} />}
    </Sheet>
  );
}
