// Server-Einstellungen: Vollbild mit Glas-Seitenleiste (wie die Nutzer-Einstellungen).
import { t as tr } from "../i18n";
import { useEffect, useState } from "react";
import {
  Trash2, Play, Copy, Settings, BarChart3, Shield, Users, Smile, Volume2, Sparkles, Zap, Link2, ScrollText, Plus, Search, Upload, Check, Clock, Webhook, Plug, KeyRound, Server, ShieldAlert, Brain, CalendarClock, DatabaseBackup,
} from "lucide-react";
import { useStore, P, can } from "../store";
import { api, fmtTime } from "../api";
import { Button, IconButton, Input, Textarea, Switch, Avatar, Select, Badge, Segmented, EmptyState, toast, confirmDialog } from "./ui";
import { uploadAsset } from "./Modals";
import Insights from "./Insights";
import RolesPage from "../settings/RolesPage";
import { InvitesPage, AuditPage, ModerationPage, ClaudeMemoryPage, ClaudeSchedulesPage, OpsPage } from "../settings/AdminPages";
import { SettingsShell, PageHeader, Group, Row, Pad, Slider, DropZone, SaveBar, type SettingsItem, type SettingsSection } from "../settings/kit";
import { ImageCropper, type CropKind } from "../settings/ImageCropper";
import BackupPage from "../modules/backup/BackupPage";

type Tab = SettingsItem & { perm: number };
const TABS: { title: string; items: Tab[] }[] = [
  { title: tr("channelSettings.allgemein"), items: [
    { id: "overview", label: tr("guildSettings.uebersicht"), icon: Settings, color: "#8e8e93", perm: P.MANAGE_GUILD, keywords: "name icon banner beschreibung vanity tag splash audio bitrate" },
    { id: "insights", label: tr("guildSettings.statistiken"), icon: BarChart3, color: "#0a84ff", perm: P.MANAGE_GUILD, wide: true, keywords: "server-statistiken aktivität nachrichten effektivität claude kosten" },
    { id: "invites", label: tr("guildSettings.einladungen"), icon: Link2, color: "#32ade6", perm: P.MANAGE_GUILD, keywords: "einladungslink code limit ablauf nutzung" },
    { id: "ops", label: tr("guildSettings.betrieb"), icon: Server, color: "#636366", perm: P.ADMINISTRATOR, keywords: "docker datenbank backup sicherung update logs" },
    { id: "backup", label: tr("backup.nav"), icon: DatabaseBackup, color: "#30b956", perm: P.ADMINISTRATOR, keywords: "sicherung backup export import umzug wiederherstellen archiv nexus datei automatisch aufbewahrung server wechseln" },
  ] },
  { title: tr("guildSettings.mitglieder"), items: [
    { id: "roles", label: tr("guildSettings.rollen"), icon: Shield, color: "#ff9f0a", perm: P.MANAGE_ROLES, keywords: "berechtigungen rechte farbe admin hierarchie reihenfolge vorlagen", wide: true },
    { id: "members", label: tr("guildSettings.mitglieder"), icon: Users, color: "#30b956", perm: P.KICK_MEMBERS, keywords: "kicken bannen timeout rollen" },
    { id: "moderation", label: "Moderation", icon: ShieldAlert, color: "#ff3b30", perm: P.MANAGE_GUILD, keywords: "auto-mod automod wörter links spam erwähnungen filter" },
    { id: "audit", label: tr("guildSettings.audit_log"), icon: ScrollText, color: "#636366", perm: P.MANAGE_GUILD, keywords: "protokoll verlauf änderungen export csv filter" },
  ] },
  { title: tr("guildSettings.inhalte"), items: [
    { id: "emojis", label: tr("guildSettings.emojis_sticker"), icon: Smile, color: "#ffcc00", perm: P.MANAGE_EMOJIS, keywords: "emoji sticker hochladen" },
    { id: "sounds", label: "Soundboard", icon: Volume2, color: "#ff2d55", perm: P.MANAGE_EMOJIS, keywords: "sound töne" },
  ] },
  { title: tr("guildSettings.claude_automatisierung"), items: [
    { id: "claude", label: tr("guildSettings.claude_konnektoren"), icon: Sparkles, color: "#d97757", perm: P.MANAGE_CONNECTORS, keywords: "api key anthropic mcp webhook werkzeuge" },
    { id: "claude-memory", label: tr("guildSettings.gedaechtnis_anweisungen"), icon: Brain, color: "#d97757", perm: P.MANAGE_GUILD, keywords: "claude gedächtnis memory anweisungen instruktionen notizen kanal" },
    { id: "claude-schedules", label: tr("guildSettings.geplante_aufgaben"), icon: CalendarClock, color: "#af52de", perm: P.USE_CLAUDE, keywords: "claude zeitplan montag wöchentlich nutzung limits tokens" },
    { id: "automations", label: tr("guildSettings.automationen"), icon: Zap, color: "#af52de", perm: P.MANAGE_CONNECTORS, keywords: "zeitplan täglich webhook auslöser" },
  ] },
];
const ALL = TABS.flatMap((t) => t.items);

export default function GuildSettings({ guild: initial, tab: initialTab }: { guild: any; tab?: string }) {
  const guild = useStore((s) => s.guilds.find((g) => g.id === initial.id)) ?? initial;
  const sections: SettingsSection[] = TABS.map((t) => ({ title: t.title, items: t.items.filter((i) => can(guild.permissions, i.perm)) })).filter((s) => s.items.length);
  const allowed = sections.flatMap((s) => s.items);
  const [tab, setTab] = useState(initialTab && allowed.some((i) => i.id === initialTab) ? initialTab : allowed[0]?.id ?? "overview");
  const item = ALL.find((i) => i.id === tab)!;
  return (
    <SettingsShell ariaLabel={`Server-Einstellungen: ${guild.name}`} sections={sections} active={tab} onSelect={setTab} onClose={() => useStore.getState().openModal("")}
      header={
        <div className="flex items-center gap-3 px-0.5">
          <div className="rounded-[12px] overflow-hidden shrink-0"><Avatar user={{ display_name: guild.name, avatar_url: guild.icon_url }} size={40} /></div>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-fg-strong truncate">{guild.name}</div>
            <div className="text-[12px] text-fg-muted truncate">{tr("guildSettings.server_einstellungen")}</div>
          </div>
        </div>
      }>
      {tab === "overview" && <Overview guild={guild} item={item} />}
      {tab === "insights" && <Insights guild={guild} item={item} />}
      {tab === "roles" && <RolesPage guild={guild} item={item} />}
      {tab === "members" && <Members guild={guild} item={item} />}
      {tab === "emojis" && <Emojis guild={guild} item={item} />}
      {tab === "sounds" && <Sounds guild={guild} item={item} />}
      {tab === "claude" && <ClaudeTab guild={guild} item={item} />}
      {tab === "automations" && <Automations guild={guild} item={item} />}
      {tab === "invites" && <InvitesPage guild={guild} item={item} />}
      {tab === "audit" && <AuditPage guild={guild} item={item} />}
      {tab === "moderation" && <ModerationPage guild={guild} item={item} />}
      {tab === "claude-memory" && <ClaudeMemoryPage guild={guild} item={item} />}
      {tab === "claude-schedules" && <ClaudeSchedulesPage guild={guild} item={item} />}
      {tab === "ops" && <OpsPage guild={guild} item={item} />}
      {tab === "backup" && <BackupPage guild={guild} item={item} />}
    </SettingsShell>
  );
}

type Img = { file: File; url: string } | null;

function Overview({ guild, item }: { guild: any; item: SettingsItem }) {
  const fromGuild = (g: any) => ({ name: g.name, description: g.description ?? "", vanity: g.vanity ?? "", tag: g.tag ?? "", tagBadge: g.tag_badge ?? "", audioBitrate: g.audio_bitrate ?? 384000 });
  const [base, setBase] = useState(() => fromGuild(guild));
  const [f, setF] = useState(base);
  const [icon, setIcon] = useState<Img>(null);
  const [banner, setBanner] = useState<Img>(null);
  const [splash, setSplash] = useState<Img>(null);
  const [crop, setCrop] = useState<{ file: File; kind: CropKind } | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(base) || !!icon || !!banner || !!splash;
  const gKey = JSON.stringify(fromGuild(guild));
  useEffect(() => { if (!dirty) { const d = fromGuild(guild); setBase(d); setF(d); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [gKey]);
  const pick = (file: File, kind: CropKind | "splash") => {
    const v = { file, url: URL.createObjectURL(file) };
    if (kind === "splash") return setSplash(v);
    if (file.type === "image/gif") return kind === "avatar" ? setIcon(v) : setBanner(v);
    setCrop({ file, kind });
  };
  const reset = () => { const d = fromGuild(guild); setBase(d); setF(d); setIcon(null); setBanner(null); setSplash(null); };
  const save = async () => {
    if (f.tag && !/^[A-Za-z0-9]{2,4}$/.test(f.tag)) return toast(tr("guildSettings.server_tag_2_4_buchstaben"), { kind: "error" });
    if (!f.name.trim()) return toast(tr("guildSettings.der_server_braucht_einen_namen"), { kind: "error" });
    setBusy(true);
    try {
      const body: any = { name: f.name.trim(), description: f.description, vanity: f.vanity || null, tag: f.tag || null, tagBadge: f.tagBadge || null, audioBitrate: f.audioBitrate };
      if (icon) body.iconUrl = await uploadAsset(icon.file);
      if (banner) body.bannerUrl = await uploadAsset(banner.file);
      if (splash) body.splashUrl = await uploadAsset(splash.file);
      await api(`/guilds/${guild.id}`, { method: "PATCH", body });
      setBase(f); setIcon(null); setBanner(null); setSplash(null);
      await useStore.getState().reloadGuild(guild.id);
      toast(tr("chatChatPanel.gespeichert"), { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };
  const iconUrl = icon?.url ?? guild.icon_url, bannerUrl = banner?.url ?? guild.banner_url, splashUrl = splash?.url ?? guild.splash_url;
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.uebersicht")} description={tr("guildSettings.name_bilder_und_auftritt_deines")} />
      <section className="surface overflow-hidden mb-7">
        <DropZone label={tr("guildSettings.banner_hochladen")} hint={tr("guildSettings.breites_bild_ideal_1500_500")} className="h-36 [&>button]:!rounded-none" preview={bannerUrl}
          style={bannerUrl ? undefined : { background: "linear-gradient(135deg, color-mix(in oklab, var(--brand) 70%, #000), color-mix(in oklab, var(--brand) 30%, #000))" }}
          onFile={(fl) => pick(fl, "banner")} />
        <div className="px-5 pb-5 flex gap-5 items-start">
          <div className="relative -mt-10 shrink-0 rounded-full p-1" style={{ background: "var(--glass-strong)" }}>
            <DropZone label={tr("guildSettings.icon_aendern")} shape="circle" className="w-[88px] h-[88px]" preview={iconUrl} onFile={(fl) => pick(fl, "avatar")}>
              <Avatar user={{ display_name: f.name || "?", avatar_url: null }} size={88} />
            </DropZone>
          </div>
          <div className="flex-1 pt-4 min-w-0">
            <Input label={tr("guildSettings.servername")} hint={`${f.name.length}/100`} maxLength={100} value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} />
            <Textarea label={tr("guildSettings.beschreibung")} rows={2} value={f.description} onChange={(e: any) => setF({ ...f, description: e.target.value })} placeholder="Worum geht es hier?" />
          </div>
        </div>
      </section>

      <Group title={tr("guildSettings.einladungen")} flush>
        <Row label={tr("guildSettings.vanity_url")} description={f.vanity ? `${location.origin}/invite/${f.vanity}` : tr("guildSettings.einladung_ueber_einen_eigenen_namen")}>
          <Input value={f.vanity} onChange={(e: any) => setF({ ...f, vanity: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} placeholder="mein-team" aria-label={tr("guildSettings.vanity_url")} wrapClassName="!mb-0 w-48" />
        </Row>
        <div className="divider-x p-4 grid gap-4 @xl:grid-cols-[minmax(0,1fr)_260px] items-start">
          <div>
            <div className="text-[13.5px] text-fg-strong font-medium">{tr("guildSettings.einladungs_hintergrund")}</div>
            <div className="text-[12.5px] text-fg-muted mt-0.5 mb-3">{tr("guildSettings.wird_beim_oeffnen_eines_einladungslinks")}</div>
            <DropZone label={tr("guildSettings.hintergrund_waehlen")} hint={tr("guildSettings.querformat")} className="w-full h-24" preview={splashUrl} onFile={(fl) => pick(fl, "splash")} />
          </div>
          <div>
            <div className="text-[11.5px] font-medium text-fg-subtle mb-1.5">{tr("commandPalette.vorschau")}</div>
            <div className="rounded-[14px] overflow-hidden relative h-[150px] flex items-center justify-center p-3" style={{ background: splashUrl ? `center/cover url("${splashUrl}")` : "linear-gradient(135deg, color-mix(in oklab, var(--brand) 60%, #000), #111)" }}>
              <div className="glass-strong rounded-xl px-3 py-2.5 w-full flex items-center gap-2.5">
                <div className="rounded-[10px] overflow-hidden shrink-0"><Avatar user={{ display_name: f.name || "?", avatar_url: iconUrl }} size={34} /></div>
                <div className="min-w-0 flex-1"><div className="text-[13px] font-semibold text-fg-strong truncate">{f.name || "Server"}</div><div className="text-[11px] text-fg-muted truncate">{f.description || tr("guildSettings.du_wurdest_eingeladen")}</div></div>
                <span className="h-7 px-2.5 rounded-lg bg-ok text-white text-[12px] font-semibold flex items-center">{tr("guildSettings.beitreten")}</span>
              </div>
            </div>
          </div>
        </div>
      </Group>

      <Group title={tr("guildSettings.server_tag")} description={tr("guildSettings.mitglieder_koennen_den_tag_neben")}>
        <Row label={tr("guildSettings.tag")} description={tr("guildSettings.2_4_buchstaben_oder_ziffern")}>
          <Input value={f.tagBadge} maxLength={8} onChange={(e: any) => setF({ ...f, tagBadge: e.target.value })} placeholder="⚡" aria-label="Symbol" wrapClassName="!mb-0 w-16" className="text-center" />
          <Input value={f.tag} maxLength={4} onChange={(e: any) => setF({ ...f, tag: e.target.value.toUpperCase() })} placeholder="NXS" aria-label="Tag (2–4)" wrapClassName="!mb-0 w-24" className="font-semibold tracking-wider" />
          {f.tag && <span className="inline-flex items-center gap-0.5 h-6 px-2 rounded-md bg-bg-active text-[12px] font-bold text-fg-strong">{f.tagBadge}{f.tag}</span>}
        </Row>
      </Group>

      <Group title={tr("guildSettings.sprachkanaele")}>
        <Row label={tr("guildSettings.audioqualitaet")} description={tr("guildSettings.64_kbps_spart_daten_384")}>
          <Slider label={tr("guildSettings.audioqualitaet")} value={f.audioBitrate} min={64000} max={512000} step={32000} width={260} format={(v) => `${Math.round(v / 1000)} kbps`} onChange={(v) => setF({ ...f, audioBitrate: v })} />
        </Row>
      </Group>
      <SaveBar dirty={dirty} busy={busy} onSave={save} onReset={reset} />
      {crop && <ImageCropper file={crop.file} kind={crop.kind} onCancel={() => setCrop(null)}
        onDone={(file) => { const v = { file, url: URL.createObjectURL(file) }; crop.kind === "avatar" ? setIcon(v) : setBanner(v); setCrop(null); }} />}
    </div>
  );
}

const roleDot = (r: any) => (r.style === "gradient" && r.color2 ? `linear-gradient(135deg, ${r.color}, ${r.color2})` : r.style === "holographic" ? "linear-gradient(135deg,#a9c9ff,#ffbbec,#fff5a5)" : r.color);

function Members({ guild, item }: { guild: any; item: SettingsItem }) {
  const { members, loadMembers } = useStore();
  const ms = members[guild.id] ?? [];
  const [q, setQ] = useState("");
  useEffect(() => { loadMembers(guild.id); }, []);
  const setRoles = (uid: string, roleIds: string[]) => api(`/guilds/${guild.id}/members/${uid}`, { method: "PATCH", body: { roleIds } }).catch((e) => toast(e.message));
  const me = useStore((s) => s.me);
  const mine: string[] = ms.find((m: any) => m.id === me?.id)?.role_ids ?? [];
  const myTop = guild.owner_id === me?.id ? Infinity : Math.max(0, ...guild.roles.filter((r: any) => mine.includes(r.id)).map((r: any) => r.position));
  const sortedRoles = [...guild.roles].filter((r: any) => !r.is_everyone).sort((a: any, b: any) => b.position - a.position);
  const list = ms.filter((m: any) => `${m.nick ?? ""} ${m.display_name} ${m.username}`.toLowerCase().includes(q.toLowerCase()));
  const kick = async (m: any, ban: boolean) => {
    if (await confirmDialog({ title: `${m.display_name} ${ban ? "bannen" : "kicken"}?`, text: ban ? tr("guildSettings.die_person_wird_entfernt_und") : tr("guildSettings.die_person_wird_entfernt_kann"), confirm: ban ? tr("guildSettings.bannen") : tr("guildSettings.kicken"), danger: true }))
      api(`/guilds/${guild.id}/members/${m.id}${ban ? "?ban=1" : ""}`, { method: "DELETE" }).then(() => loadMembers(guild.id));
  };
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.mitglieder")} description={tr("guildSettings.length_v_auf_name_klicke", { length: ms.length, v: ms.length === 1 ? "Person" : tr("guildSettings.personen"), name: guild.name })} />
      <Input icon={<Search size={14} />} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder={tr("guildSettings.mitglieder_durchsuchen")} wrapClassName="mb-4" />
      <Group>
        {list.map((m: any) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar user={m} size={36} status={m.status} />
            <div className="w-40 min-w-0">
              <div className="text-[13.5px] font-medium text-fg-strong truncate flex items-center gap-1.5">{m.nick ?? m.display_name}{m.id === guild.owner_id && <span title={tr("callRoster.besitzer")}>👑</span>}{m.is_bot && <Badge tone="brand">{tr("chatMessageItem.ki")}</Badge>}</div>
              <div className="text-[12px] text-fg-muted truncate">{m.username}</div>
            </div>
            <div className="flex-1 flex flex-wrap gap-1">
              {sortedRoles.map((r: any) => {
                const has = m.role_ids?.includes(r.id);
                const locked = r.position >= myTop;
                return (
                  <button key={r.id} disabled={locked} title={locked ? tr("guildSettings.steht_auf_oder_ueber_deiner") : has ? `${r.name} entziehen` : `${r.name} vergeben`}
                    onClick={() => setRoles(m.id, has ? m.role_ids.filter((x: string) => x !== r.id) : [...(m.role_ids ?? []), r.id])}
                    className={`press inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11.5px] font-medium transition-opacity disabled:cursor-not-allowed ${has ? "text-fg-strong" : "text-fg-muted opacity-60 hover:opacity-100 disabled:hover:opacity-60"}`}
                    style={{ background: has ? `color-mix(in oklab, ${r.color} 22%, transparent)` : "transparent", boxShadow: has ? "none" : "inset 0 0 0 1px var(--separator)" }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: roleDot(r) }} />{r.name}{has && <Check size={11} />}
                  </button>
                );
              })}
            </div>
            {m.id !== guild.owner_id && !m.is_bot && (
              <div className="flex items-center gap-1 shrink-0">
                <select aria-label="Timeout" className="field !h-7 !py-0 !px-2 !w-auto !text-[12px]" defaultValue="" onChange={(e) => { const v = Number(e.target.value); if (e.target.value !== "" && !isNaN(v)) api(`/guilds/${guild.id}/members/${m.id}`, { method: "PATCH", body: { timeoutMinutes: v } }).then(() => toast(v ? tr("guildSettings.timeout_gesetzt") : tr("guildSettings.timeout_aufgehoben"))); e.target.value = ""; }}>
                  <option value="">Timeout …</option><option value={5}>{tr("guildSettings.5_min")}</option><option value={60}>{tr("guildSettings.1_std")}</option><option value={1440}>{tr("guildSettings.1_tag")}</option><option value={10080}>{tr("chatChatDialogs.1_woche")}</option><option value={0}>aufheben</option>
                </select>
                <Button size="sm" kind="ghost" className="!text-warn" onClick={() => kick(m, false)}>{tr("guildSettings.kicken")}</Button>
                <Button size="sm" kind="ghost" className="!text-danger" onClick={() => kick(m, true)}>{tr("guildSettings.bannen")}</Button>
              </div>
            )}
          </div>
        ))}
        {!list.length && <div className="px-4 py-8 text-center text-[13px] text-fg-muted">{q ? tr("guildSettings.niemand_passt_zu_q", { q }) : tr("guildSettings.lade_mitglieder")}</div>}
      </Group>
    </div>
  );
}

function Emojis({ guild, item }: { guild: any; item: SettingsItem }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"emoji" | "sticker">("emoji");
  const add = async (file: File) => {
    const n = name || file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 32);
    const url = await uploadAsset(file);
    await api(`/guilds/${guild.id}/emojis`, { body: { name: n, url, kind, animated: file.type === "image/gif" } }).then(() => toast(tr("guildSettings.hinzugefuegt"))).catch((e) => toast(e.message));
    setName("");
  };
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.emojis_sticker")} description={tr("guildSettings.eigene_und_animierte_emojis_sind")} />
      <Group title={tr("guildSettings.hochladen")}>
        <Row label="Name" description={tr("guildSettings.optional_sonst_wird_der_dateiname")}><Input value={name} onChange={(e: any) => setName(e.target.value)} placeholder="party_parrot" aria-label="Name (optional)" wrapClassName="!mb-0 w-48" /></Row>
        <Row label={tr("guildSettings.typ")}><Segmented size="sm" value={kind} onChange={setKind} options={[{ value: "emoji", label: "Emoji" }, { value: "sticker", label: tr("chatComposer.sticker") }]} /></Row>
        <Row label={tr("chatChatPanel.bild")} description={tr("guildSettings.png_gif_animiert_oder_webp")}>
          <label className="press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] text-[12.5px] font-medium cursor-pointer text-brand-fg bg-brand shadow-1"><Upload size={13} />{tr("guildSettings.hochladen")}<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
        </Row>
      </Group>
      <Group title={`Vorhanden (${guild.emojis.length})`} flush>
        {guild.emojis.length ? (
          <div className="grid grid-cols-3 @lg:grid-cols-6 gap-1.5 p-2.5">
            {guild.emojis.map((e: any) => (
              <div key={e.id} className="rounded-xl p-2.5 text-center group relative hover:bg-bg-hover transition-colors">
                <img src={e.url} alt="" className="w-12 h-12 mx-auto object-contain" />
                <div className="text-[12px] truncate mt-1 text-fg">:{e.name}:</div><div className="text-[10.5px] text-fg-subtle">{e.kind === "sticker" ? tr("chatComposer.sticker") : "Emoji"}</div>
                <IconButton label={tr("guildSettings.name_loeschen_2", { name: e.name })} size="sm" tone="danger" className="!absolute top-1 right-1 opacity-0 group-hover:opacity-100" onClick={() => api(`/guilds/${guild.id}/emojis/${e.id}`, { method: "DELETE" })}><Trash2 size={13} /></IconButton>
              </div>
            ))}
          </div>
        ) : <EmptyState icon={<Smile size={24} />} title={tr("guildSettings.noch_keine_eigenen_emojis")} text={tr("guildSettings.lade_oben_ein_bild_hoch")} />}
      </Group>
    </div>
  );
}

function Sounds({ guild, item }: { guild: any; item: SettingsItem }) {
  const [name, setName] = useState(""); const [emoji, setEmoji] = useState("🔊");
  const add = async (file: File) => { const url = await uploadAsset(file); await api(`/guilds/${guild.id}/sounds`, { body: { name: name || file.name.slice(0, 32), url, emoji } }).then(() => toast(tr("guildSettings.hinzugefuegt"))).catch((e) => toast(e.message)); setName(""); };
  return (
    <div>
      <PageHeader item={item} title="Soundboard" description={tr("guildSettings.kurze_sounds_die_mitglieder_in")} />
      <Group title={tr("guildSettings.sound_hinzufuegen")}>
        <Row label={tr("guildSettings.name_emoji")}>
          <Input value={emoji} onChange={(e: any) => setEmoji(e.target.value)} aria-label="Emoji" wrapClassName="!mb-0 w-14" className="text-center" />
          <Input value={name} onChange={(e: any) => setName(e.target.value)} aria-label="Name" placeholder={tr("guildSettings.applaus")} wrapClassName="!mb-0 w-44" />
        </Row>
        <Row label={tr("guildSettings.audiodatei")} description={tr("guildSettings.mp3_ogg_oder_wav_am")}>
          <label className="press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] text-[12.5px] font-medium cursor-pointer text-brand-fg bg-brand shadow-1"><Upload size={13} />{tr("guildSettings.sound_hochladen")}<input type="file" accept="audio/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
        </Row>
      </Group>
      <Group title={`Sounds (${guild.sounds.length})`} flush>
        {guild.sounds.length ? (
          <div className="grid grid-cols-2 @lg:grid-cols-4 gap-1.5 p-2.5">
            {guild.sounds.map((s: any) => (
              <button key={s.id} onClick={() => new Audio(s.url).play()} className="press rounded-xl p-3 flex items-center gap-2.5 bg-bg-3 hover:bg-bg-active text-left">
                <span className="text-[18px]">{s.emoji}</span><span className="flex-1 truncate text-[13px] text-fg-strong">{s.name}</span><Play size={12} className="text-fg-muted" fill="currentColor" />
              </button>
            ))}
          </div>
        ) : <EmptyState icon={<Volume2 size={24} />} title={tr("guildSettings.noch_keine_sounds")} text={tr("guildSettings.lade_oben_einen_kurzen_sound")} />}
      </Group>
    </div>
  );
}

function ClaudeTab({ guild, item }: { guild: any; item: SettingsItem }) {
  const [list, setList] = useState<any[]>([]);
  const [tools, setTools] = useState<any[]>([]);
  const [key, setKey] = useState(""); const [model, setModel] = useState("claude-opus-5-5");
  const [mcp, setMcp] = useState({ name: "", url: "", header: "", requireApproval: true });
  const [wh, setWh] = useState({ name: "", url: "", events: "message.create" });
  const load = async () => { setList(await api(`/guilds/${guild.id}/connectors`)); setTools(await api(`/guilds/${guild.id}/claude-tools`)); };
  useEffect(() => { load(); }, []);
  const anthropic = list.find((c) => c.kind === "anthropic");
  const add = async (body: any) => { try { const r = await api(`/guilds/${guild.id}/connectors`, { body }); toast(r.tools ? `Verbunden: ${r.tools.length} Werkzeuge` : tr("chatChatPanel.gespeichert")); load(); } catch (e: any) { toast(e.message); } };
  const kindIcon = (k: string) => (k === "anthropic" ? <KeyRound size={14} /> : k === "mcp" ? <Plug size={14} /> : <Webhook size={14} />);
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.claude_konnektoren")} description={<>Claude arbeitet als Mitglied in diesem Server: Erwähne <b className="text-fg">@Claude</b> {tr("guildSettings.in_einem_kanal_oder_schreib")}</>} />
      <Group>
        <Row label={tr("guildSettings.claude_in_diesem_server")} description={tr("guildSettings.ausgeschaltet_antwortet_claude_hier_nicht")}>
          <Switch checked={!!guild.claude_enabled} label={tr("guildSettings.claude_in_diesem_server_aktivieren")} onChange={(v) => api(`/guilds/${guild.id}`, { method: "PATCH", body: { claudeEnabled: v } })} />
        </Row>
      </Group>
      <Group title={tr("guildSettings.anthropic_api_key")} description={tr("guildSettings.erstelle_einen_key_unter_console")} flush>
        <Pad>
          {anthropic && <div className="flex items-center gap-2 text-[13px] mb-3"><Badge tone="ok"><Check size={11} />hinterlegt</Badge><span className="text-fg-muted">{tr("guildSettings.modell_model", { model: anthropic.config.model })}</span></div>}
          <div className="flex gap-2 items-start">
            <Input type="password" value={key} onChange={(e: any) => setKey(e.target.value)} placeholder="sk-ant-…" aria-label={tr("guildSettings.api_key")} wrapClassName="!mb-0 flex-1" />
            <select value={model} onChange={(e) => setModel(e.target.value)} aria-label={tr("guildSettings.modell")} className="field !w-auto"><option value="claude-opus-5-5">Claude Opus 5.5</option><option value="claude-sonnet-5-5">Claude Sonnet 5.5</option><option value="claude-haiku-5-5">Claude Haiku 5.5</option><option value="claude-fable-5-2">Claude Fable 5.2</option></select>
            <Button onClick={() => add({ kind: "anthropic", apiKey: key, model }).then(() => setKey(""))} disabled={key.length < 10}>{tr("chatMessageItem.speichern")}</Button>
          </div>
        </Pad>
      </Group>
      <Group title={tr("guildSettings.mcp_konnektor_hinzufuegen")} description={tr("guildSettings.jeder_remote_mcp_server_streamable")} flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-1 @lg:grid-cols-2 gap-x-3">
            <Input label="Name" value={mcp.name} onChange={(e: any) => setMcp({ ...mcp, name: e.target.value })} placeholder={tr("guildSettings.z_b_shopify")} />
            <Input label="URL" value={mcp.url} onChange={(e: any) => setMcp({ ...mcp, url: e.target.value })} placeholder="https://…/mcp" />
          </div>
          <Input label={tr("guildSettings.authorization_header")} hint="optional" type="password" value={mcp.header} onChange={(e: any) => setMcp({ ...mcp, header: e.target.value })} placeholder="Bearer xyz" />
        </Pad>
        <div className="divider-x"><Row label={tr("guildSettings.freigabe_noetig")} description={tr("guildSettings.jede_aktion_dieses_konnektors_braucht")}><Switch checked={mcp.requireApproval} label={tr("guildSettings.freigabe_noetig")} onChange={(v) => setMcp({ ...mcp, requireApproval: v })} /></Row></div>
        <div className="divider-x px-4 py-3 flex justify-end"><Button onClick={() => add({ kind: "mcp", name: mcp.name, url: mcp.url, headers: mcp.header ? { Authorization: mcp.header } : undefined, requireApproval: mcp.requireApproval })} disabled={!mcp.name || !mcp.url}>{tr("guildSettings.verbinden")}</Button></div>
      </Group>
      <Group title={tr("guildSettings.ausgehender_webhook")} description={tr("guildSettings.schickt_ereignisse_an_n8n_zapier")} flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-1 @lg:grid-cols-3 gap-x-3">
            <Input label="Name" value={wh.name} onChange={(e: any) => setWh({ ...wh, name: e.target.value })} />
            <Input label="URL" value={wh.url} onChange={(e: any) => setWh({ ...wh, url: e.target.value })} placeholder="https://…" />
            <Input label="Events" value={wh.events} onChange={(e: any) => setWh({ ...wh, events: e.target.value })} />
          </div>
        </Pad>
        <div className="divider-x px-4 py-3 flex justify-end"><Button onClick={() => add({ kind: "webhook_out", name: wh.name, url: wh.url, events: wh.events.split(",").map((s) => s.trim()) })} disabled={!wh.name || !wh.url}>{tr("guildSettings.hinzufuegen")}</Button></div>
      </Group>
      <Group title={`Verbunden (${list.length})`}>
        {list.map((c) => (
          <Row key={c.id} label={c.name} description={`${c.kind === "anthropic" ? tr("guildSettings.anthropic_api") : c.kind === "mcp" ? tr("guildSettings.mcp_server") : "Webhook"}${c.config.url ? ` · ${c.config.url}` : ""}`}
            icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted">{kindIcon(c.kind)}</span>}>
            <IconButton label={`${c.name} entfernen`} tone="danger" onClick={async () => { if (await confirmDialog({ title: `„${c.name}“ entfernen?`, confirm: tr("callRoster.entfernen"), danger: true })) api(`/guilds/${guild.id}/connectors/${c.id}`, { method: "DELETE" }).then(load); }}><Trash2 size={15} /></IconButton>
          </Row>
        ))}
        {!list.length && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">{tr("guildSettings.noch_nichts_verbunden")}</div>}
      </Group>
      <Group title={tr("guildSettings.werkzeuge_die_claude_hier_nutzen", { length: tools.length })} flush>
        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-1 p-2.5 text-[12px]">{tools.map((t) => <div key={t.name} className="rounded-lg px-2.5 py-1.5 bg-bg-0 flex items-center gap-2 min-w-0" title={t.description}><code className="truncate text-fg">{t.name}</code>{t.needsApproval && <Badge tone="warn" className="ml-auto">{tr("guildSettings.freigabe")}</Badge>}</div>)}</div>
      </Group>
    </div>
  );
}

function Automations({ guild, item }: { guild: any; item: SettingsItem }) {
  const [list, setList] = useState<any[] | null>(null);
  const chans = guild.channels.filter((c: any) => ["text", "claude", "announcement"].includes(c.type));
  const [f, setF] = useState({ name: "", channelId: chans.find((c: any) => c.type === "claude")?.id ?? chans[0]?.id, type: "daily", time: "08:00", minutes: 60, watch: chans[0]?.id, contains: "", prompt: "" });
  const load = async () => setList(await api(`/guilds/${guild.id}/automations`));
  useEffect(() => { load(); }, []);
  const trigger = f.type === "daily" ? { type: "daily", time: f.time } : f.type === "interval" ? { type: "interval", minutes: Number(f.minutes) } : f.type === "message" ? { type: "message", channelId: f.watch, contains: f.contains || undefined } : { type: "webhook" };
  const create = () => api(`/guilds/${guild.id}/automations`, { body: { name: f.name, channelId: f.channelId, prompt: f.prompt, trigger } }).then(() => { load(); setF({ ...f, name: "", prompt: "" }); toast(tr("guildSettings.automation_erstellt")); }).catch((e) => toast(e.message));
  return (
    <div>
      <PageHeader item={item} title={tr("guildSettings.automationen")} description={tr("guildSettings.claude_arbeitet_selbststaendig_zu_festen")} />
      <Group title={tr("guildSettings.neue_automation")} flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-1 @lg:grid-cols-2 gap-x-3">
            <Input label="Name" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder={tr("guildSettings.taeglicher_bericht")} />
            <Select label={tr("guildSettings.ergebnis_posten_in")} value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
            <Select label={tr("guildSettings.ausloeser")} value={f.type} onChange={(e: any) => setF({ ...f, type: e.target.value })}><option value="daily">{tr("guildSettings.taeglich_um")}</option><option value="interval">{tr("guildSettings.alle_x_minuten")}</option><option value="message">{tr("guildSettings.neue_nachricht_in_kanal")}</option><option value="webhook">{tr("guildSettings.webhook_externe_systeme")}</option></Select>
            {f.type === "daily" && <Input label={tr("guildSettings.uhrzeit_europe_berlin")} type="time" value={f.time} onChange={(e: any) => setF({ ...f, time: e.target.value })} />}
            {f.type === "interval" && <Input label={tr("guildSettings.minuten")} type="number" min={5} value={f.minutes} onChange={(e: any) => setF({ ...f, minutes: e.target.value })} />}
            {f.type === "message" && <><Select label={tr("guildSettings.kanal_beobachten")} value={f.watch} onChange={(e: any) => setF({ ...f, watch: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
              <Input label={tr("guildSettings.nur_wenn_text_enthaelt")} hint="optional" value={f.contains} onChange={(e: any) => setF({ ...f, contains: e.target.value })} /></>}
          </div>
          <Textarea label={tr("guildSettings.auftrag_an_claude")} rows={4} value={f.prompt} onChange={(e: any) => setF({ ...f, prompt: e.target.value })} placeholder={tr("guildSettings.fasse_die_offenen_aufgaben_zusammen")} />
        </Pad>
        <div className="divider-x px-4 py-3 flex justify-end"><Button icon={<Zap size={14} />} onClick={create} disabled={!f.name || !f.prompt}>{tr("guildSettings.automation_erstellen")}</Button></div>
      </Group>
      <Group title={`Aktiv (${list?.length ?? 0})`}>
        {list === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {list?.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">{tr("guildSettings.noch_keine_automationen_lege_oben")}</div>}
        {list?.map((a) => {
          const url = `${location.origin}/api/hooks/automation/${a.id}/${a.token}`;
          return (
            <div key={a.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, #af52de 18%, transparent)", color: "#af52de" }}>{a.trigger.type === "webhook" ? <Webhook size={14} /> : a.trigger.type === "message" ? <Zap size={14} /> : <Clock size={14} />}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-medium text-fg-strong truncate">{a.name}</div>
                  <div className="text-[12px] text-fg-muted">{a.trigger.type === "daily" ? tr("guildSettings.taeglich_time", { time: a.trigger.time }) : a.trigger.type === "interval" ? tr("guildSettings.alle_minutes_min", { minutes: a.trigger.minutes }) : a.trigger.type === "message" ? tr("guildSettings.bei_neuer_nachricht") : "per Webhook"} · zuletzt {a.last_run_at ? fmtTime(a.last_run_at) : "nie"}</div>
                </div>
                <IconButton label={tr("guildSettings.jetzt_ausfuehren")} size="sm" onClick={() => api(`/automations/${a.id}/run`, { body: {} }).then(() => toast(tr("guildSettings.gestartet")))}><Play size={14} /></IconButton>
                <IconButton label={tr("guildSettings.automation_loeschen")} size="sm" tone="danger" onClick={async () => { if (await confirmDialog({ title: tr("guildSettings.name_loeschen", { name: a.name }), confirm: tr("chatChatPanel.loeschen"), danger: true })) api(`/automations/${a.id}`, { method: "DELETE" }).then(load); }}><Trash2 size={14} /></IconButton>
                <Switch checked={a.enabled} label={`${a.name} aktiv`} onChange={(v) => api(`/automations/${a.id}`, { method: "PATCH", body: { enabled: v } }).then(load)} />
              </div>
              {a.trigger.type === "webhook" && <div className="flex gap-1.5 mt-2 items-center pl-11"><code className="flex-1 text-[11.5px] bg-bg-0 rounded-lg px-2.5 py-1.5 break-all font-mono">{url}</code><IconButton label={tr("guildSettings.webhook_url_kopieren")} size="sm" onClick={() => { navigator.clipboard.writeText(url); toast(tr("channelSettings.kopiert")); }}><Copy size={13} /></IconButton></div>}
              <div className="text-[12.5px] mt-1.5 whitespace-pre-wrap text-fg pl-11 line-clamp-3">{a.prompt}</div>
            </div>
          );
        })}
      </Group>
    </div>
  );
}
