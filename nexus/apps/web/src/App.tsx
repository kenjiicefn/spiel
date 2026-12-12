// sounds vor store auswerten: store → voice → sounds → store wäre sonst ein Zyklus (useStore noch nicht initialisiert)
import "./design/sounds";
import { useEffect, useState } from "react";
import { useStore, connectRealtime } from "./store";
import { api, closeSocket } from "./api";
import Auth from "./views/Auth";
import ServerBar from "./components/ServerBar";
import Sidebar from "./components/Sidebar";
import MemberList from "./components/MemberList";
import ChatView from "./views/ChatView";
import FriendsView from "./views/FriendsView";
import VoiceView from "./views/VoiceView";
import FilesView from "./views/FilesView";
import DatabaseView from "./views/DatabaseView";
import DocsView from "./views/DocsView";
import ForumView from "./views/ForumView";
import Modals from "./components/Modals";
import IncomingCall from "./call/IncomingCall";
import { useVoice } from "./voice";
import UploadTray from "./components/UploadTray";
import VoiceBar from "./components/VoiceBar";
import { Toaster, ConfirmHost } from "./components/ui";
import { Logo } from "./design/Logo";
import { PageTransition, motion, AnimatePresence, spring, tween, DUR } from "./design/motion";
import CommandPalette from "./components/CommandPalette";
import { ShortcutsHost, useGlobalShortcuts, useNavUi, setDrawer } from "./components/Shortcuts";
import { IconButton } from "./components/ui";
import { PanelLeft } from "lucide-react";
import { isHub, HubView } from "./modules";

export default function App() {
  const [state, setState] = useState<"loading" | "auth" | "app">("loading");
  const me = useStore((s) => s.me);

  const boot = async () => {
    try {
      await useStore.getState().loadMe();
      await Promise.all([useStore.getState().loadGuilds(), useStore.getState().loadDms(), useStore.getState().loadRelationships()]);
      connectRealtime();
      import("./modules/calendar/reminders").then((m) => m.installCalendarReminders()).catch(() => {});
      import("./modules/social/reminders").then((m) => m.installSocialReminders()).catch(() => {});
      const inv = location.pathname.match(/^\/invite\/([\w-]+)/)?.[1] ?? sessionStorage.getItem("nexus.invite");
      if (inv) { sessionStorage.removeItem("nexus.invite"); history.replaceState(null, "", "/"); useStore.getState().openModal("joinInvite", { code: inv }); }
      const [, g, c] = location.hash.match(/^#\/([^/]+)\/?([^/]*)/) ?? [];
      if (g && g !== "@me") useStore.getState().select(g, c || null); else useStore.getState().select(null, c || null);
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
      setState("app");
    } catch {
      const inv = location.pathname.match(/^\/invite\/([\w-]+)/)?.[1];
      if (inv) sessionStorage.setItem("nexus.invite", inv);
      setState("auth");
    }
  };
  useEffect(() => { boot(); }, []);

  if (state === "loading") return (
    <div className="h-full flex flex-col items-center justify-center gap-5">
      <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={spring} style={{ filter: "drop-shadow(0 14px 30px rgb(91 108 246 / .4))" }}>
        <div className="animate-pulse"><Logo size={64} /></div>
      </motion.div>
      <div className="w-28 h-1 rounded-full bg-bg-3 overflow-hidden"><div className="h-full w-1/3 rounded-full bg-brand" style={{ animation: "nx-shimmer 1.2s linear infinite", background: "linear-gradient(90deg, transparent, var(--brand), transparent)", width: "100%", backgroundSize: "200% 100%" }} /></div>
    </div>
  );
  return (
    <>
      {state === "auth" || !me ? <Auth onDone={boot} /> : <Shell />}
      <Toaster />
      <ConfirmHost />
    </>
  );
}

export async function logout() {
  await api("/auth/logout", { method: "POST", body: {} });
  closeSocket();
  location.reload();
}

function Shell() {
  const { guildId, channelId, guilds, dms, memberListOpen } = useStore();
  const guild = guilds.find((g) => g.id === guildId);
  const hub = isHub(channelId);
  const channel = hub ? undefined : guild ? guild.channels.find((c) => c.id === channelId) : dms.find((d) => d.id === channelId);
  const [thread, setThread] = useState<any>(null);
  useEffect(() => { setThread(null); }, [channelId]);
  useEffect(() => {
    const h = () => { if (!document.hidden && channelId) api(`/channels/${channelId}/ack`, { method: "POST", body: {} }).catch(() => {}); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [channelId]);

  const voiceCh = useVoice((s) => s.channelId);
  let main: React.ReactNode;
  const active = thread ?? channel;
  if (hub && guild) main = <HubView channelId={channelId!} guild={guild} />;
  else if (!guildId && !channelId) main = <FriendsView />;
  else if (!active) main = <div className="flex-1 chat-bg flex items-center justify-center text-fg-muted">Wähle einen Kanal</div>;
  else if (["voice", "stage"].includes(active.type) || (["dm", "group_dm"].includes(active.type) && voiceCh === active.id)) main = <VoiceView channel={active} />;
  else if (active.type === "files") main = <FilesView guildId={guildId!} channel={active} />;
  else if (active.type === "database") main = <DatabaseView channel={active} />;
  else if (active.type === "docs") main = <DocsView channel={active} />;
  else if (active.type === "forum" && !thread) main = <ForumView channel={active} openThread={setThread} />;
  else main = <ChatView channel={active} parent={thread ? channel : undefined} onBack={thread ? () => setThread(null) : undefined} openThread={setThread} />;

  const showMembers = guild && memberListOpen && active && ["text", "announcement", "claude", "thread", "forum"].includes(active.type);
  useGlobalShortcuts();
  const drawer = useNavUi((s) => s.drawer);
  useEffect(() => { setDrawer(false); }, [channelId, guildId]);
  return (
    <div className="h-full flex gap-[var(--pane-gap)] p-[var(--pane-gap)]">
      <ServerBar />
      {/* Unter 700 px: Seitenleiste als einblendbare Schublade */}
      <AnimatePresence>
        {drawer && <motion.div key="scrim" className="min-[700px]:hidden fixed inset-0 z-30" style={{ background: "var(--overlay)" }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }} onClick={() => setDrawer(false)} />}
      </AnimatePresence>
      <div data-drawer={drawer ? "open" : "closed"}
        className={`pane w-[256px] flex flex-col shrink-0 max-[700px]:fixed max-[700px]:z-40 max-[700px]:top-[var(--pane-gap)] max-[700px]:bottom-[var(--pane-gap)] max-[700px]:left-[80px] max-[700px]:transition-[transform,opacity] max-[700px]:duration-300 ${drawer ? "" : "max-[700px]:-translate-x-[calc(100%+90px)] max-[700px]:opacity-0 max-[700px]:pointer-events-none"}`}
        style={{ transitionTimingFunction: "var(--ease-smooth)" }}>
        <Sidebar />
        <VoiceBar />
      </div>
      <div className="pane flex-1 flex min-w-0 relative max-[700px]:pl-10">
        <div className="min-[700px]:hidden absolute left-1.5 top-2.5 z-20">
          <IconButton label="Seitenleiste öffnen" onClick={() => setDrawer(true)}><PanelLeft size={18} /></IconButton>
        </div>
        <PageTransition id={active?.id ?? channelId ?? guildId ?? "home"} className="flex-1 flex min-w-0">{main}</PageTransition>
        {showMembers && <div className="divider-y hidden min-[900px]:flex">{<MemberList guild={guild!} />}</div>}
      </div>
      <Modals />
      <IncomingCall />
      <UploadTray />
      <CommandPalette />
      <ShortcutsHost />
    </div>
  );
}
