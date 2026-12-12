import { useEffect, useMemo, useRef, useState } from "react";
import { Home, MessageCircle, Check, X, UserX, UserPlus, Plus, Command, Sparkles, Volume2, Inbox, Users, Search, Hash } from "lucide-react";
import { useStore, STATUS_LABEL } from "../store";
import { api } from "../api";
import { Avatar, Button, IconButton, Kbd, Segmented, EmptyState, toast } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import Onboarding, { useShowOnboarding } from "../components/Onboarding";
import { openPalette, MOD } from "../components/Shortcuts";
import { CHANNEL_ICON } from "../components/Sidebar";

type Tab = "online" | "all" | "pending" | "blocked";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Gute Nacht" : h < 11 ? "Guten Morgen" : h < 17 ? "Guten Tag" : h < 22 ? "Guten Abend" : "Gute Nacht";
}

export default function FriendsView() {
  const { relationships, presence, select, loadDms, me, openModal, guilds, dms, unread, voice, members } = useStore();
  const showOnboarding = useShowOnboarding();
  const [tab, setTab] = useState<Tab>("online");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");
  const addRef = useRef<HTMLInputElement>(null);
  const st = (r: any) => presence[r.id] ?? r.status ?? "offline";

  useEffect(() => {
    const h = () => { setAdding(true); setTimeout(() => addRef.current?.focus(), 60); };
    window.addEventListener("nexus:add-friend", h);
    return () => window.removeEventListener("nexus:add-friend", h);
  }, []);
  useEffect(() => { if (adding) setTimeout(() => addRef.current?.focus(), 60); }, [adding]);

  const counts = {
    online: relationships.filter((r) => r.state === "friend" && st(r) !== "offline").length,
    all: relationships.filter((r) => r.state === "friend").length,
    pending: relationships.filter((r) => r.state === "incoming" || r.state === "outgoing").length,
    blocked: relationships.filter((r) => r.state === "blocked").length,
  };
  const incoming = relationships.filter((r) => r.state === "incoming").length;
  const list = relationships
    .filter((r) => tab === "online" ? r.state === "friend" && st(r) !== "offline" : tab === "all" ? r.state === "friend" : tab === "pending" ? r.state === "incoming" || r.state === "outgoing" : r.state === "blocked")
    .filter((r) => !filter || `${r.display_name} ${r.username}`.toLowerCase().includes(filter.toLowerCase()));

  const openDm = async (id: string) => { const r = await api("/dms", { body: { userIds: [id] } }); await loadDms(); select(null, r.id); };
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { await api("/relationships", { body: { username: name.trim() } }); toast(`Anfrage an ${name} gesendet`, { kind: "success" }); setName(""); setAdding(false); setTab("pending"); }
    catch (er: any) { toast(er.message, { kind: "error" }); }
    setBusy(false);
  };
  const openClaude = async () => { const r = await api("/dms", { body: { userIds: ["claude"] } }); await loadDms(); select(null, r.id); };

  // Aktivität: laufende Calls + ungelesene Unterhaltungen
  const calls = useMemo(() => {
    const out: { id: string; name: string; guild: any; users: any[] }[] = [];
    for (const g of guilds) for (const c of g.channels) {
      const vs = voice[c.id];
      if (!vs?.length) continue;
      const pool = [...(members[g.id] ?? []), ...relationships];
      out.push({ id: c.id, name: c.name, guild: g, users: vs.map((s) => pool.find((m: any) => m.id === s.userId) ?? { id: s.userId, display_name: "?" }) });
    }
    return out;
  }, [guilds, voice, members, relationships]);
  const unreadList = useMemo(() => {
    const out: { id: string; title: string; sub: string; count: number; mention: boolean; icon: any; go: () => void }[] = [];
    for (const d of dms) if (unread[d.id]) {
      const o = d.recipients?.[0];
      out.push({ id: d.id, title: d.type === "group_dm" ? d.name || "Gruppe" : o?.display_name ?? "Direktnachricht", sub: "Direktnachricht", count: unread[d.id].count, mention: true, icon: <Avatar user={o} size={30} />, go: () => select(null, d.id) });
    }
    for (const g of guilds) for (const c of g.channels) if (unread[c.id]) {
      const I = CHANNEL_ICON[c.type] ?? Hash;
      out.push({ id: c.id, title: c.name, sub: g.name, count: unread[c.id].count, mention: unread[c.id].mention, icon: <span className="w-[30px] h-[30px] rounded-[9px] bg-bg-3 flex items-center justify-center text-fg-muted"><I size={15} /></span>, go: () => select(g.id, c.id) });
    }
    return out.sort((a, b) => Number(b.mention) - Number(a.mention) || b.count - a.count).slice(0, 7);
  }, [dms, guilds, unread]);

  const quick = [
    { k: "server", icon: Plus, color: "#30d158", title: "Neuer Server", sub: "Mit Business-Vorlage", run: () => openModal("createGuild") },
    { k: "friend", icon: UserPlus, color: "#0a84ff", title: "Freund hinzufügen", sub: "Per Benutzername", run: () => setAdding(true) },
    { k: "palette", icon: Command, color: "#6865f5", title: "Befehlspalette", sub: <span className="inline-flex gap-0.5"><Kbd>{MOD}</Kbd><Kbd>K</Kbd></span>, run: openPalette },
    { k: "claude", icon: Sparkles, color: "#d97757", title: "Claude fragen", sub: "Dein KI-Teammitglied", run: openClaude },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0 chat-bg">
      <header className="h-14 px-5 flex items-center gap-3 shrink-0" style={{ borderBottom: "1px solid var(--separator)" }}>
        <span className="w-7 h-7 rounded-[8px] flex items-center justify-center bg-bg-3 text-fg-muted"><Home size={15} /></span>
        <span className="font-semibold text-fg-strong tracking-tight">Startseite</span>
        <div className="ml-auto flex items-center gap-2">
          {incoming > 0 && <button onClick={() => setTab("pending")} className="text-[12.5px] font-medium text-brand hover:underline">{incoming} neue Anfrage{incoming > 1 ? "n" : ""}</button>}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1080px] mx-auto px-6 py-7">
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <div className="text-[13px] text-fg-muted">{new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}</div>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] text-fg-strong mt-0.5" style={{ fontFamily: "var(--font-display)" }}>
              {greeting()}, {me?.display_name}
            </h1>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 stagger">
            {quick.map((q, i) => (
              <button key={q.k} onClick={q.run} style={{ "--i": i } as any}
                className="surface lift press text-left p-3.5 flex items-center gap-3 hover:bg-bg-hover group">
                <span className="w-9 h-9 rounded-[11px] flex items-center justify-center text-white shrink-0 transition-transform duration-300 group-hover:scale-105"
                  style={{ background: `linear-gradient(135deg, ${q.color}, color-mix(in oklab, ${q.color} 62%, #000))`, boxShadow: `0 6px 16px -8px ${q.color}` }}><q.icon size={17} /></span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-fg-strong truncate">{q.title}</span>
                  <span className="block text-[12px] text-fg-muted truncate mt-0.5">{q.sub}</span>
                </span>
              </button>
            ))}
          </div>

          <AnimatePresence>{showOnboarding && <div className="mt-5"><Onboarding /></div>}</AnimatePresence>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5 mt-6">
            {/* Freunde */}
            <section className="surface !rounded-[18px] p-4 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[15px] font-semibold text-fg-strong tracking-tight flex items-center gap-2"><Users size={16} className="text-fg-muted" />Freunde</h2>
                <Segmented size="sm" value={tab} onChange={setTab} options={[
                  { value: "online", label: <>Online <span className="text-fg-subtle tabular-nums">{counts.online}</span></> },
                  { value: "all", label: <>Alle <span className="text-fg-subtle tabular-nums">{counts.all}</span></> },
                  { value: "pending", label: <>Ausstehend {incoming > 0 ? <span className="ml-0.5 px-1 rounded-full bg-danger text-white text-[10px] font-bold">{incoming}</span> : <span className="text-fg-subtle tabular-nums">{counts.pending}</span>}</> },
                  { value: "blocked", label: "Blockiert" },
                ]} />
                <Button size="sm" kind={adding ? "secondary" : "primary"} icon={adding ? <X size={13} /> : <UserPlus size={13} />} className="ml-auto" onClick={() => setAdding(!adding)}>
                  {adding ? "Abbrechen" : "Hinzufügen"}
                </Button>
              </div>

              <AnimatePresence initial={false}>
                {adding && (
                  <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} style={{ overflow: "hidden" }}>
                    <div className="pt-4">
                      <div className="text-[12.5px] text-fg-muted mb-1.5">Gib den Benutzernamen ein – wir schicken eine Freundschaftsanfrage.</div>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle">@</span>
                          <input ref={addRef} value={name} onChange={(e) => setName(e.target.value)} className="field pl-7" placeholder="benutzername" spellCheck={false} />
                        </div>
                        <Button disabled={!name.trim()} loading={busy}>Anfrage senden</Button>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {(counts.all > 6 || filter) && (
                <div className="relative mt-4">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Freunde durchsuchen" className="field pl-8 h-9 text-[13px]" />
                </div>
              )}

              <div className="mt-3 -mx-1.5">
                <AnimatePresence initial={false} mode="popLayout">
                  {list.map((r) => (
                    <motion.div key={r.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={springSnappy}
                      className="row-interactive group flex items-center gap-3 px-2 h-14">
                      <Avatar user={r} size={36} status={r.state === "friend" ? st(r) : undefined} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium text-fg-strong truncate">{r.display_name} <span className="text-fg-subtle font-normal text-[12.5px] opacity-0 group-hover:opacity-100 transition-opacity">@{r.username}</span></div>
                        <div className="text-[12px] text-fg-muted truncate">{r.state === "incoming" ? "Möchte mit dir befreundet sein" : r.state === "outgoing" ? "Anfrage gesendet" : r.state === "blocked" ? "Blockiert" : r.custom_status || STATUS_LABEL[st(r)]}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        {r.state === "friend" && <IconButton label="Nachricht" size="sm" onClick={() => openDm(r.id)}><MessageCircle size={16} /></IconButton>}
                        {r.state === "incoming" && <IconButton label="Annehmen" size="sm" className="!text-ok" onClick={() => api("/relationships", { body: { userId: r.id } }).then(() => toast("Ihr seid jetzt befreundet", { kind: "success" }))}><Check size={16} /></IconButton>}
                        {r.state !== "blocked" && <IconButton label={r.state === "incoming" ? "Ablehnen" : r.state === "outgoing" ? "Zurückziehen" : "Entfernen"} size="sm" tone="danger" onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })}><X size={16} /></IconButton>}
                        {r.state === "blocked" ? <IconButton label="Entblocken" size="sm" onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })}><UserX size={16} /></IconButton>
                          : <IconButton label="Blockieren" size="sm" className="opacity-0 group-hover:opacity-100" onClick={() => api("/relationships", { body: { userId: r.id, block: true } })}><UserX size={16} /></IconButton>}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {!list.length && (
                  <EmptyState icon={<Users size={24} />}
                    title={filter ? "Niemand gefunden" : tab === "online" ? "Gerade ist niemand online" : tab === "pending" ? "Keine offenen Anfragen" : tab === "blocked" ? "Niemand blockiert" : "Noch keine Freunde"}
                    text={tab === "blocked" || filter ? undefined : "Lade Kollegen per Benutzername ein – oder schreib Claude, das ist immer da."}
                    action={tab === "blocked" || filter ? undefined : <Button size="sm" kind="secondary" icon={<UserPlus size={13} />} onClick={() => setAdding(true)}>Freund hinzufügen</Button>} />
                )}
              </div>
            </section>

            {/* Aktivität */}
            <aside className="flex flex-col gap-5 min-w-0">
              <section className="surface !rounded-[18px] p-4">
                <h2 className="text-[15px] font-semibold text-fg-strong tracking-tight flex items-center gap-2"><Inbox size={16} className="text-fg-muted" />Neu für dich</h2>
                {unreadList.length ? (
                  <div className="mt-2 -mx-1.5 stagger">
                    {unreadList.map((u, i) => (
                      <div key={u.id} onClick={u.go} style={{ "--i": i } as any} className="row-interactive flex items-center gap-2.5 px-1.5 h-12 cursor-pointer">
                        {u.icon}
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-fg-strong truncate">{u.title}</div>
                          <div className="text-[11.5px] text-fg-subtle truncate">{u.sub}</div>
                        </div>
                        <span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${u.mention ? "bg-danger text-white" : "bg-bg-3 text-fg-muted"}`}>{u.count}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-[13px] text-fg-muted mt-2">Alles gelesen. Genieß die Ruhe.</p>}
              </section>
              <section className="surface !rounded-[18px] p-4">
                <h2 className="text-[15px] font-semibold text-fg-strong tracking-tight flex items-center gap-2"><Volume2 size={16} className="text-fg-muted" />Gerade in Calls</h2>
                {calls.length ? (
                  <div className="mt-2 -mx-1.5">
                    {calls.map((c) => (
                      <div key={c.id} onClick={() => select(c.guild.id, c.id)} className="row-interactive flex items-center gap-2.5 px-1.5 h-12 cursor-pointer">
                        <span className="w-[30px] h-[30px] rounded-[9px] flex items-center justify-center text-ok" style={{ background: "color-mix(in oklab, var(--ok) 15%, transparent)" }}><Volume2 size={15} /></span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13.5px] font-medium text-fg-strong truncate">{c.name}</div>
                          <div className="text-[11.5px] text-fg-subtle truncate">{c.guild.name}</div>
                        </div>
                        <div className="flex -space-x-2">
                          {c.users.slice(0, 3).map((u) => <div key={u.id} className="rounded-full" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}><Avatar user={u} size={22} /></div>)}
                          {c.users.length > 3 && <span className="w-[22px] h-[22px] rounded-full bg-bg-3 text-[10px] font-semibold flex items-center justify-center text-fg-muted" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}>+{c.users.length - 3}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-[13px] text-fg-muted mt-2">Niemand spricht gerade. Starte einen Call in einem Sprachkanal.</p>}
              </section>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
