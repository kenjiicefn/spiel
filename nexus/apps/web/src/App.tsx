// sounds vor store auswerten: store → voice → sounds → store wäre sonst ein Zyklus (useStore noch nicht initialisiert)
import { t, syncLangFromProfile } from "./i18n";
import { LiveRegion } from "./a11y/announce";
import "./design/sounds";
import { parseDeepLink, openTarget, installDeepLinks } from "./deeplink";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useStore, connectRealtime } from "./store";
import { api, closeSocket } from "./api";
import Auth from "./views/Auth";
import ServerBar from "./components/ServerBar";
import Sidebar from "./components/Sidebar";
import MemberList from "./components/MemberList";
import ChatView from "./views/ChatView";
import FriendsView from "./views/FriendsView";
const VoiceView = lazy(() => import("./views/VoiceView"));
const FilesView = lazy(() => import("./views/FilesView"));
const DatabaseView = lazy(() => import("./views/DatabaseView"));
import DocsView from "./views/DocsView";
const ForumView = lazy(() => import("./views/ForumView"));
import { ErrorBoundary } from "./components/ErrorBoundary";
import Modals from "./components/Modals";
import IncomingCall from "./call/IncomingCall";
import { useVoice } from "./voice";
import UploadTray from "./components/UploadTray";
import VoiceBar from "./components/VoiceBar";
import { Toaster, ConfirmHost } from "./components/ui";
import AssistHost from "./modules/assist/host";
import { useTeamPresence } from "./modules/team/presence";
import { Logo } from "./design/Logo";
import { PageTransition, motion, AnimatePresence, spring, tween, DUR } from "./design/motion";
import CommandPalette from "./components/CommandPalette";
import { ShortcutsHost, useGlobalShortcuts, useNavUi, setDrawer } from "./components/Shortcuts";
import { IconButton } from "./components/ui";
import { playUi } from "./design/sounds";
import { Menu } from "lucide-react";
import { useIsMobile } from "./design/mobile";
import { installSpotlight } from "./design/spotlight";
import { TabBar, CallsSheet } from "./design/MobileNav";
import { isHub, HubView } from "./modules";
import { MenuBadge } from "./notifications/NotificationBell";

installSpotlight();
// PWA: Service Worker + Installations-Hinweis gleich beim Start (auch auf der Anmeldeseite)
import("./notifications/install").then((m) => m.earlyInstall()).catch(() => {});

export default function App() {
  const [state, setState] = useState<"loading" | "auth" | "app">("loading");
  const me = useStore((s) => s.me);

  const boot = async () => {
    try {
      await useStore.getState().loadMe();
      syncLangFromProfile(useStore.getState().me?.prefs?.lang);
      await Promise.all([useStore.getState().loadGuilds(), useStore.getState().loadDms(), useStore.getState().loadRelationships()]);
      connectRealtime();
      import("./modules/calendar/reminders").then((m) => m.installCalendarReminders()).catch(() => {});
      import("./modules/social/reminders").then((m) => m.installSocialReminders()).catch(() => {});
      import("./notifications/install").then((m) => m.installNotifications()).catch(() => {});
      const inv = location.pathname.match(/^\/invite\/([\w-]+)/)?.[1] ?? sessionStorage.getItem("nexus.invite");
      if (inv) { sessionStorage.removeItem("nexus.invite"); history.replaceState(null, "", "/"); useStore.getState().openModal("joinInvite", { code: inv }); }
      const [, g, c] = location.hash.match(/^#\/([^/?]+)\/?([^/?]*)/) ?? [];
      const deep = parseDeepLink(location.hash); // Deep-Link aus Adresszeile/Push (Kaltstart), vor select(), das den Hash überschreibt
      if (g && g !== "@me") useStore.getState().select(g, c || null); else useStore.getState().select(null, c || null);
      if (deep && deep.guildId && useStore.getState().guilds.some((x) => x.id === deep.guildId)) openTarget(deep);
      installDeepLinks();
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
      <AssistHost />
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
  useTeamPresence();   // Team-Stand: nur bei ausdrücklicher Freigabe der Person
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
  else if (!active) main = <div className="flex-1 chat-bg flex items-center justify-center text-fg-muted">{t("app.waehle_einen_kanal")}</div>;
  else if (["voice", "stage"].includes(active.type) || (["dm", "group_dm"].includes(active.type) && voiceCh === active.id)) main = <VoiceView channel={active} />;
  else if (active.type === "files") main = <FilesView guildId={guildId!} channel={active} />;
  else if (active.type === "database") main = <DatabaseView channel={active} />;
  else if (active.type === "docs") main = <DocsView channel={active} />;
  else if (active.type === "forum" && !thread) main = <ForumView channel={active} openThread={setThread} />;
  else main = <ChatView channel={active} parent={thread ? channel : undefined} onBack={thread ? () => setThread(null) : undefined} openThread={setThread} />;

  const showMembers = guild && memberListOpen && active && ["text", "announcement", "claude", "thread", "forum"].includes(active.type);
  useGlobalShortcuts();
  const drawer = useNavUi((s) => s.drawer);
  const mobile = useIsMobile();

  // Seitenleisten-Schublade (Handy): beim Kanalwechsel im selben Server schließen, beim Serverwechsel offen lassen (man will gleich einen Kanal wählen)
  const prevGuild = useRef(guildId);
  useEffect(() => { if (prevGuild.current === guildId) setDrawer(false); prevGuild.current = guildId; }, [channelId, guildId]);
  // Mitgliederliste ist auf dem Handy eine Schublade und startet geschlossen
  useEffect(() => { if (mobile) useStore.setState({ memberListOpen: false }); }, [mobile]);
  useEffect(() => { if (!mobile) setDrawer(false); }, [mobile]);

  // Tab-Leiste ausblenden, solange die Bildschirmtastatur offen ist
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!mobile) return;
    const isField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, [contenteditable=true]");
    const on = (e: FocusEvent) => setTyping(isField(e.target));
    const off = () => setTyping(false);
    document.addEventListener("focusin", on); document.addEventListener("focusout", off);
    return () => { document.removeEventListener("focusin", on); document.removeEventListener("focusout", off); };
  }, [mobile]);
  useEffect(() => { document.documentElement.dataset.tabbar = mobile && !typing ? "1" : "0"; return () => { delete document.documentElement.dataset.tabbar; }; }, [mobile, typing]);

  const membersDrawer = mobile && !!showMembers;
  return (
    <div className="h-full flex gap-[var(--pane-gap)] p-[var(--pane-gap)] max-md:overflow-hidden">
      <a href="#main-content" className="skip-link" onClick={(e) => { e.preventDefault(); const m = document.getElementById("main-content"); m?.focus(); m?.scrollIntoView?.({ block: "start" }); }}>{t("a11y.skipToContent")}</a>
      <LiveRegion />
      {/* Handy: Scrim hinter den Schubladen */}
      <AnimatePresence>
        {mobile && (drawer || membersDrawer) && <motion.div key="scrim" className="fixed inset-0 z-30" style={{ background: "var(--overlay)", backdropFilter: "blur(3px)", WebkitBackdropFilter: "blur(3px)" }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: tween(DUR.fast) }}
          onClick={() => { setDrawer(false); useStore.setState({ memberListOpen: false }); }} />}
      </AnimatePresence>
      {/* Desktop: zwei Panes nebeneinander (display: contents). Handy: gemeinsame ausfahrbare Schublade. */}
      <div className="nav-drawer contents" data-open={drawer} data-drawer={drawer ? "open" : "closed"} inert={mobile && !drawer}
        onClick={(e) => { if (mobile && (e.target as HTMLElement).closest("[data-channel-id],[data-active]") && !(e.target as HTMLElement).closest("button")) setDrawer(false); }}>
        <ServerBar />
        <aside aria-label={t("a11y.sidebar")} className="pane w-[256px] flex flex-col shrink-0 max-md:flex-1 max-md:w-auto max-md:min-w-0">
          <Sidebar />
          <VoiceBar />
        </aside>
      </div>
      <div id="main-content" role="main" tabIndex={-1} aria-label={t("a11y.mainContent")} className="pane main-pane flex-1 flex min-w-0 relative outline-none">
        {mobile && (
          <div className="absolute z-20" style={{ left: "calc(var(--sal) + 4px)", top: "calc(var(--sat) + 6px)" }}>
            <IconButton label={t("app.seitenleiste_oeffnen")} size="lg" onClick={() => { playUi("tap"); setDrawer(true); }} className="!bg-transparent"><Menu size={20} /></IconButton>
            <MenuBadge />
          </div>
        )}
        <PageTransition id={active?.id ?? channelId ?? guildId ?? "home"} className="main-pane-slot flex-1 flex min-w-0"><ErrorBoundary key={active?.id ?? channelId ?? guildId ?? "home"}><Suspense fallback={<div className="flex-1 flex items-center justify-center text-fg-muted text-sm">{t("app.laedt")}</div>}>{main}</Suspense></ErrorBoundary></PageTransition>
        {showMembers && !mobile && <div className="divider-y hidden min-[900px]:flex">{<MemberList guild={guild!} />}</div>}
      </div>
      {mobile && (
        <div className="member-drawer" data-open={membersDrawer} inert={!membersDrawer}>
          <div className="pane">{guild && <MemberList guild={guild} />}</div>
        </div>
      )}
      {mobile && <TabBar hidden={typing} />}
      {mobile && <CallsSheet />}
      <Modals />
      <IncomingCall />
      <UploadTray />
      <CommandPalette />
      <ShortcutsHost />
    </div>
  );
}
