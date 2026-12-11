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
import UploadTray from "./components/UploadTray";
import VoiceBar from "./components/VoiceBar";
import { Toaster, ConfirmHost } from "./components/ui";
import { Logo } from "./design/Logo";
import { PageTransition } from "./design/motion";
import { isHub, HubView } from "./modules";

export default function App() {
  const [state, setState] = useState<"loading" | "auth" | "app">("loading");
  const me = useStore((s) => s.me);

  const boot = async () => {
    try {
      await useStore.getState().loadMe();
      await Promise.all([useStore.getState().loadGuilds(), useStore.getState().loadDms(), useStore.getState().loadRelationships()]);
      connectRealtime();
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

  if (state === "loading") return <div className="h-full flex items-center justify-center"><div className="animate-pulse"><Logo size={64} /></div></div>;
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

  let main: React.ReactNode;
  const active = thread ?? channel;
  if (hub && guild) main = <HubView channelId={channelId!} guild={guild} />;
  else if (!guildId && !channelId) main = <FriendsView />;
  else if (!active) main = <div className="flex-1 chat-bg flex items-center justify-center text-fg-muted">Wähle einen Kanal</div>;
  else if (["voice", "stage"].includes(active.type)) main = <VoiceView channel={active} />;
  else if (active.type === "files") main = <FilesView guildId={guildId!} channel={active} />;
  else if (active.type === "database") main = <DatabaseView channel={active} />;
  else if (active.type === "docs") main = <DocsView channel={active} />;
  else if (active.type === "forum" && !thread) main = <ForumView channel={active} openThread={setThread} />;
  else main = <ChatView channel={active} parent={thread ? channel : undefined} onBack={thread ? () => setThread(null) : undefined} openThread={setThread} />;

  const showMembers = guild && memberListOpen && active && ["text", "announcement", "claude", "thread", "forum"].includes(active.type);
  return (
    <div className="h-full flex gap-[var(--pane-gap)] p-[var(--pane-gap)] pl-0">
      <ServerBar />
      <div className="pane w-[248px] flex flex-col shrink-0">
        <Sidebar />
        <VoiceBar />
      </div>
      <div className="pane flex-1 flex min-w-0">
        <PageTransition id={active?.id ?? guildId ?? "home"} className="flex-1 flex min-w-0">{main}</PageTransition>
        {showMembers && <div className="divider-y flex">{<MemberList guild={guild!} />}</div>}
      </div>
      <Modals />
      <UploadTray />
    </div>
  );
}
