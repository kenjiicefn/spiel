import { useEffect, useState } from "react";
import { Copy, Hash, Volume2, Megaphone, MessagesSquare, Mic2, Database, FileText, HardDrive, Sparkles, Monitor, Apple, Terminal } from "lucide-react";
import { useStore } from "../store";
import { api, fmtTime, fmtBytes, BASE } from "../api";
import { Modal, Btn, Input, Textarea, Toggle, Avatar, toast } from "./ui";
import { toggleScreen } from "../voice";
import { DisplayName, GuildTag, ProfileEffect, RoleIcon } from "../premium";
import { uploadFile } from "../upload";
import UserSettings from "./UserSettings";
import GuildSettings from "./GuildSettings";
import ChannelSettings from "./ChannelSettings";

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
    case "joinInvite": return <JoinInvite code={p.code} />;
    case "invite": return <Invite guild={p.guild} />;
    case "createChannel": return <CreateChannel guild={p.guild} parentId={p.parentId} />;
    case "channelSettings": return <ChannelSettings channel={p.channel} guild={p.guild} />;
    case "guildSettings": return <GuildSettings guild={p.guild} tab={p.tab} />;
    case "guildProfile": return <GuildProfile guild={p.guild} />;
    case "leaveGuild": return <LeaveGuild guild={p.guild} />;
    case "userSettings": return <UserSettings />;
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

function CreateGuild() {
  const [name, setName] = useState(`Server von ${useStore.getState().me.display_name}`);
  const [template, setTemplate] = useState<"community" | "business">("business");
  const [icon, setIcon] = useState<File | null>(null);
  const create = async () => {
    const iconUrl = icon ? await uploadAsset(icon) : null;
    const g = await api("/guilds", { body: { name, iconUrl, template } });
    await useStore.getState().loadGuilds();
    close(); useStore.getState().select(g.id);
  };
  return (
    <Modal title="Server erstellen" footer={<Btn onClick={create} disabled={!name}>Erstellen</Btn>}>
      <p className="text-fg-muted text-sm mb-4">Dein Server ist dein Workspace: Chats, Calls, Datenträger, Datenbank, Wiki und Claude.</p>
      <div className="grid grid-cols-2 gap-2 mb-4">
        {[["business", "Business / Team", "Kanäle + Kunden-CRM, Aufgaben, Wiki, Datenträger"], ["community", "Community", "Kanäle, Aufgaben, Wiki, Datenträger"]].map(([k, t, d]) => (
          <button key={k} onClick={() => setTemplate(k as any)} className={`text-left p-3 rounded border-2 ${template === k ? "border-brand bg-brand/10" : "border-bg-active"}`}><div className="font-semibold">{t}</div><div className="text-xs text-fg-muted">{d}</div></button>
        ))}
      </div>
      <label className="flex items-center gap-3 mb-3 cursor-pointer">
        <div className="w-16 h-16 rounded-full border-2 border-dashed border-fg-muted flex items-center justify-center overflow-hidden">{icon ? <img src={URL.createObjectURL(icon)} className="w-full h-full object-cover" /> : <span className="text-xs">ICON</span>}</div>
        <span className="text-sm text-fg-muted">Icon hochladen (auch animiertes GIF)</span>
        <input type="file" accept="image/*" hidden onChange={(e) => setIcon(e.target.files?.[0] ?? null)} />
      </label>
      <Input label="Servername" value={name} onChange={(e: any) => setName(e.target.value)} />
    </Modal>
  );
}

function JoinInvite({ code: initial }: { code?: string }) {
  const [code, setCode] = useState(initial ?? "");
  const [info, setInfo] = useState<any>(null);
  const [err, setErr] = useState("");
  const parsed = code.trim().split("/").pop() ?? "";
  useEffect(() => { setInfo(null); setErr(""); if (parsed.length >= 2) api(`/invites/${parsed}`).then(setInfo).catch(() => {}); }, [parsed]);
  const join = async () => {
    try { const g = await api(`/invites/${parsed}`, { method: "POST", body: {} }); await useStore.getState().loadGuilds(); close(); useStore.getState().select(g.id); }
    catch (e: any) { setErr(e.message); }
  };
  return (
    <Modal title="Einem Server beitreten" footer={<Btn onClick={join} disabled={!parsed}>Beitreten</Btn>}>
      <Input label="Einladungslink oder Code" value={code} onChange={(e: any) => setCode(e.target.value)} placeholder="https://…/invite/abc123" autoFocus />
      {info && (
        <div className="rounded-lg overflow-hidden bg-bg-0" style={info.splash_url ? { background: `linear-gradient(#0008, #000c), url(${info.splash_url}) center/cover` } : undefined}>
          {info.banner_url && !info.splash_url && <div className="h-20" style={{ background: `url(${info.banner_url}) center/cover` }} />}
          <div className={`flex items-center gap-3 p-3 ${info.splash_url ? "py-8" : ""}`}>
            <Avatar user={{ display_name: info.name, avatar_url: info.icon_url }} size={48} />
            <div className="min-w-0">
              <div className="font-semibold text-fg-strong flex items-center gap-1">{info.name}{info.tag && <GuildTag tag={{ tag: info.tag, badge: info.tag_badge }} />}</div>
              <div className="text-xs text-fg-muted">{info.members} Mitglieder</div>
              {info.description && <div className="text-xs mt-1 line-clamp-2">{info.description}</div>}
            </div>
          </div>
        </div>
      )}
      {err && <div className="text-danger text-sm mt-2">{err}</div>}
    </Modal>
  );
}

function Invite({ guild }: { guild: any }) {
  const [link, setLink] = useState("");
  const [opts, setOpts] = useState({ expiresHours: 168, maxUses: 0 });
  const make = async () => {
    const r = await api(`/guilds/${guild.id}/invites`, { body: { expiresHours: opts.expiresHours || undefined, maxUses: opts.maxUses || undefined } });
    setLink(`${location.origin}/invite/${r.code}`);
  };
  useEffect(() => { make(); }, []);
  return (
    <Modal title={`Freunde auf ${guild.name} einladen`}>
      <div className="flex bg-bg-0 rounded p-1 mb-3"><input readOnly value={link} className="flex-1 bg-transparent px-2 outline-none" />
        <Btn onClick={() => { navigator.clipboard.writeText(link); toast("Kopiert!"); }} className="flex items-center gap-1"><Copy size={14} />Kopieren</Btn></div>
      <div className="flex gap-2 text-sm">
        <select value={opts.expiresHours} onChange={(e) => setOpts({ ...opts, expiresHours: Number(e.target.value) })} className="bg-bg-0 rounded px-2 py-1"><option value={1}>1 Stunde</option><option value={24}>1 Tag</option><option value={168}>7 Tage</option><option value={0}>Nie</option></select>
        <select value={opts.maxUses} onChange={(e) => setOpts({ ...opts, maxUses: Number(e.target.value) })} className="bg-bg-0 rounded px-2 py-1"><option value={0}>unbegrenzt</option><option value={1}>1 Nutzung</option><option value={5}>5</option><option value={25}>25</option></select>
        <Btn kind="secondary" onClick={make}>Neuen Link</Btn>
      </div>
      {guild.vanity && <div className="text-xs text-fg-muted mt-3">Vanity-URL: {location.origin}/invite/{guild.vanity}</div>}
    </Modal>
  );
}

const TYPES: [string, any, string, string][] = [
  ["text", Hash, "Text", "Nachrichten, Bilder, GIFs, Emojis, Meinungen"],
  ["voice", Volume2, "Sprache", "Gemeinsam abhängen: Sprache, Video, Bildschirm"],
  ["claude", Sparkles, "Claude", "Jede Nachricht geht an Claude, der im Workspace mitarbeitet"],
  ["database", Database, "Datenbank", "Tabellen wie CRM, Aufgaben, Bestellungen (Tabelle, Kanban, Kalender)"],
  ["docs", FileText, "Wiki / Docs", "Seiten in Markdown für Wissen und Projektstand"],
  ["files", HardDrive, "Datenträger", "Dateiablage mit Ordnern und Versionen (bis 50 GB pro Datei)"],
  ["forum", MessagesSquare, "Forum", "Organisierte Beiträge mit Threads und Tags"],
  ["announcement", Megaphone, "Ankündigung", "Wichtige Updates, nur Moderatoren posten"],
  ["stage", Mic2, "Bühne", "Events mit Sprechern und Publikum"],
  ["category", Hash, "Kategorie", "Kanäle gruppieren"],
];
function CreateChannel({ guild, parentId }: { guild: any; parentId?: string }) {
  const [type, setType] = useState("text");
  const [name, setName] = useState("");
  const [priv, setPriv] = useState(false);
  const create = async () => {
    try {
      const r = await api(`/guilds/${guild.id}/channels`, { body: { name, type, parentId: type === "category" ? null : parentId ?? null, private: priv } });
      await useStore.getState().reloadGuild(guild.id); close(); if (type !== "category") useStore.getState().select(guild.id, r.id);
    } catch (e: any) { toast(e.message); }
  };
  return (
    <Modal title="Kanal erstellen" footer={<Btn onClick={create} disabled={!name}>Kanal erstellen</Btn>}>
      <div className="text-xs font-bold uppercase text-fg-muted mb-2">Kanaltyp</div>
      <div className="space-y-1 mb-4 max-h-72 overflow-y-auto">
        {TYPES.map(([k, I, l, d]) => (
          <button key={k} onClick={() => setType(k)} className={`w-full flex items-center gap-3 p-2.5 rounded text-left ${type === k ? "bg-bg-active" : "bg-bg-0/40 hover:bg-bg-hover"}`}>
            <I size={22} className={k === "claude" ? "text-claude" : ""} /><div><div className="font-medium">{l}</div><div className="text-xs text-fg-muted">{d}</div></div>
          </button>
        ))}
      </div>
      <Input label="Name" value={name} onChange={(e: any) => setName(e.target.value)} placeholder="neuer-kanal" />
      <Toggle checked={priv} onChange={setPriv} label="Privater Kanal (nur du und Admins sehen ihn zunächst)" />
    </Modal>
  );
}

function GuildProfile({ guild }: { guild: any }) {
  const { me, members } = useStore();
  const m = (members[guild.id] ?? []).find((x: any) => x.id === me.id);
  const [nick, setNick] = useState(m?.nick ?? "");
  const [bio, setBio] = useState(m?.guild_bio ?? "");
  const [av, setAv] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const save = async () => {
    const body: any = { nick: nick || null, guildBio: bio || null };
    if (av) body.guildAvatarUrl = await uploadAsset(av);
    if (banner) body.guildBannerUrl = await uploadAsset(banner);
    await api(`/guilds/${guild.id}/members/${me.id}`, { method: "PATCH", body }); await useStore.getState().loadMembers?.(guild.id); close(); toast("Server-Profil gespeichert");
  };
  const reset = async () => { await api(`/guilds/${guild.id}/members/${me.id}`, { method: "PATCH", body: { nick: null, guildAvatarUrl: null, guildBannerUrl: null, guildBio: null } }); close(); toast("Server-Profil zurückgesetzt"); };
  return (
    <Modal title="Server-Profil" footer={<><Btn kind="ghost" onClick={reset}>Zurücksetzen</Btn><Btn onClick={save}>Speichern</Btn></>}>
      <p className="text-sm text-fg-muted mb-3">Spitzname, Avatar, Banner und „Über mich“ nur auf <b>{guild.name}</b>.</p>
      <Input label="Spitzname" value={nick} onChange={(e: any) => setNick(e.target.value)} placeholder={me.display_name} maxLength={32} />
      <Textarea label="Über mich (nur hier)" rows={3} maxLength={190} value={bio} onChange={(e: any) => setBio(e.target.value)} placeholder={me.bio} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm cursor-pointer"><span className="text-xs font-bold uppercase text-fg-muted">Server-Avatar (GIF möglich)</span><input type="file" accept="image/*" className="block mt-1 text-xs" onChange={(e) => setAv(e.target.files?.[0] ?? null)} /></label>
        <label className="block text-sm cursor-pointer"><span className="text-xs font-bold uppercase text-fg-muted">Server-Banner</span><input type="file" accept="image/*" className="block mt-1 text-xs" onChange={(e) => setBanner(e.target.files?.[0] ?? null)} /></label>
      </div>
    </Modal>
  );
}

function LeaveGuild({ guild }: { guild: any }) {
  const { me } = useStore();
  const owner = guild.owner_id === me.id;
  const go = async () => {
    if (owner) await api(`/guilds/${guild.id}`, { method: "DELETE" }); else await api(`/guilds/${guild.id}/members/${me.id}`, { method: "DELETE" });
    await useStore.getState().loadGuilds(); close(); useStore.getState().select(null, null);
  };
  return (
    <Modal title={owner ? `„${guild.name}“ löschen` : `„${guild.name}“ verlassen`} footer={<><Btn kind="ghost" onClick={close}>Abbrechen</Btn><Btn kind="danger" onClick={go}>{owner ? "Server löschen" : "Verlassen"}</Btn></>}>
      <p className="text-fg-muted">{owner ? "Du bist Besitzer. Der Server wird mit allen Nachrichten, Dateien und Tabellen dauerhaft gelöscht." : "Bist du sicher? Du kannst nur mit einer neuen Einladung zurückkehren."}</p>
    </Modal>
  );
}

function Profile({ userId }: { userId: string }) {
  const [u, setU] = useState<any>(null);
  const { me, guildId, members, loadDms, select } = useStore();
  useEffect(() => { api(`/users/${userId}`).then(setU); }, [userId]);
  if (!u) return null;
  const member = (members[guildId ?? ""] ?? []).find((m: any) => m.id === userId);
  const guild = useStore.getState().guilds.find((g) => g.id === guildId);
  const roles = (guild?.roles.filter((r) => member?.role_ids?.includes(r.id) && !r.is_everyone) ?? []).sort((a, b) => b.position - a.position);
  const topRole = roles.find((r) => r.color !== "#99aab5");
  const theme = u.profile_theme ?? {};
  const banner = member?.guild_banner_url ?? u.banner_url;
  const bio = member?.guild_bio || u.bio;
  const dm = async () => { const r = await api("/dms", { body: { userIds: [userId] } }); await loadDms(); close(); select(null, r.id); };
  const badges: [string, string][] = [];
  if (!u.is_bot) badges.push(["💎", `Nexus Premium seit ${new Date(u.created_at).toLocaleDateString("de-DE", { month: "short", year: "numeric" })}`]);
  if (guild && guild.owner_id === userId) badges.push(["👑", "Server-Besitzer"]);
  if (u.is_bot) badges.push(["🤖", "KI-Mitarbeiter"]);
  if (Date.now() - new Date(u.created_at).getTime() > 365 * 864e5) badges.push(["🎂", "Seit über einem Jahr dabei"]);
  if (u.guild_tag) badges.push([u.guild_tag.badge ?? "🏷️", `Trägt den Tag von ${u.guild_tag.name}`]);
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="relative w-[440px] rounded-xl overflow-hidden shadow-2xl" style={{ background: theme.primary ? `linear-gradient(${theme.primary}, ${theme.secondary ?? theme.primary})` : "var(--bg-1)", padding: theme.primary ? 4 : 0 }}>
        <ProfileEffect effect={u.profile_effect} />
        <div className="rounded-lg overflow-hidden" style={{ background: "var(--bg-1)" }}>
          <div className="h-28" style={{ background: banner ? `url(${banner}) center/cover` : u.accent_color }} />
          <div className="px-4 -mt-10 flex items-end justify-between">
            <div className="inline-block rounded-full border-[6px]" style={{ borderColor: "var(--bg-1)" }}><Avatar user={{ ...u, avatar_url: member?.guild_avatar_url ?? u.avatar_url }} size={80} status={u.is_bot ? "online" : u.status} /></div>
            <div className="flex gap-1 bg-bg-0/60 rounded-lg px-1.5 py-1 mb-1">{badges.map(([i, t]) => <span key={t} title={t} className="text-base cursor-default">{i}</span>)}</div>
          </div>
          <div className="p-4 pt-2">
            <div className="text-xl font-bold text-fg-strong flex items-center gap-2 flex-wrap">
              <DisplayName user={u} role={topRole} nick={member?.nick} />
              <GuildTag tag={u.guild_tag} />
              {u.is_bot && <span className="text-xs bg-claude text-white rounded px-1">KI</span>}
            </div>
            <div className="text-fg-muted text-sm">{u.username}{u.pronouns && <> · {u.pronouns}</>}</div>
            {(u.custom_status || u.status_emoji) && <div className="text-sm mt-1">{u.status_emoji && <span className="mr-1">{u.status_emoji}</span>}{u.custom_status}</div>}
            <div className="bg-bg-0/50 rounded-lg p-3 mt-3 text-sm space-y-3">
              {bio && <div><div className="text-xs font-bold uppercase mb-1">Über mich</div><div className="whitespace-pre-wrap">{bio}</div></div>}
              <div className="flex gap-6">
                <div><div className="text-xs font-bold uppercase mb-1">Nexus-Mitglied seit</div>{new Date(u.created_at).toLocaleDateString("de-DE")}</div>
                {member?.joined_at && <div><div className="text-xs font-bold uppercase mb-1">Auf dem Server seit</div>{new Date(member.joined_at).toLocaleDateString("de-DE")}</div>}
              </div>
              {roles.length > 0 && <div><div className="text-xs font-bold uppercase mb-1">Rollen</div><div className="flex flex-wrap gap-1">{roles.map((r) => (
                <span key={r.id} className="text-xs bg-bg-1 rounded px-2 py-0.5 flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: r.style === "holographic" ? "linear-gradient(90deg,#a9c9ff,#ffbbec,#c2ffd8)" : r.style === "gradient" && r.color2 ? `linear-gradient(90deg,${r.color},${r.color2})` : r.color }} />
                  <RoleIcon icon={r.icon} size={12} />{r.name}
                </span>))}</div></div>}
            </div>
            {userId !== me.id ? <div className="flex gap-2 mt-3"><Btn className="flex-1" onClick={dm}>Nachricht senden</Btn>
              {!u.is_bot && <Btn kind="secondary" onClick={() => api("/relationships", { body: { userId } }).then(() => toast("Anfrage gesendet"))}>Freund hinzufügen</Btn>}</div>
              : <Btn className="w-full mt-3" onClick={() => useStore.getState().openModal("userSettings")}>Profil bearbeiten</Btn>}
          </div>
        </div>
      </div>
    </div>
  );
}

function NewDm() {
  const { relationships, loadDms, select } = useStore();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<any[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  useEffect(() => { if (q.length >= 1) api(`/users?q=${encodeURIComponent(q)}`).then(setFound); else setFound([]); }, [q]);
  const friends = relationships.filter((r) => r.state === "friend");
  const list = q ? found : friends;
  const go = async () => { const r = await api("/dms", { body: { userIds: sel } }); await loadDms(); close(); select(null, r.id); };
  return (
    <Modal title="Direktnachricht / Gruppe" footer={<Btn onClick={go} disabled={!sel.length}>{sel.length > 1 ? "Gruppen-DM erstellen" : "DM öffnen"}</Btn>}>
      <Input value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Benutzername suchen" autoFocus />
      <div className="max-h-72 overflow-y-auto">
        {list.map((u: any) => (
          <label key={u.id} className="flex items-center gap-3 p-2 rounded hover:bg-bg-hover cursor-pointer">
            <Avatar user={u} size={32} /><span className="flex-1">{u.display_name} <span className="text-fg-muted text-sm">{u.username}</span></span>
            <input type="checkbox" checked={sel.includes(u.id)} onChange={(e) => setSel(e.target.checked ? [...sel, u.id] : sel.filter((x) => x !== u.id))} />
          </label>
        ))}
      </div>
    </Modal>
  );
}

function ScreenShare() {
  const [q, setQ] = useState<"720p30" | "1080p60" | "4k60">("1080p60");
  return (
    <Modal title="Bildschirm teilen" footer={<Btn onClick={() => { close(); toggleScreen(q).catch((e) => toast(e.message)); }}>Live gehen</Btn>}>
      <div className="text-xs font-bold uppercase text-fg-muted mb-2">Streamqualität (Premium für alle)</div>
      <div className="grid grid-cols-3 gap-2">
        {[["720p30", "720p · 30 FPS"], ["1080p60", "1080p · 60 FPS"], ["4k60", "4K · 60 FPS"]].map(([k, l]) => (
          <button key={k} onClick={() => setQ(k as any)} className={`p-3 rounded border-2 ${q === k ? "border-brand bg-brand/10" : "border-bg-active"}`}>{l}</button>
        ))}
      </div>
      <p className="text-xs text-fg-muted mt-3">Der Browser fragt gleich, welches Fenster oder welchen Bildschirm du teilen willst. Ton wird mitgeteilt, wenn der Browser das unterstützt.</p>
    </Modal>
  );
}

function Poll({ channel }: { channel: any }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const go = async () => { await api(`/channels/${channel.id}/messages`, { body: { content: "", poll: { question: q, options: opts.filter(Boolean), multi } } }); close(); };
  return (
    <Modal title="Umfrage erstellen" footer={<Btn onClick={go} disabled={!q || opts.filter(Boolean).length < 2}>Posten</Btn>}>
      <Input label="Frage" value={q} onChange={(e: any) => setQ(e.target.value)} autoFocus />
      {opts.map((o, i) => <Input key={i} label={i === 0 ? "Antworten" : undefined} value={o} placeholder={`Antwort ${i + 1}`} onChange={(e: any) => { const n = [...opts]; n[i] = e.target.value; if (i === opts.length - 1 && n.length < 10) n.push(""); setOpts(n); }} />)}
      <Toggle checked={multi} onChange={setMulti} label="Mehrere Antworten erlauben" />
    </Modal>
  );
}

function Threads({ channel, openThread }: { channel: any; openThread: any }) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { api(`/channels/${channel.id}/threads`).then(setList); }, []);
  return (
    <Modal title="Threads">
      {list.map((t) => <div key={t.id} onClick={() => { close(); openThread({ ...t, permissions: channel.permissions }); }} className="p-2 rounded hover:bg-bg-hover cursor-pointer"><div className="font-medium">{t.name}</div><div className="text-xs text-fg-muted">{t.message_count} Nachrichten · {fmtTime(t.created_at)}</div></div>)}
      {!list.length && <div className="text-fg-muted text-sm">Noch keine Threads. Fahre über eine Nachricht und klicke auf das Thread-Symbol.</div>}
    </Modal>
  );
}

function DownloadApp() {
  const [d, setD] = useState<{ files: { name: string; platform: string; size: number; url: string }[]; releaseUrl: string | null } | null>(null);
  useEffect(() => { api("/downloads").then(setD).catch(() => setD({ files: [], releaseUrl: null })); }, []);
  const ua = navigator.userAgent;
  const mine = /Windows/.test(ua) ? "windows" : /Mac/.test(ua) ? "mac" : "linux";
  const PLAT: [string, any, string][] = [["windows", Monitor, "Windows"], ["mac", Apple, "macOS"], ["linux", Terminal, "Linux"]];
  return (
    <Modal title="Nexus als App">
      <p className="text-sm text-fg-muted mb-4">Die Desktop-App bietet globales Push-to-Talk (auch im Hintergrund), Tray-Icon, Autostart, eine Fenster-Auswahl beim Bildschirm teilen und native Benachrichtigungen.</p>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {PLAT.map(([key, I, label]) => {
          const f = d?.files.find((x) => x.platform === key);
          const href = f ? BASE + f.url : d?.releaseUrl ?? undefined;
          return (
            <a key={key} href={href} className={`bg-bg-0 rounded p-4 flex flex-col items-center gap-2 ${href ? "hover:bg-bg-hover" : "opacity-50 pointer-events-none"} ${key === mine ? "ring-2 ring-brand" : ""}`}>
              <I size={32} /><b>{label}</b>
              <span className="text-xs text-fg-muted text-center break-all">{f ? `${f.name} · ${fmtBytes(f.size)}` : href ? "GitHub-Releases" : "noch nicht hochgeladen"}</span>
            </a>
          );
        })}
      </div>
      {d && !d.files.length && !d.releaseUrl && <p className="text-xs text-fg-muted mb-3">Admin-Hinweis: Lege die Installer in den Ordner <code>data/downloads</code> auf dem Server (siehe deploy/README.md), dann erscheinen sie hier.</p>}
      <p className="text-sm text-fg-muted">Ohne Installation: In Chrome/Edge in der Adressleiste auf „App installieren“ klicken – Nexus ist auch eine installierbare Web-App.</p>
    </Modal>
  );
}
void Textarea;
