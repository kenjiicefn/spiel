import { t as tr, getLocale } from "../i18n";
import { useFocusTrap } from "../a11y/focus";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
const ImportGuildModal = lazy(() => import("../modules/backup/ImportGuildModal"));
import { createPortal } from "react-dom";
import {
  Copy, Hash, Volume2, Megaphone, MessagesSquare, Mic2, Database, FileText, HardDrive, Sparkles, Monitor, Apple, Terminal, FolderTree, Plus, Server, Link2,
  UserRound, LogOut, AlertTriangle, MessageCircle, MonitorUp, BarChart2, GitBranch, Download, Briefcase, Users, Check, Upload, Search, X, Lock, ImagePlus,
} from "lucide-react";
import { useStore } from "../store";
import { api, fmtTime, fmtBytes, BASE } from "../api";
import { Modal, Button, IconButton, Input, Textarea, Select, Switch, Avatar, EmptyState, IconTile, toast } from "./ui";
import { motion, spring, tween, DUR, springBouncy, AnimatePresence } from "../design/motion";
import { playUi } from "../design/sounds";
import { toggleScreen } from "../voice";
import { GuildTag, RoleIcon } from "../premium";
import { uploadFile } from "../upload";
import UserSettings from "./UserSettings";
import GuildSettings from "./GuildSettings";
import ChannelSettings from "./ChannelSettings";
import { ProfileCard, ProfileSection } from "../settings/ProfileCard";

export async function uploadAsset(file: File): Promise<string> {
  const r = await uploadFile(file, { asset: true });
  return `/api/files/${r.id}/${encodeURIComponent(file.name)}`;
}

export default function Modals() {
  const modal = useStore((s) => s.modal);
  if (!modal) return null;
  const p = modal.props ?? {};
  switch (modal.kind) {
    case "createGuild": return <CreateGuild />;
    case "importGuild": return <Suspense fallback={null}><ImportGuildModal /></Suspense>;
    case "joinInvite": return <JoinInvite code={p.code} />;
    case "invite": return <Invite guild={p.guild} />;
    case "createChannel": return <CreateChannel guild={p.guild} parentId={p.parentId} />;
    case "channelSettings": return <ChannelSettings channel={p.channel} guild={p.guild} />;
    case "guildSettings": return <GuildSettings guild={p.guild} tab={p.tab} />;
    case "guildProfile": return <GuildProfile guild={p.guild} />;
    case "leaveGuild": return <LeaveGuild guild={p.guild} />;
    case "userSettings": return <UserSettings tab={p.tab} />;
    case "profile": return <Profile userId={p.userId} />;
    case "newDm": return <NewDm />;
    case "quickSwitch": return <NewDm />;
    case "screenShare": return <ScreenShare />;
    case "poll": return <Poll channel={p.channel} />;
    case "threads": return <Threads channel={p.channel} openThread={p.openThread} />;
    case "download": return <DownloadApp />;
    default: return null;
  }
}
const close = () => useStore.getState().openModal("");
const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

/** Auswahl-Kachel mit Ring + Haken (Vorlagen, Kanaltypen, Qualität …). */
function Tile({ selected, onClick, children, className = "" }: { selected: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={cx("press relative text-left rounded-[14px] p-3 transition-colors border min-h-11", selected ? "border-transparent bg-brand/10" : "border-[var(--separator)] bg-bg-2 hover:bg-bg-hover", className)}
      style={selected ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>
      <AnimatePresence>
        {selected && (
          <motion.span className="absolute top-2 right-2 w-[18px] h-[18px] rounded-full bg-brand text-brand-fg flex items-center justify-center"
            initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={springBouncy}>
            <Check size={11} strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
      {children}
    </button>
  );
}
const TileIcon = ({ icon, color }: { icon: any; color: string }) => <IconTile icon={icon} color={color} size={36} className="shrink-0" />;

// ---------------------------------------------------------------- Server anlegen
const TEMPLATES = [
  { id: "business" as const, icon: Briefcase, color: "#5e5ce6", title: "Business / Team", text: tr("modals.fuer_eure_firma_oder_euer"), features: ["Kanäle", "Kunden-CRM", "Aufgaben", "Wiki", tr("modals.datentraeger")] },
  { id: "community" as const, icon: Users, color: "#30b956", title: "Community", text: tr("modals.fuer_gruppen_vereine_und_freunde"), features: ["Kanäle", "Aufgaben", "Wiki", tr("modals.datentraeger")] },
];
function CreateGuild() {
  const [name, setName] = useState(tr("modals.server_von_v", { v: useStore.getState().me.display_name }));
  const [template, setTemplate] = useState<"community" | "business">("business");
  const [icon, setIcon] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const iconUrl = useMemo(() => (icon ? URL.createObjectURL(icon) : null), [icon]);
  const create = async () => {
    setBusy(true);
    try {
      const iconUrl = icon ? await uploadAsset(icon) : null;
      const g = await api("/guilds", { body: { name, iconUrl, template } });
      await useStore.getState().loadGuilds();
      playUi("success");
      close(); useStore.getState().select(g.id);
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  return (
    <Modal title={tr("modals.server_erstellen")} subtitle={tr("modals.dein_server_ist_euer_workspace")} icon={<Server size={18} />} size="lg"
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={create} disabled={!name.trim()} loading={busy}>{tr("modals.erstellen")}</Button></>}>
      <div className="section-label mb-2">{tr("modals.vorlage")}</div>
      <div className="grid grid-cols-2 gap-2.5 mb-5">
        {TEMPLATES.map((t) => (
          <Tile key={t.id} selected={template === t.id} onClick={() => setTemplate(t.id)} className="!p-4">
            <TileIcon icon={t.icon} color={t.color} />
            <div className="text-[14px] font-semibold text-fg-strong mt-3">{t.title}</div>
            <div className="text-[12.5px] text-fg-muted mt-0.5">{t.text}</div>
            <div className="flex flex-wrap gap-1 mt-3">{t.features.map((f) => <span key={f} className="text-[11px] font-medium px-1.5 h-5 inline-flex items-center rounded-md bg-bg-3 text-fg">{f}</span>)}</div>
          </Tile>
        ))}
      </div>
      <div className="flex items-center gap-4">
        <label className="press relative w-[72px] h-[72px] rounded-[20px] border-2 border-dashed border-[var(--field-border-hover)] flex flex-col items-center justify-center overflow-hidden cursor-pointer text-fg-muted hover:text-fg hover:bg-bg-hover shrink-0" title={tr("modals.icon_hochladen")}>
          {iconUrl ? <img src={iconUrl} alt="" className="w-full h-full object-cover" /> : <><ImagePlus size={20} /><span className="text-[10.5px] mt-0.5 font-medium">Icon</span></>}
          <input type="file" accept="image/*" hidden onChange={(e) => setIcon(e.target.files?.[0] ?? null)} />
        </label>
        <div className="flex-1">
          <Input label={tr("guildSettings.servername")} value={name} onChange={(e: any) => setName(e.target.value)} onKeyDown={(e: any) => e.key === "Enter" && name.trim() && create()} autoFocus wrapClassName="!mb-1" />
          <div className="text-[12px] text-fg-subtle">{tr("modals.icon_optional_auch_animiertes_gif")}</div>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Beitreten
function JoinInvite({ code: initial }: { code?: string }) {
  const [code, setCode] = useState(initial ?? "");
  const [info, setInfo] = useState<any>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = code.trim().split("/").pop() ?? "";
  useEffect(() => { setInfo(null); setErr(""); if (parsed.length >= 2) api(`/invites/${parsed}`).then(setInfo).catch(() => {}); }, [parsed]);
  const join = async () => {
    setBusy(true);
    try { const g = await api(`/invites/${parsed}`, { method: "POST", body: {} }); await useStore.getState().loadGuilds(); playUi("join"); close(); useStore.getState().select(g.id); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={tr("modals.einem_server_beitreten")} subtitle={tr("modals.fuege_einen_einladungslink_oder_code")} icon={<Link2 size={18} />}
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={join} disabled={!parsed} loading={busy}>{tr("guildSettings.beitreten")}</Button></>}>
      <Input label={tr("modals.einladungslink_oder_code")} value={code} onChange={(e: any) => setCode(e.target.value)} placeholder="https://…/invite/abc123" autoFocus error={err || undefined} />
      <AnimatePresence>
        {info && (
          <motion.div className="rounded-2xl overflow-hidden surface mt-1" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={spring}
            style={info.splash_url ? { background: `linear-gradient(#0007, #000c), url(${info.splash_url}) center/cover` } : undefined}>
            {info.banner_url && !info.splash_url && <div className="h-20" style={{ background: `url(${info.banner_url}) center/cover` }} />}
            <div className={cx("flex items-center gap-3 p-4", info.splash_url && "py-8 text-white")}>
              <div className="rounded-[14px] overflow-hidden"><Avatar user={{ display_name: info.name, avatar_url: info.icon_url }} size={52} /></div>
              <div className="min-w-0">
                <div className={cx("text-[15px] font-semibold flex items-center gap-1", info.splash_url ? "text-white" : "text-fg-strong")}>{info.name}{info.tag && <GuildTag tag={{ tag: info.tag, badge: info.tag_badge }} />}</div>
                <div className={cx("text-[12.5px] flex items-center gap-1.5", info.splash_url ? "text-white/80" : "text-fg-muted")}><span className="w-2 h-2 rounded-full bg-ok" />{tr("modals.members_mitglieder", { members: info.members })}</div>
                {info.description && <div className="text-[12.5px] mt-1 line-clamp-2">{info.description}</div>}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}

// ---------------------------------------------------------------- Einladen
function Invite({ guild }: { guild: any }) {
  const [link, setLink] = useState("");
  const [opts, setOpts] = useState({ expiresHours: 168, maxUses: 0 });
  const [copied, setCopied] = useState(false);
  const make = async (o = opts) => {
    setLink("");
    const r = await api(`/guilds/${guild.id}/invites`, { body: { expiresHours: o.expiresHours || undefined, maxUses: o.maxUses || undefined } });
    setLink(`${location.origin}/invite/${r.code}`);
  };
  useEffect(() => { make(); }, []);
  const set = (p: Partial<typeof opts>) => { const o = { ...opts, ...p }; setOpts(o); make(o); };
  const copy = () => { navigator.clipboard.writeText(link); setCopied(true); toast(tr("modals.kopiert")); setTimeout(() => setCopied(false), 1600); };
  return (
    <Modal title={tr("modals.leute_einladen")} subtitle={<>auf <b className="text-fg">{guild.name}</b></>} icon={<UserRound size={18} />}>
      <div className="section-label mb-1.5">{tr("modals.einladungslink")}</div>
      <div className="field !p-1 !pl-3 flex items-center gap-2 mb-4">
        {link ? <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="flex-1 bg-transparent outline-none text-[13.5px] font-mono min-w-0" aria-label={tr("modals.einladungslink")} />
          : <div className="flex-1"><div className="skeleton h-4 w-3/4" /></div>}
        <Button size="sm" className="max-md:!h-11 max-md:!px-4" onClick={copy} disabled={!link} icon={copied ? <Check size={13} /> : <Copy size={13} />} kind={copied ? "success" : "primary"}>{copied ? tr("channelSettings.kopiert") : tr("modals.kopieren")}</Button>
      </div>
      <div className="grid grid-cols-2 max-[420px]:grid-cols-1 gap-x-3">
        <Select label={tr("modals.laeuft_ab_nach")} value={opts.expiresHours} onChange={(e: any) => set({ expiresHours: Number(e.target.value) })}><option value={1}>{tr("chatChatDialogs.1_stunde")}</option><option value={24}>{tr("guildSettings.1_tag")}</option><option value={168}>{tr("charts.7_tage")}</option><option value={0}>{tr("modals.nie")}</option></Select>
        <Select label={tr("modals.max_nutzungen")} value={opts.maxUses} onChange={(e: any) => set({ maxUses: Number(e.target.value) })}><option value={0}>{tr("chatChatDialogs.unbegrenzt")}</option><option value={1}>{tr("modals.1_nutzung")}</option><option value={5}>5</option><option value={25}>25</option></Select>
      </div>
      <div className="flex items-center justify-between">
        {guild.vanity ? <div className="text-[12px] text-fg-muted">{tr("modals.vanity_url")} <span className="font-mono">{location.origin}/invite/{guild.vanity}</span></div> : <span />}
        <Button kind="ghost" size="sm" className="max-md:!min-h-11" onClick={() => make()}>{tr("modals.neuen_link")}</Button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Kanal anlegen
const TYPES: [string, any, string, string, string][] = [
  ["text", Hash, "Text", "Nachrichten, Bilder, GIFs, Emojis", "#5e5ce6"],
  ["voice", Volume2, "Sprache", "Sprache, Video, Bildschirm teilen", "#30b956"],
  ["claude", Sparkles, "Claude", tr("modals.jede_nachricht_geht_an_claude"), "#d97757"],
  ["database", Database, "Datenbank", "Tabellen wie CRM, Aufgaben, Bestellungen", "#0a84ff"],
  ["docs", FileText, "Wiki / Docs", tr("modals.seiten_in_markdown_fuer_wissen"), "#ff9f0a"],
  ["files", HardDrive, tr("modals.datentraeger"), tr("modals.dateiablage_mit_ordnern_und_versionen"), "#64a0b4"],
  ["forum", MessagesSquare, "Forum", tr("modals.beitraege_mit_threads_und_tags"), "#af52de"],
  ["announcement", Megaphone, tr("modals.ankuendigung"), "Wichtige Updates, nur Moderatoren posten", "#ff375f"],
  ["stage", Mic2, tr("modals.buehne"), tr("modals.events_mit_sprechern_und_publikum"), "#ff6b3d"],
  ["category", FolderTree, "Kategorie", tr("modals.kanaele_gruppieren"), "#8e8e93"],
];
function CreateChannel({ guild, parentId }: { guild: any; parentId?: string }) {
  const [type, setType] = useState("text");
  const [name, setName] = useState("");
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  const t = TYPES.find((x) => x[0] === type)!;
  const slug = type === "category" ? name : name.toLowerCase().replace(/\s+/g, "-");
  const create = async () => {
    setBusy(true);
    try {
      const r = await api(`/guilds/${guild.id}/channels`, { body: { name: slug, type, parentId: type === "category" ? null : parentId ?? null, private: priv } });
      await useStore.getState().reloadGuild(guild.id); playUi("success"); close(); if (type !== "category") useStore.getState().select(guild.id, r.id);
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  const TIcon = t[1];
  return (
    <Modal title={type === "category" ? tr("modals.kategorie_erstellen") : tr("modals.kanal_erstellen")} subtitle={guild.name} icon={<Plus size={18} />} size="lg"
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={create} disabled={!name.trim()} loading={busy}>{type === "category" ? tr("modals.kategorie_erstellen") : tr("modals.kanal_erstellen")}</Button></>}>
      <div className="section-label mb-2">{tr("guildSettings.typ")}</div>
      <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-2 mb-5">
        {TYPES.map(([k, I, l, d, c]) => (
          <Tile key={k} selected={type === k} onClick={() => setType(k)} className="!p-2.5 flex items-center gap-3">
            <TileIcon icon={I} color={c} />
            <div className="min-w-0 pr-5"><div className="text-[13.5px] font-semibold text-fg-strong">{l}</div><div className="text-[12px] text-fg-muted truncate">{d}</div></div>
          </Tile>
        ))}
      </div>
      <Input label="Name" value={name} onChange={(e: any) => setName(e.target.value)} placeholder={type === "category" ? tr("modals.projekte") : "neuer-kanal"} icon={<TIcon size={14} />} autoFocus
        onKeyDown={(e: any) => e.key === "Enter" && name.trim() && create()} hint={type !== "category" && name !== slug ? tr("modals.wird_zu_slug", { slug }) : undefined} />
      <div className="surface flex items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3"><Lock size={16} className="text-fg-muted" /><div><div className="text-[13.5px] font-medium text-fg-strong">{tr("modals.privat")}</div><div className="text-[12.5px] text-fg-muted">{tr("modals.nur_du_und_admins_sehen")}</div></div></div>
        <Switch checked={priv} onChange={setPriv} label={tr("modals.privater_kanal")} />
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Server-Profil
function GuildProfile({ guild }: { guild: any }) {
  const { me, members } = useStore();
  const m = (members[guild.id] ?? []).find((x: any) => x.id === me.id);
  const [nick, setNick] = useState(m?.nick ?? "");
  const [bio, setBio] = useState(m?.guild_bio ?? "");
  const [av, setAv] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const avUrl = useMemo(() => (av ? URL.createObjectURL(av) : null), [av]);
  const bannerUrl = useMemo(() => (banner ? URL.createObjectURL(banner) : null), [banner]);
  const save = async () => {
    setBusy(true);
    try {
      const body: any = { nick: nick || null, guildBio: bio || null };
      if (av) body.guildAvatarUrl = await uploadAsset(av);
      if (banner) body.guildBannerUrl = await uploadAsset(banner);
      await api(`/guilds/${guild.id}/members/${me.id}`, { method: "PATCH", body }); await useStore.getState().loadMembers?.(guild.id); close(); toast(tr("modals.server_profil_gespeichert"));
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  const reset = async () => { await api(`/guilds/${guild.id}/members/${me.id}`, { method: "PATCH", body: { nick: null, guildAvatarUrl: null, guildBannerUrl: null, guildBio: null } }); close(); toast(tr("modals.server_profil_zurueckgesetzt")); };
  const fileBtn = (label: string, f: File | null, set: (f: File | null) => void) => (
    <label className="press flex items-center gap-2 h-9 max-md:h-11 px-3 rounded-[10px] text-[13px] font-medium cursor-pointer bg-bg-3 border border-[var(--separator)] hover:bg-bg-active min-w-0">
      <Upload size={14} className="shrink-0" /><span className="truncate">{f ? f.name : label}</span>
      <input type="file" accept="image/*" hidden onChange={(e) => set(e.target.files?.[0] ?? null)} />
    </label>
  );
  return (
    <Modal title={tr("modals.server_profil")} subtitle={<>Nur auf <b className="text-fg">{guild.name}</b> sichtbar</>} icon={<UserRound size={18} />} size="lg"
      footer={<><Button kind="ghost" className="mr-auto" onClick={reset}>{tr("modals.zuruecksetzen")}</Button><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={save} loading={busy}>{tr("chatMessageItem.speichern")}</Button></>}>
      <div className="flex gap-5 max-md:flex-col">
        <div className="flex-1 min-w-0">
          <Input label={tr("modals.spitzname")} value={nick} onChange={(e: any) => setNick(e.target.value)} placeholder={me.display_name} maxLength={32} />
          <Textarea label={tr("modals.ueber_mich_nur_hier")} hint={`${bio.length}/190`} rows={3} maxLength={190} value={bio} onChange={(e: any) => setBio(e.target.value)} placeholder={me.bio} />
          <div className="grid grid-cols-2 max-[420px]:grid-cols-1 gap-2">{fileBtn(tr("modals.server_avatar"), av, setAv)}{fileBtn(tr("modals.server_banner"), banner, setBanner)}</div>
          <p className="text-[12px] text-fg-subtle mt-2">{tr("modals.gifs_werden_animiert_leere_felder")}</p>
        </div>
        <div className="w-[250px] max-md:w-full shrink-0">
          <ProfileCard compact user={{ ...me, avatar_url: avUrl ?? m?.guild_avatar_url ?? me.avatar_url }} nick={nick || null} banner={bannerUrl ?? m?.guild_banner_url ?? me.banner_url} accent={me.accent_color} status={me.status}>
            {(bio || me.bio) && <div className="mt-3 glass-subtle rounded-xl p-3"><ProfileSection title={tr("modals.ueber_mich")}><span className="whitespace-pre-wrap line-clamp-4">{bio || me.bio}</span></ProfileSection></div>}
          </ProfileCard>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Verlassen / Löschen
function LeaveGuild({ guild }: { guild: any }) {
  const { me } = useStore();
  const owner = guild.owner_id === me.id;
  const [confirmName, setConfirmName] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"transfer" | "delete">("transfer");
  const [cands, setCands] = useState<any[] | null>(null);
  const [target, setTarget] = useState("");
  useEffect(() => {
    if (!owner) return;
    api(`/guilds/${guild.id}/members`).then((ms: any[]) => {
      const l = ms.filter((m) => m.id !== me.id && !m.is_bot);
      setCands(l); setTarget(l[0]?.id ?? ""); if (!l.length) setMode("delete");
    }).catch(() => { setCands([]); setMode("delete"); });
  }, [guild.id, owner, me.id]);
  const go = async () => {
    setBusy(true);
    try {
      if (owner && mode === "delete") await api(`/guilds/${guild.id}`, { method: "DELETE" });
      else if (owner) { await api(`/guilds/${guild.id}/transfer`, { body: { userId: target } }); await api(`/guilds/${guild.id}/members/${me.id}`, { method: "DELETE" }); }
      else await api(`/guilds/${guild.id}/members/${me.id}`, { method: "DELETE" });
      await useStore.getState().loadGuilds(); close(); useStore.getState().select(null, null);
    } catch (e: any) { toast(e.message); setBusy(false); }
  };
  const del = owner && mode === "delete";
  return (
    <Modal title={del ? tr("tasksView.name_loeschen", { name: guild.name }) : `„${guild.name}“ verlassen`} icon={del ? <AlertTriangle size={18} className="text-danger" /> : <LogOut size={18} />} size="sm"
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button kind="danger" onClick={go} loading={busy} disabled={(del && confirmName !== guild.name) || (owner && !del && !target)}>{del ? tr("modals.server_loeschen") : owner ? tr("backup.leave.transferAndLeave") : tr("callControls.verlassen")}</Button></>}>
      {owner && cands && cands.length > 0 && (
        <div className="flex gap-1.5 mb-4" role="tablist">
          {(["transfer", "delete"] as const).map((m) => (
            <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cx("flex-1 h-9 rounded-lg text-[13px] font-medium border transition-colors", mode === m ? "bg-bg-3 border-[var(--field-border-hover)] text-fg-strong" : "border-[var(--separator)] text-fg-muted hover:bg-bg-hover")}>{m === "transfer" ? tr("backup.leave.transfer") : tr("backup.leave.delete")}</button>
          ))}
        </div>
      )}
      {owner && !del ? (
        <>
          <p className="text-[13.5px] text-fg-muted mb-3">{tr("backup.leave.transferText")}</p>
          <Select label={tr("backup.leave.newOwner")} value={target} onChange={(e: any) => setTarget(e.target.value)}>{(cands ?? []).map((m) => <option key={m.id} value={m.id}>{m.display_name} (@{m.username})</option>)}</Select>
        </>
      ) : (
        <p className="text-[13.5px] text-fg-muted">{owner ? tr("modals.du_bist_besitzer_der_server") : tr("modals.bist_du_sicher_du_kannst")}</p>
      )}
      {del && <Input label={<>Gib zur Bestätigung <b className="text-fg">{guild.name}</b> ein</>} value={confirmName} onChange={(e: any) => setConfirmName(e.target.value)} wrapClassName="mt-4 !mb-0" autoFocus />}
      {del && <p className="text-[12px] text-fg-subtle mt-3">{tr("backup.leave.backupHint")}</p>}
    </Modal>
  );
}

// ---------------------------------------------------------------- Profil (Karte)
function Profile({ userId }: { userId: string }) {
  const dlgRef = useRef<HTMLDivElement>(null);
  const [u, setU] = useState<any>(null);
  useFocusTrap(dlgRef, { active: !!u });
  const { me, guildId, members, loadDms, select } = useStore();
  useEffect(() => { api(`/users/${userId}`).then(setU); playUi("open"); }, [userId]);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && close(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);
  const member = (members[guildId ?? ""] ?? []).find((m: any) => m.id === userId);
  const guild = useStore.getState().guilds.find((g) => g.id === guildId);
  const roles = (guild?.roles.filter((r) => member?.role_ids?.includes(r.id) && !r.is_everyone) ?? []).sort((a, b) => b.position - a.position);
  const topRole = roles.find((r) => r.color !== "#99aab5");
  const dm = async () => { const r = await api("/dms", { body: { userIds: [userId] } }); await loadDms(); close(); select(null, r.id); };
  const badges: [string, string][] = [];
  if (u) {
    if (!u.is_bot) badges.push(["💎", `Nexus Premium seit ${new Date(u.created_at).toLocaleDateString(getLocale(), { month: "short", year: "numeric" })}`]);
    if (guild && guild.owner_id === userId) badges.push(["👑", "Server-Besitzer"]);
    if (u.is_bot) badges.push(["🤖", "KI-Mitarbeiter"]);
    if (Date.now() - new Date(u.created_at).getTime() > 365 * 864e5) badges.push(["🎂", tr("modals.seit_ueber_einem_jahr_dabei")]);
    if (u.guild_tag) badges.push([u.guild_tag.badge ?? "🏷️", tr("modals.traegt_den_tag_von_name", { name: u.guild_tag.name })]);
  }
  const bio = member?.guild_bio || u?.bio;
  return createPortal(
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "var(--overlay)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={tween(DUR.fast)} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      {u ? (
        <motion.div ref={dlgRef} data-focus-trap role="dialog" aria-modal="true" aria-label={tr("modals.profil_von_display_name", { display_name: u.display_name })} className="w-[400px] max-w-full" initial={{ opacity: 0, scale: 0.94, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={spring}>
          <ProfileCard user={{ ...u, avatar_url: member?.guild_avatar_url ?? u.avatar_url }} banner={member?.guild_banner_url ?? u.banner_url} accent={u.accent_color} theme={u.profile_theme}
            effect={u.profile_effect} status={u.is_bot ? "online" : u.status} badges={badges} nick={member?.nick} role={topRole} pronouns={u.pronouns}
            footer={userId !== me.id
              ? <div className="flex gap-2"><Button className="flex-1" icon={<MessageCircle size={15} />} onClick={dm}>{tr("modals.nachricht_senden")}</Button>
                {!u.is_bot && <Button kind="secondary" onClick={() => api("/relationships", { body: { userId } }).then(() => toast(tr("modals.anfrage_gesendet"))).catch((e) => toast(e.message))}>{tr("modals.freund_hinzufuegen")}</Button>}</div>
              : <Button className="w-full" kind="secondary" onClick={() => useStore.getState().openModal("userSettings")}>{tr("modals.profil_bearbeiten")}</Button>}>
            <div className="glass-subtle rounded-xl p-3 mt-3 space-y-3">
              {bio && <ProfileSection title={tr("modals.ueber_mich")}><span className="whitespace-pre-wrap">{bio}</span></ProfileSection>}
              <div className="flex gap-6">
                <ProfileSection title={tr("modals.nexus_mitglied_seit")}>{new Date(u.created_at).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" })}</ProfileSection>
                {member?.joined_at && <ProfileSection title={tr("modals.auf_dem_server_seit")}>{new Date(member.joined_at).toLocaleDateString(getLocale(), { day: "numeric", month: "short", year: "numeric" })}</ProfileSection>}
              </div>
              {roles.length > 0 && <ProfileSection title={tr("guildSettings.rollen")}><div className="flex flex-wrap gap-1 mt-0.5">{roles.map((r) => (
                <span key={r.id} className="text-[12px] bg-bg-3 rounded-full px-2 h-6 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: r.style === "holographic" ? "linear-gradient(90deg,#a9c9ff,#ffbbec,#c2ffd8)" : r.style === "gradient" && r.color2 ? `linear-gradient(90deg,${r.color},${r.color2})` : r.color }} />
                  <RoleIcon icon={r.icon} size={12} />{r.name}
                </span>))}</div></ProfileSection>}
            </div>
          </ProfileCard>
        </motion.div>
      ) : (
        <div className="w-[400px] rounded-[20px] glass-strong overflow-hidden"><div className="skeleton h-28 !rounded-none" /><div className="p-4 space-y-2"><div className="skeleton h-5 w-1/2" /><div className="skeleton h-4 w-1/3" /><div className="skeleton h-16 w-full" /></div></div>
      )}
    </motion.div>,
    document.body,
  );
}

// ---------------------------------------------------------------- Direktnachricht
function NewDm() {
  const { relationships, loadDms, select } = useStore();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<any[]>([]);
  const [sel, setSel] = useState<any[]>([]);
  useEffect(() => { if (q.length >= 1) api(`/users?q=${encodeURIComponent(q)}`).then(setFound); else setFound([]); }, [q]);
  const friends = relationships.filter((r) => r.state === "friend");
  const list = q ? found : friends;
  const toggle = (u: any) => setSel(sel.some((x) => x.id === u.id) ? sel.filter((x) => x.id !== u.id) : [...sel, u]);
  const go = async () => { const r = await api("/dms", { body: { userIds: sel.map((u) => u.id) } }); await loadDms(); close(); select(null, r.id); };
  return (
    <Modal title={tr("modals.neue_nachricht")} subtitle={tr("modals.direktnachricht_oder_gruppe_mit_bis")} icon={<MessageCircle size={18} />}
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={go} disabled={!sel.length}>{sel.length > 1 ? tr("modals.gruppen_dm_erstellen") : tr("modals.dm_oeffnen")}</Button></>}>
      {sel.length > 0 && <div className="flex flex-wrap gap-1.5 mb-2.5">{sel.map((u) => (
        <span key={u.id} className="inline-flex items-center gap-1.5 h-7 max-md:h-10 pl-1 pr-1.5 max-md:pr-0 rounded-full bg-brand/15 text-[12.5px] text-fg-strong animate-pop">
          <Avatar user={u} size={20} />{u.display_name}<button aria-label={`${u.display_name} entfernen`} onClick={() => toggle(u)} className="text-fg-muted hover:text-fg max-md:w-11 max-md:h-11 max-md:-my-0.5 flex items-center justify-center"><X size={12} /></button>
        </span>))}</div>}
      <Input value={q} onChange={(e: any) => setQ(e.target.value)} placeholder={tr("modals.benutzername_suchen")} autoFocus icon={<Search size={14} />} />
      {!q && <div className="section-label mb-1 px-1">{tr("modals.freunde")}</div>}
      <div className="max-h-72 overflow-y-auto -mx-1">
        {list.map((u: any) => {
          const on = sel.some((x) => x.id === u.id);
          return (
            <button key={u.id} onClick={() => toggle(u)} className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-bg-hover text-left transition-colors">
              <Avatar user={u} size={34} status={u.status} /><span className="flex-1 min-w-0"><span className="block text-[13.5px] text-fg-strong font-medium truncate">{u.display_name}</span><span className="block text-[12px] text-fg-muted truncate">{u.username}</span></span>
              <span className={cx("w-5 h-5 rounded-full flex items-center justify-center transition-colors", on ? "bg-brand text-brand-fg" : "border-2 border-[var(--field-border-hover)]")}>{on && <Check size={12} strokeWidth={3} />}</span>
            </button>
          );
        })}
        {!list.length && <div className="text-center text-[13px] text-fg-muted py-8">{q ? tr("modals.niemand_gefunden_fuer_q", { q }) : tr("modals.noch_keine_freunde_suche_oben")}</div>}
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Bildschirm teilen
function ScreenShare() {
  const [q, setQ] = useState<"720p30" | "1080p60" | "4k60">("1080p60");
  const OPTS: [typeof q, string, string][] = [["720p30", "720p", "30 FPS · spart Bandbreite"], ["1080p60", "1080p", "60 FPS · empfohlen"], ["4k60", "4K", "60 FPS · gestochen scharf"]];
  return (
    <Modal title={tr("callControls.bildschirm_teilen")} subtitle={tr("modals.streamqualitaet_waehlen_premium_fuer_alle")} icon={<MonitorUp size={18} />}
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={() => { close(); toggleScreen(q).catch((e) => toast(e.message)); }}>{tr("modals.live_gehen")}</Button></>}>
      <div className="grid grid-cols-3 max-[440px]:grid-cols-1 gap-2">
        {OPTS.map(([k, l, d]) => (
          <Tile key={k} selected={q === k} onClick={() => setQ(k)} className="!p-3.5">
            <div className="text-[20px] font-semibold text-fg-strong tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{l}</div>
            <div className="text-[11.5px] text-fg-muted mt-0.5">{d}</div>
          </Tile>
        ))}
      </div>
      <p className="text-[12.5px] text-fg-muted mt-4">{tr("modals.der_browser_fragt_gleich_welches")}</p>
    </Modal>
  );
}

// ---------------------------------------------------------------- Umfrage
function Poll({ channel }: { channel: any }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const go = async () => { await api(`/channels/${channel.id}/messages`, { body: { content: "", poll: { question: q, options: opts.filter(Boolean), multi } } }); close(); };
  const setOpt = (i: number, v: string) => { const n = [...opts]; n[i] = v; if (i === opts.length - 1 && v && n.length < 10) n.push(""); setOpts(n); };
  return (
    <Modal title={tr("chatChatDialogs.umfrage_erstellen")} subtitle={`in #${channel.name}`} icon={<BarChart2 size={18} />}
      footer={<><Button kind="secondary" onClick={close}>{tr("chatChatDialogs.abbrechen")}</Button><Button onClick={go} disabled={!q || opts.filter(Boolean).length < 2}>{tr("chatChatDialogs.posten")}</Button></>}>
      <Input label={tr("chatChatDialogs.frage")} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Wann treffen wir uns?" autoFocus />
      <div className="section-label mb-1.5">{tr("chatChatDialogs.antworten")}</div>
      {opts.map((o, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="w-5 text-[12px] text-fg-subtle tabular-nums text-right mb-3">{i + 1}.</span>
          <Input value={o} placeholder={`Antwort ${i + 1}`} aria-label={`Antwort ${i + 1}`} onChange={(e: any) => setOpt(i, e.target.value)} wrapClassName="flex-1" />
          {opts.length > 2 && o && <IconButton label={tr("chatChatDialogs.antwort_entfernen")} size="sm" className="mb-3 max-md:!w-11 max-md:!h-11" onClick={() => setOpts(opts.filter((_, j) => j !== i))}><X size={13} /></IconButton>}
        </div>
      ))}
      <div className="surface flex items-center justify-between px-4 py-2.5"><span className="text-[13.5px] text-fg-strong">{tr("chatChatDialogs.mehrere_antworten_erlauben")}</span><Switch checked={multi} onChange={setMulti} label={tr("chatChatDialogs.mehrere_antworten_erlauben")} /></div>
    </Modal>
  );
}

// ---------------------------------------------------------------- Threads
function Threads({ channel, openThread }: { channel: any; openThread: any }) {
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { api(`/channels/${channel.id}/threads`).then(setList); }, []);
  return (
    <Modal title="Threads" subtitle={`in #${channel.name}`} icon={<GitBranch size={18} />}>
      {list === null && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-12" />)}</div>}
      <div className="-mx-2">
        {list?.map((t) => (
          <button key={t.id} onClick={() => { close(); openThread({ ...t, permissions: channel.permissions }); }} className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-bg-hover transition-colors">
            <span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted"><GitBranch size={14} /></span>
            <span className="min-w-0"><span className="block text-[13.5px] font-medium text-fg-strong truncate">{t.name}</span><span className="block text-[12px] text-fg-muted">{t.message_count} Nachrichten · {fmtTime(t.created_at)}</span></span>
          </button>
        ))}
      </div>
      {list?.length === 0 && <EmptyState icon={<GitBranch size={24} />} title={tr("modals.noch_keine_threads")} text={tr("modals.fahre_ueber_eine_nachricht_und")} />}
    </Modal>
  );
}

// ---------------------------------------------------------------- Desktop-App
function DownloadApp() {
  const [d, setD] = useState<{ files: { name: string; platform: string; size: number; url: string }[]; releaseUrl: string | null } | null>(null);
  useEffect(() => { api("/downloads").then(setD).catch(() => setD({ files: [], releaseUrl: null })); }, []);
  const ua = navigator.userAgent;
  const mine = /Windows/.test(ua) ? "windows" : /Mac/.test(ua) ? "mac" : "linux";
  const PLAT: [string, any, string][] = [["windows", Monitor, "Windows"], ["mac", Apple, "macOS"], ["linux", Terminal, "Linux"]];
  return (
    <Modal title={tr("modals.nexus_als_app")} subtitle={tr("modals.globales_push_to_talk_tray")} icon={<Download size={18} />} size="lg">
      <div className="grid grid-cols-3 max-md:grid-cols-1 gap-2.5 mb-4">
        {PLAT.map(([key, I, label]) => {
          const f = d?.files.find((x) => x.platform === key);
          const href = f ? BASE + f.url : d?.releaseUrl ?? undefined;
          return (
            <a key={key} href={href} className={cx("press relative surface p-5 flex flex-col items-center gap-2 text-center transition-colors", href ? "hover:bg-bg-hover" : "opacity-50 pointer-events-none")}
              style={key === mine ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>
              {key === mine && <span className="absolute top-2 right-2 text-[10.5px] font-semibold text-brand">{tr("modals.dein_system")}</span>}
              <span className="w-12 h-12 rounded-2xl bg-bg-3 flex items-center justify-center text-fg-strong"><I size={24} /></span>
              <b className="text-[14px] text-fg-strong">{label}</b>
              <span className="text-[11.5px] text-fg-muted break-all">{f ? `${f.name} · ${fmtBytes(f.size)}` : href ? tr("modals.github_releases") : d ? "noch nicht hochgeladen" : "…"}</span>
            </a>
          );
        })}
      </div>
      {d && !d.files.length && !d.releaseUrl && <p className="text-[12px] text-fg-muted mb-3">{tr("modals.admin_hinweis_lege_die_installer")} <code>data/downloads</code> {tr("modals.auf_dem_server_siehe_deploy")}</p>}
      <p className="text-[13px] text-fg-muted">{tr("modals.ohne_installation_in_chrome_edge")}</p>
    </Modal>
  );
}
