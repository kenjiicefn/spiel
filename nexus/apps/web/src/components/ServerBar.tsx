import { Plus, Compass, Download } from "lucide-react";
import { useStore } from "../store";

export default function ServerBar() {
  const { guilds, guildId, select, openModal, unread, dms } = useStore();
  const dmUnread = dms.filter((d) => unread[d.id]);
  const Pill = ({ active, dot }: { active: boolean; dot: boolean }) => (
    <span className={`absolute -left-3 w-1 rounded-r bg-fg-strong transition-all ${active ? "h-10" : dot ? "h-2" : "h-0"} top-1/2 -translate-y-1/2`} />
  );
  return (
    <nav className="w-[72px] bg-bg-0 flex flex-col items-center py-3 gap-2 overflow-y-auto shrink-0">
      <button onClick={() => select(null, null)} title="Direktnachrichten"
        className={`relative w-12 h-12 flex items-center justify-center transition-all ${!guildId ? "rounded-2xl bg-brand" : "rounded-3xl bg-bg-2 hover:rounded-2xl hover:bg-brand"}`}>
        <Pill active={!guildId} dot={false} />
        <img src="/logo.svg" className="w-8 h-8" />
      </button>
      {dmUnread.map((d) => (
        <button key={d.id} onClick={() => select(null, d.id)} className="relative w-12 h-12" title={d.recipients?.[0]?.display_name}>
          <div className="w-12 h-12 rounded-3xl bg-bg-2 flex items-center justify-center overflow-hidden">
            {d.recipients?.[0]?.avatar_url ? <img src={d.recipients[0].avatar_url} className="w-full h-full object-cover" /> : <span className="font-semibold">{d.recipients?.[0]?.display_name?.[0]}</span>}
          </div>
          <span className="absolute -bottom-0.5 -right-0.5 bg-danger text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center border-4 border-bg-0">{unread[d.id].count}</span>
        </button>
      ))}
      <div className="w-8 h-0.5 bg-bg-active rounded my-1" />
      {guilds.map((g) => {
        const active = g.id === guildId;
        const u = g.channels.filter((c) => unread[c.id]);
        const mentions = u.filter((c) => unread[c.id].mention).length;
        return (
          <button key={g.id} onClick={() => select(g.id)} title={g.name} className="relative group">
            <Pill active={active} dot={u.length > 0} />
            <div className={`w-12 h-12 flex items-center justify-center overflow-hidden transition-all ${active ? "rounded-2xl" : "rounded-3xl group-hover:rounded-2xl"} ${g.icon_url ? "" : active ? "bg-brand" : "bg-bg-2 group-hover:bg-brand"}`}>
              {g.icon_url ? <img src={g.icon_url} className="w-full h-full object-cover" /> : <span className="text-sm font-medium text-fg-strong">{g.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 3)}</span>}
            </div>
            {mentions > 0 && <span className="absolute -bottom-0.5 -right-0.5 bg-danger text-white text-[11px] font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center border-4 border-bg-0">{mentions}</span>}
          </button>
        );
      })}
      <button onClick={() => openModal("createGuild")} title="Server hinzufügen" className="w-12 h-12 rounded-3xl bg-bg-2 text-ok hover:bg-ok hover:text-white hover:rounded-2xl transition-all flex items-center justify-center"><Plus /></button>
      <button onClick={() => openModal("joinInvite", {})} title="Server beitreten" className="w-12 h-12 rounded-3xl bg-bg-2 text-ok hover:bg-ok hover:text-white hover:rounded-2xl transition-all flex items-center justify-center"><Compass /></button>
      {!(window as any).nexusDesktop && (
        <button onClick={() => openModal("download")} title="App herunterladen" className="w-12 h-12 rounded-3xl bg-bg-2 text-ok hover:bg-ok hover:text-white hover:rounded-2xl transition-all flex items-center justify-center"><Download /></button>
      )}
    </nav>
  );
}
