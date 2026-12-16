import { t, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Home, MessageCircle, Check, X, UserX, UserPlus, Plus, Command, Sparkles, Volume2, Inbox, Users, Search, Hash } from "lucide-react";
import { useStore, STATUS_LABEL } from "../store";
import { api } from "../api";
import { Avatar, Button, IconButton, Kbd, Segmented, EmptyState, toast, PageHeader, PageBody, Section, ScrollRow, ListRow, IconTile, Card, Chip, useIsMobile } from "../components/ui";
import { motion, AnimatePresence, spring, springSnappy } from "../design/motion";
import Onboarding, { useShowOnboarding } from "../components/Onboarding";
import { openPalette, MOD } from "../components/Shortcuts";
import { CHANNEL_ICON } from "../components/Sidebar";

type Tab = "online" | "all" | "pending" | "blocked";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? t("todayView.gute_nacht") : h < 11 ? t("todayView.guten_morgen") : h < 17 ? t("invoicesWorkspace.guten_tag") : h < 22 ? t("friendsView.guten_abend") : "Gute Nacht";
}

export default function FriendsView() {
  const { relationships, presence, select, loadDms, me, openModal, guilds, dms, unread, voice, members } = useStore();
  const showOnboarding = useShowOnboarding();
  const mob = useIsMobile();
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
    try { await api("/relationships", { body: { username: name.trim() } }); toast(t("friendsView.anfrage_an_name_gesendet", { name }), { kind: "success" }); setName(""); setAdding(false); setTab("pending"); }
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
      out.push({ id: d.id, title: d.type === "group_dm" ? d.name || t("chatChatDialogs.gruppe") : o?.display_name ?? t("chatChatDialogs.direktnachricht"), sub: t("chatChatDialogs.direktnachricht"), count: unread[d.id].count, mention: true, icon: <Avatar user={o} size={30} />, go: () => select(null, d.id) });
    }
    for (const g of guilds) for (const c of g.channels) if (unread[c.id]) {
      const I = CHANNEL_ICON[c.type] ?? Hash;
      out.push({ id: c.id, title: c.name, sub: g.name, count: unread[c.id].count, mention: unread[c.id].mention, icon: <span className="w-[30px] h-[30px] rounded-[9px] bg-bg-3 flex items-center justify-center text-fg-muted"><I size={15} /></span>, go: () => select(g.id, c.id) });
    }
    return out.sort((a, b) => Number(b.mention) - Number(a.mention) || b.count - a.count).slice(0, 7);
  }, [dms, guilds, unread]);

  const quick = [
    { k: "server", icon: Plus, color: "#30d158", title: t("friendsView.neuer_server"), sub: t("friendsView.mit_business_vorlage"), run: () => openModal("createGuild") },
    { k: "friend", icon: UserPlus, color: "#0a84ff", title: t("modals.freund_hinzufuegen"), sub: t("friendsView.per_benutzername"), run: () => setAdding(true) },
    { k: "palette", icon: Command, color: "#6865f5", title: t("commandPalette.befehlspalette"), sub: <span className="inline-flex gap-0.5"><Kbd>{MOD}</Kbd><Kbd>K</Kbd></span>, run: openPalette },
    { k: "claude", icon: Sparkles, color: "#d97757", title: t("databaseView.claude_fragen"), sub: t("friendsView.dein_ki_teammitglied"), run: openClaude },
  ];

  return (
    <div className="flex-1 flex flex-col min-w-0 chat-bg">
      <PageHeader title={t("commandPalette.startseite")} icon={Home} color="var(--brand)" className="max-md:[&_.page-header-row]:pt-3.5 max-md:[&_.page-header-row]:!gap-y-2"
        actions={incoming > 0 && !mob ? <button onClick={() => setTab("pending")} className="text-[12.5px] font-medium text-brand hover:underline whitespace-nowrap">{incoming} neue Anfrage{incoming > 1 ? "n" : ""}</button> : undefined} />

      <PageBody max={1080}>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
            <div className="text-[13px] text-fg-muted">{new Date().toLocaleDateString(getLocale(), { weekday: "long", day: "numeric", month: "long" })}</div>
            <h2 className="text-[28px] max-md:text-[24px] font-semibold tracking-[-0.025em] text-fg-strong mt-0.5 break-words" style={{ fontFamily: "var(--font-display)" }}>
              {greeting()}, {me?.display_name}
            </h2>
          </motion.div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 stagger">
            {quick.map((q) => (
              <Card key={q.k} interactive onClick={q.run} className="!p-3.5 min-h-[72px] flex items-center max-md:items-start gap-3 max-md:flex-col max-md:gap-2.5 group" >
                <IconTile icon={q.icon} color={q.color} size={36} className="transition-transform duration-300 group-hover:scale-105" />
                <span className="min-w-0 max-md:w-full">
                  <span className="block text-[13.5px] font-semibold text-fg-strong md:truncate leading-snug">{q.title}</span>
                  <span className="block text-[12px] text-fg-muted md:truncate mt-0.5 leading-snug">{q.sub}</span>
                </span>
              </Card>
            ))}
          </div>

          <AnimatePresence>{showOnboarding && <div><Onboarding /></div>}</AnimatePresence>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
            {/* Freunde */}
            <section className="surface !rounded-[18px] p-4 max-md:p-3.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
                <h2 className="text-[15px] font-semibold text-fg-strong tracking-tight flex items-center gap-2"><Users size={16} className="text-fg-muted" />{t("modals.freunde")}</h2>
                <Button size="sm" kind={adding ? "secondary" : "primary"} icon={adding ? <X size={13} /> : <UserPlus size={13} />} className="ml-auto max-md:!h-11" onClick={() => setAdding(!adding)}>
                  {adding ? t("chatChatDialogs.abbrechen") : t("guildSettings.hinzufuegen")}
                </Button>
                {mob ? (
                  <ScrollRow className="w-full">
                    <Chip className="!h-11" active={tab === "online"} onClick={() => setTab("online")} count={counts.online}>Online</Chip>
                    <Chip className="!h-11" active={tab === "all"} onClick={() => setTab("all")} count={counts.all}>{t("commandPalette.alle")}</Chip>
                    <Chip className="!h-11" active={tab === "pending"} onClick={() => setTab("pending")} count={incoming > 0 ? incoming : counts.pending}>{t("friendsView.ausstehend")}</Chip>
                    <Chip className="!h-11" active={tab === "blocked"} onClick={() => setTab("blocked")}>{t("userSettings.blockiert")}</Chip>
                  </ScrollRow>
                ) : (
                  <Segmented value={tab} onChange={setTab} options={[
                    { value: "online", label: <>Online <span className="text-fg-subtle tabular-nums">{counts.online}</span></> },
                    { value: "all", label: <>Alle <span className="text-fg-subtle tabular-nums">{counts.all}</span></> },
                    { value: "pending", label: <>Ausstehend {incoming > 0 ? <span className="ml-0.5 px-1 rounded-full bg-danger text-white text-[10px] font-bold">{incoming}</span> : <span className="text-fg-subtle tabular-nums">{counts.pending}</span>}</> },
                    { value: "blocked", label: t("userSettings.blockiert") },
                  ]} />
                )}
              </div>

              <AnimatePresence initial={false}>
                {adding && (
                  <motion.form onSubmit={add} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} style={{ overflow: "hidden" }}>
                    <div className="pt-4">
                      <div className="text-[12.5px] text-fg-muted mb-1.5">{t("friendsView.gib_den_benutzernamen_ein_wir")}</div>
                      <div className="flex gap-2 max-md:flex-col">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle">@</span>
                          <input ref={addRef} value={name} onChange={(e) => setName(e.target.value)} className="field pl-7" placeholder="benutzername" spellCheck={false} />
                        </div>
                        <Button disabled={!name.trim()} loading={busy} className="max-md:!h-11">{t("friendsView.anfrage_senden")}</Button>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {(counts.all > 6 || filter) && (
                <div className="relative mt-4">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
                  <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("friendsView.freunde_durchsuchen")} className="field pl-8 h-9 text-[13px]" />
                </div>
              )}

              <div className="mt-3 -mx-1.5">
                <AnimatePresence initial={false} mode="popLayout">
                  {list.map((r) => (
                    <motion.div key={r.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={springSnappy}
                      className="row-interactive group flex items-center gap-3 px-2 min-h-[58px] py-1.5">
                      <Avatar user={r} size={38} status={r.state === "friend" ? st(r) : undefined} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium text-fg-strong truncate">{r.display_name} <span className="text-fg-subtle font-normal text-[12.5px] opacity-0 group-hover:opacity-100 transition-opacity max-md:hidden">@{r.username}</span></div>
                        <div className="text-[12px] text-fg-muted truncate">{r.state === "incoming" ? t("friendsView.moechte_mit_dir_befreundet_sein") : r.state === "outgoing" ? t("modals.anfrage_gesendet") : r.state === "blocked" ? t("userSettings.blockiert") : r.custom_status || STATUS_LABEL[st(r)]}</div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {r.state === "friend" && <IconButton label={t("chatMessageItem.nachricht")} size="sm" className="max-md:!w-11 max-md:!h-11" onClick={() => openDm(r.id)}><MessageCircle size={16} /></IconButton>}
                        {r.state === "incoming" && <IconButton label={t("callIncomingCall.annehmen")} size="sm" className="!text-ok max-md:!w-11 max-md:!h-11" onClick={() => api("/relationships", { body: { userId: r.id } }).then(() => toast(t("friendsView.ihr_seid_jetzt_befreundet"), { kind: "success" }))}><Check size={16} /></IconButton>}
                        {r.state !== "blocked" && <IconButton label={r.state === "incoming" ? t("callIncomingCall.ablehnen") : r.state === "outgoing" ? t("calendarTimeExtras.zurueckziehen") : t("callRoster.entfernen")} size="sm" tone="danger" className="max-md:!w-11 max-md:!h-11" onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })}><X size={16} /></IconButton>}
                        {r.state === "blocked" ? <IconButton label={t("friendsView.entblocken")} size="sm" className="max-md:!w-11 max-md:!h-11" onClick={() => api(`/relationships/${r.id}`, { method: "DELETE" })}><UserX size={16} /></IconButton>
                          : <IconButton label={t("friendsView.blockieren")} size="sm" className="md:opacity-0 md:group-hover:opacity-100 max-md:!w-11 max-md:!h-11" onClick={() => api("/relationships", { body: { userId: r.id, block: true } })}><UserX size={16} /></IconButton>}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {!list.length && (
                  <EmptyState icon={<Users size={24} />}
                    title={filter ? t("settingsRolesPage.niemand_gefunden") : tab === "online" ? t("friendsView.gerade_ist_niemand_online") : tab === "pending" ? t("friendsView.keine_offenen_anfragen") : tab === "blocked" ? t("friendsView.niemand_blockiert") : t("friendsView.noch_keine_freunde")}
                    text={tab === "blocked" || filter ? undefined : t("friendsView.lade_kollegen_per_benutzername_ein")}
                    action={tab === "blocked" || filter ? undefined : <Button size="sm" kind="secondary" icon={<UserPlus size={13} />} onClick={() => setAdding(true)}>{t("modals.freund_hinzufuegen")}</Button>} />
                )}
              </div>
            </section>

            {/* Aktivität */}
            <aside className="flex flex-col gap-5 min-w-0">
              <Section title={t("friendsView.neu_fuer_dich")} variant="card">
                {unreadList.length ? unreadList.map((u) => (
                  <ListRow key={u.id} icon={u.icon} title={u.title} subtitle={u.sub} onClick={u.go}
                    right={<span className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${u.mention ? "bg-danger text-white" : "bg-bg-3 text-fg-muted"}`}>{u.count}</span>} />
                )) : <p className="text-[13px] text-fg-muted px-3.5 py-3.5">{t("friendsView.alles_gelesen_geniess_die_ruhe")}</p>}
              </Section>
              <Section title={t("friendsView.gerade_in_calls")} variant="card">
                {calls.length ? calls.map((c) => (
                  <ListRow key={c.id} icon={Volume2} color="var(--ok)" title={c.name} subtitle={c.guild.name} onClick={() => select(c.guild.id, c.id)}
                    right={<div className="flex -space-x-2">
                      {c.users.slice(0, 3).map((u) => <div key={u.id} className="rounded-full" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}><Avatar user={u} size={22} /></div>)}
                      {c.users.length > 3 && <span className="w-[22px] h-[22px] rounded-full bg-bg-3 text-[10px] font-semibold flex items-center justify-center text-fg-muted" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}>+{c.users.length - 3}</span>}
                    </div>} />
                )) : <p className="text-[13px] text-fg-muted px-3.5 py-3.5">{t("friendsView.niemand_spricht_gerade_starte_einen")}</p>}
              </Section>
            </aside>
          </div>
      </PageBody>
    </div>
  );
}
