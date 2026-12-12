// Server-Einstellungen: Vollbild mit Glas-Seitenleiste (wie die Nutzer-Einstellungen).
import { useEffect, useMemo, useState } from "react";
import {
  Trash2, Play, Copy, Settings, BarChart3, Shield, Users, Smile, Volume2, Sparkles, Zap, Link2, ScrollText, Plus, Search, Upload, Check, Clock, Webhook, Plug, KeyRound,
} from "lucide-react";
import { useStore, P, PERM_LABELS, can } from "../store";
import { api, fmtTime } from "../api";
import { Button, IconButton, Input, Textarea, Switch, Avatar, Select, Badge, Segmented, EmptyState, toast, confirmDialog } from "./ui";
import { uploadAsset } from "./Modals";
import { RoleIcon, roleColorProps } from "../premium";
import Insights from "./Insights";
import { SettingsShell, PageHeader, Group, Row, Pad, Slider, FilePick, ColorDot, type SettingsItem, type SettingsSection } from "../settings/kit";

type Tab = SettingsItem & { perm: number };
const TABS: { title: string; items: Tab[] }[] = [
  { title: "Allgemein", items: [
    { id: "overview", label: "Übersicht", icon: Settings, color: "#8e8e93", perm: P.MANAGE_GUILD, keywords: "name icon banner beschreibung vanity tag splash audio bitrate" },
    { id: "insights", label: "Statistiken", icon: BarChart3, color: "#0a84ff", perm: P.MANAGE_GUILD, wide: true, keywords: "server-statistiken aktivität nachrichten effektivität claude kosten" },
    { id: "invites", label: "Einladungen", icon: Link2, color: "#32ade6", perm: P.MANAGE_GUILD, keywords: "einladungslink code" },
  ] },
  { title: "Mitglieder", items: [
    { id: "roles", label: "Rollen", icon: Shield, color: "#ff9f0a", perm: P.MANAGE_ROLES, keywords: "berechtigungen rechte farbe admin" },
    { id: "members", label: "Mitglieder", icon: Users, color: "#30b956", perm: P.KICK_MEMBERS, keywords: "kicken bannen timeout rollen" },
    { id: "audit", label: "Audit-Log", icon: ScrollText, color: "#636366", perm: P.MANAGE_GUILD, keywords: "protokoll verlauf änderungen" },
  ] },
  { title: "Inhalte", items: [
    { id: "emojis", label: "Emojis & Sticker", icon: Smile, color: "#ffcc00", perm: P.MANAGE_EMOJIS, keywords: "emoji sticker hochladen" },
    { id: "sounds", label: "Soundboard", icon: Volume2, color: "#ff2d55", perm: P.MANAGE_EMOJIS, keywords: "sound töne" },
  ] },
  { title: "Claude & Automatisierung", items: [
    { id: "claude", label: "Claude & Konnektoren", icon: Sparkles, color: "#d97757", perm: P.MANAGE_CONNECTORS, keywords: "api key anthropic mcp webhook werkzeuge" },
    { id: "automations", label: "Automationen", icon: Zap, color: "#af52de", perm: P.MANAGE_CONNECTORS, keywords: "zeitplan täglich webhook auslöser" },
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
            <div className="text-[12px] text-fg-muted truncate">Server-Einstellungen</div>
          </div>
        </div>
      }>
      {tab === "overview" && <Overview guild={guild} item={item} />}
      {tab === "insights" && <Insights guild={guild} item={item} />}
      {tab === "roles" && <Roles guild={guild} item={item} />}
      {tab === "members" && <Members guild={guild} item={item} />}
      {tab === "emojis" && <Emojis guild={guild} item={item} />}
      {tab === "sounds" && <Sounds guild={guild} item={item} />}
      {tab === "claude" && <ClaudeTab guild={guild} item={item} />}
      {tab === "automations" && <Automations guild={guild} item={item} />}
      {tab === "invites" && <Invites guild={guild} item={item} />}
      {tab === "audit" && <Audit guild={guild} item={item} />}
    </SettingsShell>
  );
}

const objUrl = (f: File | null) => (f ? URL.createObjectURL(f) : null);

function Overview({ guild, item }: { guild: any; item: SettingsItem }) {
  const [f, setF] = useState({ name: guild.name, description: guild.description ?? "", vanity: guild.vanity ?? "", tag: guild.tag ?? "", tagBadge: guild.tag_badge ?? "", audioBitrate: guild.audio_bitrate ?? 384000 });
  const [icon, setIcon] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [splash, setSplash] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const iconUrl = useMemo(() => objUrl(icon), [icon]), bannerUrl = useMemo(() => objUrl(banner), [banner]), splashUrl = useMemo(() => objUrl(splash), [splash]);
  const save = async () => {
    if (f.tag && !/^[A-Za-z0-9]{2,4}$/.test(f.tag)) return toast("Server-Tag: 2–4 Buchstaben oder Ziffern");
    setBusy(true);
    try {
      const body: any = { name: f.name, description: f.description, vanity: f.vanity || null, tag: f.tag || null, tagBadge: f.tagBadge || null, audioBitrate: f.audioBitrate };
      if (icon) body.iconUrl = await uploadAsset(icon);
      if (banner) body.bannerUrl = await uploadAsset(banner);
      if (splash) body.splashUrl = await uploadAsset(splash);
      await api(`/guilds/${guild.id}`, { method: "PATCH", body }); toast("Gespeichert");
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const bannerBg = bannerUrl ?? guild.banner_url;
  return (
    <div>
      <PageHeader item={item} title="Übersicht" description="Name, Bilder und Auftritt deines Servers." actions={<Button onClick={save} loading={busy}>Speichern</Button>} />
      <section className="surface overflow-hidden mb-7">
        <div className="h-32 relative" style={{ background: bannerBg ? `url(${bannerBg}) center/cover` : "linear-gradient(135deg, color-mix(in oklab, var(--brand) 70%, #000), color-mix(in oklab, var(--brand) 30%, #000))" }}>
          <div className="absolute right-3 top-3"><FilePick kind="glass" label="Banner ändern" accept="image/*" file={banner} onFile={setBanner} /></div>
        </div>
        <div className="px-5 pb-5 flex gap-5 items-start">
          <label className="relative -mt-10 cursor-pointer group shrink-0" title="Icon ändern">
            <div className="rounded-full p-1" style={{ background: "var(--glass-strong)" }}><div className="rounded-full overflow-hidden"><Avatar user={{ display_name: f.name, avatar_url: iconUrl ?? guild.icon_url }} size={88} /></div></div>
            <span className="absolute inset-1 rounded-full bg-black/45 text-white text-[11.5px] font-medium flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">Icon ändern</span>
            <input type="file" accept="image/*" hidden onChange={(e) => setIcon(e.target.files?.[0] ?? null)} />
          </label>
          <div className="flex-1 pt-4">
            <Input label="Servername" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} />
            <Textarea label="Beschreibung" rows={2} value={f.description} onChange={(e: any) => setF({ ...f, description: e.target.value })} placeholder="Worum geht es hier?" />
          </div>
        </div>
      </section>

      <Group title="Einladungen">
        <Row label="Vanity-URL" description={f.vanity ? `${location.origin}/invite/${f.vanity}` : "Einladung über einen eigenen Namen statt eines Codes."}>
          <Input value={f.vanity} onChange={(e: any) => setF({ ...f, vanity: e.target.value.toLowerCase() })} placeholder="mein-team" wrapClassName="!mb-0 w-48" />
        </Row>
        <Row label="Einladungs-Hintergrund" description="Wird beim Öffnen eines Einladungslinks gezeigt.">
          {(splashUrl || guild.splash_url) && <span className="w-24 h-14 rounded-lg bg-cover bg-center" style={{ backgroundImage: `url(${splashUrl ?? guild.splash_url})` }} />}
          <FilePick label="Bild wählen" accept="image/*" file={splash} onFile={setSplash} />
        </Row>
      </Group>

      <Group title="Server-Tag" description="Mitglieder können den Tag neben ihrem Namen tragen (Profil → Server-Tag).">
        <Row label="Tag" description="2–4 Buchstaben oder Ziffern, dazu ein Symbol.">
          <Input value={f.tagBadge} maxLength={8} onChange={(e: any) => setF({ ...f, tagBadge: e.target.value })} placeholder="⚡" aria-label="Symbol" wrapClassName="!mb-0 w-16" className="text-center" />
          <Input value={f.tag} maxLength={4} onChange={(e: any) => setF({ ...f, tag: e.target.value.toUpperCase() })} placeholder="NXS" aria-label="Tag (2–4)" wrapClassName="!mb-0 w-24" className="font-semibold tracking-wider" />
          {f.tag && <span className="inline-flex items-center gap-0.5 h-6 px-2 rounded-md bg-bg-active text-[12px] font-bold text-fg-strong">{f.tagBadge}{f.tag}</span>}
        </Row>
      </Group>

      <Group title="Sprachkanäle">
        <Row label="Audioqualität" description="64 kbps spart Daten, 384 kbps ist Studio-Qualität.">
          <Slider label="Audioqualität" value={f.audioBitrate} min={64000} max={512000} step={32000} width={260} format={(v) => `${Math.round(v / 1000)} kbps`} onChange={(v) => setF({ ...f, audioBitrate: v })} />
        </Row>
      </Group>
    </div>
  );
}

const roleDot = (r: any) => (r.style === "gradient" && r.color2 ? `linear-gradient(135deg, ${r.color}, ${r.color2})` : r.style === "holographic" ? "linear-gradient(135deg,#a9c9ff,#ffbbec,#fff5a5)" : r.color);

function Roles({ guild, item }: { guild: any; item: SettingsItem }) {
  const [sel, setSel] = useState(guild.roles[0]?.id);
  const role = guild.roles.find((r: any) => r.id === sel);
  const [draft, setDraft] = useState<any>(role);
  const [q, setQ] = useState("");
  useEffect(() => setDraft(role), [sel, guild.roles]);
  const save = () => api(`/guilds/${guild.id}/roles/${role.id}`, { method: "PATCH", body: { name: draft.name, color: draft.color, color2: draft.color2 ?? null, style: draft.style ?? "solid", icon: draft.icon ?? null, permissions: draft.permissions, hoist: draft.hoist, position: draft.position } }).then(() => toast("Gespeichert")).catch((e) => toast(e.message));
  const remove = async () => { if (await confirmDialog({ title: `Rolle „${role.name}“ löschen?`, text: "Mitglieder verlieren die Rolle und ihre Berechtigungen.", confirm: "Löschen", danger: true })) api(`/guilds/${guild.id}/roles/${role.id}`, { method: "DELETE" }).then(() => setSel(guild.roles[0].id)); };
  const perms = (Object.keys(P) as (keyof typeof P)[]).filter((k) => PERM_LABELS[k].toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader item={item} title="Rollen" description="Rollen bündeln Berechtigungen und geben Mitgliedern Farbe und Symbol."
        actions={<Button icon={<Plus size={15} />} onClick={async () => { const r = await api(`/guilds/${guild.id}/roles`, { body: { name: "neue Rolle" } }); setSel(r.id); }}>Rolle erstellen</Button>} />
      <div className="flex gap-5 items-start">
        <div className="w-52 shrink-0 surface p-1.5 sticky top-0">
          {guild.roles.map((r: any) => (
            <button key={r.id} onClick={() => setSel(r.id)} className={`w-full text-left px-2.5 h-8 rounded-lg flex items-center gap-2 text-[13px] transition-colors ${sel === r.id ? "bg-bg-active text-fg-strong" : "hover:bg-bg-hover"}`}>
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: roleDot(r) }} /><RoleIcon icon={r.icon} size={14} />
              <span className={`truncate ${roleColorProps(r).className}`} style={roleColorProps(r).style}>{r.is_everyone ? "@everyone" : r.name}</span>
            </button>
          ))}
        </div>
        {draft && (
          <div className="flex-1 min-w-0">
            {!draft.is_everyone && (
              <Group title="Aussehen">
                <Row label="Name"><Input value={draft.name} onChange={(e: any) => setDraft({ ...draft, name: e.target.value })} aria-label="Rollenname" wrapClassName="!mb-0 w-56" /></Row>
                <Row label="Stil">
                  <Segmented size="sm" value={draft.style ?? "solid"} onChange={(k) => setDraft({ ...draft, style: k, color2: k === "gradient" ? draft.color2 ?? "#eb459e" : draft.color2 })}
                    options={[{ value: "solid", label: "Einfarbig" }, { value: "gradient", label: "Farbverlauf" }, { value: "holographic", label: "Holografisch" }]} />
                </Row>
                <Row label="Farbe">
                  <ColorDot label="Farbe" value={draft.color} onChange={(v) => setDraft({ ...draft, color: v })} />
                  {draft.style === "gradient" && <ColorDot label="Zweite Farbe" value={draft.color2 ?? "#eb459e"} onChange={(v) => setDraft({ ...draft, color2: v })} />}
                </Row>
                <Row label="Rollen-Icon" description="Emoji oder eigenes Bild.">
                  {draft.icon && <span className="flex items-center gap-1"><RoleIcon icon={draft.icon} size={20} /><button className="text-[12px] text-danger" onClick={() => setDraft({ ...draft, icon: null })}>entfernen</button></span>}
                  <Input value={draft.icon && !draft.icon.startsWith("/") && !draft.icon.startsWith("http") ? draft.icon : ""} maxLength={8} onChange={(e: any) => setDraft({ ...draft, icon: e.target.value || null })} placeholder="⭐" aria-label="Rollen-Icon" wrapClassName="!mb-0 w-16" className="text-center" />
                  <label className="press h-8 px-3 rounded-[10px] text-[12.5px] font-medium bg-bg-3 border border-[var(--separator)] flex items-center cursor-pointer">Bild<input type="file" accept="image/*" hidden onChange={async (e) => { const fl = e.target.files?.[0]; if (fl) setDraft({ ...draft, icon: await uploadAsset(fl) }); }} /></label>
                </Row>
                <Row label="Position" description="Höhere Rollen stehen weiter oben."><Input type="number" value={draft.position} onChange={(e: any) => setDraft({ ...draft, position: Number(e.target.value) })} aria-label="Position" wrapClassName="!mb-0 w-20" /></Row>
                <Row label="Separat anzeigen" description="Rollenmitglieder separat in der Mitgliederliste anzeigen."><Switch checked={!!draft.hoist} onChange={(v) => setDraft({ ...draft, hoist: v })} label="Separat anzeigen" /></Row>
                <Row label="Vorschau"><b className={`text-[14px] ${roleColorProps(draft).className}`} style={roleColorProps(draft).style}><RoleIcon icon={draft.icon} size={14} /> {draft.name}</b></Row>
              </Group>
            )}
            <Group title="Berechtigungen" action={<div className="relative w-48"><Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Berechtigung suchen" className="field !h-7 !py-0 !pl-7 !text-[12.5px] !rounded-lg" /></div>}>
              {perms.map((k) => (
                <Row key={k} label={PERM_LABELS[k]} description={k === "ADMINISTRATOR" ? "Alle Rechte, unabhängig von Kanal-Einstellungen. Nur vertrauenswürdigen Personen geben." : undefined}>
                  <Switch checked={(draft.permissions & P[k]) === P[k]} label={PERM_LABELS[k]} onChange={(v) => setDraft({ ...draft, permissions: v ? draft.permissions | P[k] : draft.permissions & ~P[k] })} />
                </Row>
              ))}
              {!perms.length && <div className="px-4 py-5 text-[13px] text-fg-muted text-center">Keine Berechtigung gefunden.</div>}
            </Group>
            <div className="sticky bottom-4 flex justify-end z-10">
              <div className="glass-strong rounded-2xl p-1.5 flex gap-1.5">
                {!draft.is_everyone && <Button kind="ghost" className="!text-danger" onClick={remove} icon={<Trash2 size={14} />}>Löschen</Button>}
                <Button onClick={save}>Änderungen speichern</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Members({ guild, item }: { guild: any; item: SettingsItem }) {
  const { members, loadMembers } = useStore();
  const ms = members[guild.id] ?? [];
  const [q, setQ] = useState("");
  useEffect(() => { loadMembers(guild.id); }, []);
  const setRoles = (uid: string, roleIds: string[]) => api(`/guilds/${guild.id}/members/${uid}`, { method: "PATCH", body: { roleIds } }).catch((e) => toast(e.message));
  const list = ms.filter((m: any) => `${m.nick ?? ""} ${m.display_name} ${m.username}`.toLowerCase().includes(q.toLowerCase()));
  const kick = async (m: any, ban: boolean) => {
    if (await confirmDialog({ title: `${m.display_name} ${ban ? "bannen" : "kicken"}?`, text: ban ? "Die Person wird entfernt und kann nicht wieder beitreten." : "Die Person wird entfernt, kann aber mit einer Einladung zurückkommen.", confirm: ban ? "Bannen" : "Kicken", danger: true }))
      api(`/guilds/${guild.id}/members/${m.id}${ban ? "?ban=1" : ""}`, { method: "DELETE" }).then(() => loadMembers(guild.id));
  };
  return (
    <div>
      <PageHeader item={item} title="Mitglieder" description={`${ms.length} ${ms.length === 1 ? "Person" : "Personen"} auf ${guild.name}. Klicke Rollen an, um sie zu vergeben oder zu entziehen.`} />
      <Input icon={<Search size={14} />} value={q} onChange={(e: any) => setQ(e.target.value)} placeholder="Mitglieder durchsuchen" wrapClassName="mb-4" />
      <Group>
        {list.map((m: any) => (
          <div key={m.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar user={m} size={36} status={m.status} />
            <div className="w-40 min-w-0">
              <div className="text-[13.5px] font-medium text-fg-strong truncate flex items-center gap-1.5">{m.nick ?? m.display_name}{m.id === guild.owner_id && <span title="Besitzer">👑</span>}{m.is_bot && <Badge tone="brand">KI</Badge>}</div>
              <div className="text-[12px] text-fg-muted truncate">{m.username}</div>
            </div>
            <div className="flex-1 flex flex-wrap gap-1">
              {guild.roles.filter((r: any) => !r.is_everyone).map((r: any) => {
                const has = m.role_ids?.includes(r.id);
                return (
                  <button key={r.id} onClick={() => setRoles(m.id, has ? m.role_ids.filter((x: string) => x !== r.id) : [...(m.role_ids ?? []), r.id])}
                    className={`press inline-flex items-center gap-1 h-6 px-2 rounded-full text-[11.5px] font-medium transition-opacity ${has ? "text-fg-strong" : "text-fg-muted opacity-60 hover:opacity-100"}`}
                    style={{ background: has ? `color-mix(in oklab, ${r.color} 22%, transparent)` : "transparent", boxShadow: has ? "none" : "inset 0 0 0 1px var(--separator)" }}>
                    <span className="w-2 h-2 rounded-full" style={{ background: roleDot(r) }} />{r.name}{has && <Check size={11} />}
                  </button>
                );
              })}
            </div>
            {m.id !== guild.owner_id && !m.is_bot && (
              <div className="flex items-center gap-1 shrink-0">
                <select aria-label="Timeout" className="field !h-7 !py-0 !px-2 !w-auto !text-[12px]" defaultValue="" onChange={(e) => { const v = Number(e.target.value); if (e.target.value !== "" && !isNaN(v)) api(`/guilds/${guild.id}/members/${m.id}`, { method: "PATCH", body: { timeoutMinutes: v } }).then(() => toast(v ? "Timeout gesetzt" : "Timeout aufgehoben")); e.target.value = ""; }}>
                  <option value="">Timeout …</option><option value={5}>5 Min</option><option value={60}>1 Std</option><option value={1440}>1 Tag</option><option value={10080}>1 Woche</option><option value={0}>aufheben</option>
                </select>
                <Button size="sm" kind="ghost" className="!text-warn" onClick={() => kick(m, false)}>Kicken</Button>
                <Button size="sm" kind="ghost" className="!text-danger" onClick={() => kick(m, true)}>Bannen</Button>
              </div>
            )}
          </div>
        ))}
        {!list.length && <div className="px-4 py-8 text-center text-[13px] text-fg-muted">{q ? `Niemand passt zu „${q}“.` : "Lade Mitglieder …"}</div>}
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
    await api(`/guilds/${guild.id}/emojis`, { body: { name: n, url, kind, animated: file.type === "image/gif" } }).then(() => toast("Hinzugefügt")).catch((e) => toast(e.message));
    setName("");
  };
  return (
    <div>
      <PageHeader item={item} title="Emojis & Sticker" description="Eigene und animierte Emojis sind für alle Mitglieder auf jedem Server und in DMs nutzbar (z. B. :name:)." />
      <Group title="Hochladen">
        <Row label="Name" description="Optional. Sonst wird der Dateiname verwendet."><Input value={name} onChange={(e: any) => setName(e.target.value)} placeholder="party_parrot" aria-label="Name (optional)" wrapClassName="!mb-0 w-48" /></Row>
        <Row label="Typ"><Segmented size="sm" value={kind} onChange={setKind} options={[{ value: "emoji", label: "Emoji" }, { value: "sticker", label: "Sticker" }]} /></Row>
        <Row label="Bild" description="PNG, GIF (animiert) oder WebP.">
          <label className="press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] text-[12.5px] font-medium cursor-pointer text-brand-fg bg-brand shadow-1"><Upload size={13} />Hochladen<input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
        </Row>
      </Group>
      <Group title={`Vorhanden (${guild.emojis.length})`} flush>
        {guild.emojis.length ? (
          <div className="grid grid-cols-6 gap-1.5 p-2.5">
            {guild.emojis.map((e: any) => (
              <div key={e.id} className="rounded-xl p-2.5 text-center group relative hover:bg-bg-hover transition-colors">
                <img src={e.url} alt="" className="w-12 h-12 mx-auto object-contain" />
                <div className="text-[12px] truncate mt-1 text-fg">:{e.name}:</div><div className="text-[10.5px] text-fg-subtle">{e.kind === "sticker" ? "Sticker" : "Emoji"}</div>
                <IconButton label={`:${e.name}: löschen`} size="sm" tone="danger" className="!absolute top-1 right-1 opacity-0 group-hover:opacity-100" onClick={() => api(`/guilds/${guild.id}/emojis/${e.id}`, { method: "DELETE" })}><Trash2 size={13} /></IconButton>
              </div>
            ))}
          </div>
        ) : <EmptyState icon={<Smile size={24} />} title="Noch keine eigenen Emojis" text="Lade oben ein Bild hoch. Animierte GIFs funktionieren auch." />}
      </Group>
    </div>
  );
}

function Sounds({ guild, item }: { guild: any; item: SettingsItem }) {
  const [name, setName] = useState(""); const [emoji, setEmoji] = useState("🔊");
  const add = async (file: File) => { const url = await uploadAsset(file); await api(`/guilds/${guild.id}/sounds`, { body: { name: name || file.name.slice(0, 32), url, emoji } }).then(() => toast("Hinzugefügt")).catch((e) => toast(e.message)); setName(""); };
  return (
    <div>
      <PageHeader item={item} title="Soundboard" description="Kurze Sounds, die Mitglieder in Sprachkanälen abspielen können." />
      <Group title="Sound hinzufügen">
        <Row label="Name & Emoji">
          <Input value={emoji} onChange={(e: any) => setEmoji(e.target.value)} aria-label="Emoji" wrapClassName="!mb-0 w-14" className="text-center" />
          <Input value={name} onChange={(e: any) => setName(e.target.value)} aria-label="Name" placeholder="Applaus" wrapClassName="!mb-0 w-44" />
        </Row>
        <Row label="Audiodatei" description="MP3, OGG oder WAV, am besten unter 5 Sekunden.">
          <label className="press inline-flex items-center gap-2 h-8 px-3 rounded-[10px] text-[12.5px] font-medium cursor-pointer text-brand-fg bg-brand shadow-1"><Upload size={13} />Sound hochladen<input type="file" accept="audio/*" hidden onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} /></label>
        </Row>
      </Group>
      <Group title={`Sounds (${guild.sounds.length})`} flush>
        {guild.sounds.length ? (
          <div className="grid grid-cols-4 gap-1.5 p-2.5">
            {guild.sounds.map((s: any) => (
              <button key={s.id} onClick={() => new Audio(s.url).play()} className="press rounded-xl p-3 flex items-center gap-2.5 bg-bg-3 hover:bg-bg-active text-left">
                <span className="text-[18px]">{s.emoji}</span><span className="flex-1 truncate text-[13px] text-fg-strong">{s.name}</span><Play size={12} className="text-fg-muted" fill="currentColor" />
              </button>
            ))}
          </div>
        ) : <EmptyState icon={<Volume2 size={24} />} title="Noch keine Sounds" text="Lade oben einen kurzen Sound hoch." />}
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
  const add = async (body: any) => { try { const r = await api(`/guilds/${guild.id}/connectors`, { body }); toast(r.tools ? `Verbunden: ${r.tools.length} Werkzeuge` : "Gespeichert"); load(); } catch (e: any) { toast(e.message); } };
  const kindIcon = (k: string) => (k === "anthropic" ? <KeyRound size={14} /> : k === "mcp" ? <Plug size={14} /> : <Webhook size={14} />);
  return (
    <div>
      <PageHeader item={item} title="Claude & Konnektoren" description={<>Claude arbeitet als Mitglied in diesem Server: Erwähne <b className="text-fg">@Claude</b> in einem Kanal oder schreib im Claude-Kanal. Claude nutzt die Rechte der Person, die ihn anspricht.</>} />
      <Group>
        <Row label="Claude in diesem Server" description="Ausgeschaltet antwortet Claude hier nicht und Automationen pausieren.">
          <Switch checked={!!guild.claude_enabled} label="Claude in diesem Server aktivieren" onChange={(v) => api(`/guilds/${guild.id}`, { method: "PATCH", body: { claudeEnabled: v } })} />
        </Row>
      </Group>
      <Group title="Anthropic-API-Key" description="Erstelle einen Key unter console.anthropic.com. Der Key wird verschlüsselt gespeichert und nie wieder angezeigt. Abgerechnet wird nach Nutzung." flush>
        <Pad>
          {anthropic && <div className="flex items-center gap-2 text-[13px] mb-3"><Badge tone="ok"><Check size={11} />hinterlegt</Badge><span className="text-fg-muted">Modell {anthropic.config.model}</span></div>}
          <div className="flex gap-2 items-start">
            <Input type="password" value={key} onChange={(e: any) => setKey(e.target.value)} placeholder="sk-ant-…" aria-label="API-Key" wrapClassName="!mb-0 flex-1" />
            <select value={model} onChange={(e) => setModel(e.target.value)} aria-label="Modell" className="field !w-auto"><option value="claude-opus-5-5">Claude Opus 5.5</option><option value="claude-sonnet-5-5">Claude Sonnet 5.5</option><option value="claude-haiku-5-5">Claude Haiku 5.5</option><option value="claude-fable-5-2">Claude Fable 5.2</option></select>
            <Button onClick={() => add({ kind: "anthropic", apiKey: key, model }).then(() => setKey(""))} disabled={key.length < 10}>Speichern</Button>
          </div>
        </Pad>
      </Group>
      <Group title="MCP-Konnektor hinzufügen" description="Jeder Remote-MCP-Server (Streamable HTTP) wird zum Werkzeug für Claude: Notion, Linear, GitHub, Shopify, Stripe oder deine eigenen Dienste." flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-2 gap-x-3">
            <Input label="Name" value={mcp.name} onChange={(e: any) => setMcp({ ...mcp, name: e.target.value })} placeholder="z. B. shopify" />
            <Input label="URL" value={mcp.url} onChange={(e: any) => setMcp({ ...mcp, url: e.target.value })} placeholder="https://…/mcp" />
          </div>
          <Input label="Authorization-Header" hint="optional" type="password" value={mcp.header} onChange={(e: any) => setMcp({ ...mcp, header: e.target.value })} placeholder="Bearer xyz" />
        </Pad>
        <div className="divider-x"><Row label="Freigabe nötig" description="Jede Aktion dieses Konnektors braucht eine Freigabe im Chat."><Switch checked={mcp.requireApproval} label="Freigabe nötig" onChange={(v) => setMcp({ ...mcp, requireApproval: v })} /></Row></div>
        <div className="divider-x px-4 py-3 flex justify-end"><Button onClick={() => add({ kind: "mcp", name: mcp.name, url: mcp.url, headers: mcp.header ? { Authorization: mcp.header } : undefined, requireApproval: mcp.requireApproval })} disabled={!mcp.name || !mcp.url}>Verbinden</Button></div>
      </Group>
      <Group title="Ausgehender Webhook" description="Schickt Ereignisse an n8n, Zapier, Make oder dein eigenes Backend (Events: message.create oder *)." flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-3 gap-x-3">
            <Input label="Name" value={wh.name} onChange={(e: any) => setWh({ ...wh, name: e.target.value })} />
            <Input label="URL" value={wh.url} onChange={(e: any) => setWh({ ...wh, url: e.target.value })} placeholder="https://…" />
            <Input label="Events" value={wh.events} onChange={(e: any) => setWh({ ...wh, events: e.target.value })} />
          </div>
        </Pad>
        <div className="divider-x px-4 py-3 flex justify-end"><Button onClick={() => add({ kind: "webhook_out", name: wh.name, url: wh.url, events: wh.events.split(",").map((s) => s.trim()) })} disabled={!wh.name || !wh.url}>Hinzufügen</Button></div>
      </Group>
      <Group title={`Verbunden (${list.length})`}>
        {list.map((c) => (
          <Row key={c.id} label={c.name} description={`${c.kind === "anthropic" ? "Anthropic-API" : c.kind === "mcp" ? "MCP-Server" : "Webhook"}${c.config.url ? ` · ${c.config.url}` : ""}`}
            icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted">{kindIcon(c.kind)}</span>}>
            <IconButton label={`${c.name} entfernen`} tone="danger" onClick={async () => { if (await confirmDialog({ title: `„${c.name}“ entfernen?`, confirm: "Entfernen", danger: true })) api(`/guilds/${guild.id}/connectors/${c.id}`, { method: "DELETE" }).then(load); }}><Trash2 size={15} /></IconButton>
          </Row>
        ))}
        {!list.length && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">Noch nichts verbunden.</div>}
      </Group>
      <Group title={`Werkzeuge, die Claude hier nutzen kann (${tools.length})`} flush>
        <div className="grid grid-cols-2 gap-1 p-2.5 text-[12px]">{tools.map((t) => <div key={t.name} className="rounded-lg px-2.5 py-1.5 bg-bg-0 flex items-center gap-2 min-w-0" title={t.description}><code className="truncate text-fg">{t.name}</code>{t.needsApproval && <Badge tone="warn" className="ml-auto">Freigabe</Badge>}</div>)}</div>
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
  const create = () => api(`/guilds/${guild.id}/automations`, { body: { name: f.name, channelId: f.channelId, prompt: f.prompt, trigger } }).then(() => { load(); setF({ ...f, name: "", prompt: "" }); toast("Automation erstellt"); }).catch((e) => toast(e.message));
  return (
    <div>
      <PageHeader item={item} title="Automationen" description="Claude arbeitet selbstständig: zu festen Zeiten, bei neuen Nachrichten oder wenn ein externes System (Shop, Formular, Zahlung) einen Webhook schickt. Das Ergebnis landet im gewählten Kanal." />
      <Group title="Neue Automation" flush>
        <Pad className="!pb-1">
          <div className="grid grid-cols-2 gap-x-3">
            <Input label="Name" value={f.name} onChange={(e: any) => setF({ ...f, name: e.target.value })} placeholder="Täglicher Bericht" />
            <Select label="Ergebnis posten in" value={f.channelId} onChange={(e: any) => setF({ ...f, channelId: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
            <Select label="Auslöser" value={f.type} onChange={(e: any) => setF({ ...f, type: e.target.value })}><option value="daily">Täglich um …</option><option value="interval">Alle X Minuten</option><option value="message">Neue Nachricht in Kanal</option><option value="webhook">Webhook (externe Systeme)</option></Select>
            {f.type === "daily" && <Input label="Uhrzeit (Europe/Berlin)" type="time" value={f.time} onChange={(e: any) => setF({ ...f, time: e.target.value })} />}
            {f.type === "interval" && <Input label="Minuten" type="number" min={5} value={f.minutes} onChange={(e: any) => setF({ ...f, minutes: e.target.value })} />}
            {f.type === "message" && <><Select label="Kanal beobachten" value={f.watch} onChange={(e: any) => setF({ ...f, watch: e.target.value })}>{chans.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}</Select>
              <Input label="Nur wenn Text enthält" hint="optional" value={f.contains} onChange={(e: any) => setF({ ...f, contains: e.target.value })} /></>}
          </div>
          <Textarea label="Auftrag an Claude" rows={4} value={f.prompt} onChange={(e: any) => setF({ ...f, prompt: e.target.value })} placeholder="Fasse die offenen Aufgaben zusammen und poste die drei wichtigsten. Lege für neue Kundenanfragen eine Zeile in der Kunden-Tabelle an." />
        </Pad>
        <div className="divider-x px-4 py-3 flex justify-end"><Button icon={<Zap size={14} />} onClick={create} disabled={!f.name || !f.prompt}>Automation erstellen</Button></div>
      </Group>
      <Group title={`Aktiv (${list?.length ?? 0})`}>
        {list === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {list?.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">Noch keine Automationen. Lege oben die erste an.</div>}
        {list?.map((a) => {
          const url = `${location.origin}/api/hooks/automation/${a.id}/${a.token}`;
          return (
            <div key={a.id} className="px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, #af52de 18%, transparent)", color: "#af52de" }}>{a.trigger.type === "webhook" ? <Webhook size={14} /> : a.trigger.type === "message" ? <Zap size={14} /> : <Clock size={14} />}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-medium text-fg-strong truncate">{a.name}</div>
                  <div className="text-[12px] text-fg-muted">{a.trigger.type === "daily" ? `täglich ${a.trigger.time}` : a.trigger.type === "interval" ? `alle ${a.trigger.minutes} Min.` : a.trigger.type === "message" ? "bei neuer Nachricht" : "per Webhook"} · zuletzt {a.last_run_at ? fmtTime(a.last_run_at) : "nie"}</div>
                </div>
                <IconButton label="Jetzt ausführen" size="sm" onClick={() => api(`/automations/${a.id}/run`, { body: {} }).then(() => toast("Gestartet"))}><Play size={14} /></IconButton>
                <IconButton label="Automation löschen" size="sm" tone="danger" onClick={async () => { if (await confirmDialog({ title: `„${a.name}“ löschen?`, confirm: "Löschen", danger: true })) api(`/automations/${a.id}`, { method: "DELETE" }).then(load); }}><Trash2 size={14} /></IconButton>
                <Switch checked={a.enabled} label={`${a.name} aktiv`} onChange={(v) => api(`/automations/${a.id}`, { method: "PATCH", body: { enabled: v } }).then(load)} />
              </div>
              {a.trigger.type === "webhook" && <div className="flex gap-1.5 mt-2 items-center pl-11"><code className="flex-1 text-[11.5px] bg-bg-0 rounded-lg px-2.5 py-1.5 break-all font-mono">{url}</code><IconButton label="Webhook-URL kopieren" size="sm" onClick={() => { navigator.clipboard.writeText(url); toast("Kopiert"); }}><Copy size={13} /></IconButton></div>}
              <div className="text-[12.5px] mt-1.5 whitespace-pre-wrap text-fg pl-11 line-clamp-3">{a.prompt}</div>
            </div>
          );
        })}
      </Group>
    </div>
  );
}

function Invites({ guild, item }: { guild: any; item: SettingsItem }) {
  const [list, setList] = useState<any[] | null>(null);
  const load = () => api(`/guilds/${guild.id}/invites`).then(setList);
  useEffect(() => { load(); }, []);
  const create = async () => { const r = await api(`/guilds/${guild.id}/invites`, { body: { expiresHours: 168 } }); navigator.clipboard?.writeText(`${location.origin}/invite/${r.code}`).catch(() => {}); toast("Einladungslink kopiert"); load(); };
  return (
    <div>
      <PageHeader item={item} title="Einladungen" description="Alle aktiven Einladungslinks dieses Servers." actions={<Button icon={<Plus size={15} />} onClick={create}>Neuer Link</Button>} />
      <Group>
        {list === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {list?.length === 0 && <EmptyState icon={<Link2 size={24} />} title="Keine aktiven Einladungen" text="Erstelle einen Link und schick ihn deinem Team." />}
        {list?.map((i) => (
          <Row key={i.code} label={<code className="font-mono">{i.code}</code>} description={`${i.uses}${i.max_uses ? ` von ${i.max_uses}` : ""} Nutzungen · ${i.expires_at ? `gültig bis ${fmtTime(i.expires_at)}` : "unbegrenzt gültig"}`}
            icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted"><Link2 size={14} /></span>}>
            <IconButton label="Link kopieren" onClick={() => { navigator.clipboard.writeText(`${location.origin}/invite/${i.code}`); toast("Kopiert"); }}><Copy size={15} /></IconButton>
          </Row>
        ))}
      </Group>
    </div>
  );
}

function Audit({ guild, item }: { guild: any; item: SettingsItem }) {
  const [list, setList] = useState<any[] | null>(null);
  useEffect(() => { api(`/guilds/${guild.id}/audit-log`).then(setList); }, []);
  return (
    <div>
      <PageHeader item={item} title="Audit-Log" description="Wer hat wann was geändert." />
      <Group>
        {list === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {list?.length === 0 && <div className="px-4 py-8 text-center text-[13px] text-fg-muted">Noch keine Einträge.</div>}
        {list?.map((a) => (
          <div key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
            <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" />
            <span className="flex-1 min-w-0 truncate"><b className="text-fg-strong font-medium">{a.actor_name ?? "System"}</b> <span className="text-fg">{a.action}</span> <span className="text-fg-muted">{a.target}</span></span>
            <span className="text-[12px] text-fg-subtle tabular-nums shrink-0">{fmtTime(a.at)}</span>
          </div>
        ))}
      </Group>
    </div>
  );
}
