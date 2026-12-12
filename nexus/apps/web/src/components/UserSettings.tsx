// Nutzer-Einstellungen: Vollbild im Stil der macOS-Systemeinstellungen (Seitenleiste mit Suche, Seiten aus Karten-Gruppen).
import { useEffect, useMemo, useState } from "react";
import {
  Copy, Trash2, Play, Flame, MessageSquare, Mic, Smile, FileUp, Bot, Database, Clock, LogOut, User, KeyRound, BarChart3, TerminalSquare,
  Palette, Bell, Volume2, Video, Gem, Check, ShieldCheck, Lock, Upload, Plug,
} from "lucide-react";
import { useStore, STATUS_LABEL, STATUS_COLOR } from "../store";
import { api, fmtTime } from "../api";
import { Button, IconButton, Input, Textarea, Select, Switch, Avatar, Badge, Segmented, toast, confirmDialog } from "./ui";
import { uploadAsset } from "./Modals";
import { useVoice, setVideoBg, type VideoBg } from "../voice";
import { logout } from "../App";
import {
  NAME_FONTS, NAME_EFFECTS, DECORATIONS, PROFILE_EFFECTS, NAMEPLATES, NOTIFY_SOUNDS, PREMIUM_PERKS,
  DisplayName, GuildTag, ProfileEffect, decoProps, nameplateBg, playNotifySound, type NameStyle,
} from "../premium";
import { StatTile, ChartCard, LineChart, ColumnChart, BarList, RangePicker, dayLabel, fmtNum, fmtMinutes } from "./Charts";
import { SettingsShell, PageHeader, Group, Row, Pad, Slider, FilePick, ColorDot, type SettingsItem, type SettingsSection } from "../settings/kit";
import { ProfileCard, ProfileSection } from "../settings/ProfileCard";
import AppearancePage from "../settings/AppearancePage";
import SoundsPage from "../settings/SoundsPage";

const savePrefs = async (prefs: Record<string, any>) => { await api("/me", { method: "PATCH", body: { prefs } }); await useStore.getState().loadMe(); };

const SECTIONS: SettingsSection[] = [
  { title: "Persönlich", items: [
    { id: "profile", label: "Mein Profil", icon: User, color: "#5e5ce6", keywords: "name avatar banner bio über mich pronomen status deko effekt namensschild server-tag eintrittssound" },
    { id: "account", label: "Mein Account", icon: KeyRound, color: "#8e8e93", keywords: "passwort 2fa zwei-faktor sicherheit online status konto abmelden" },
    { id: "stats", label: "Meine Statistiken", icon: BarChart3, color: "#0a84ff", keywords: "statistik aktivität nachrichten sprachkanal serie", wide: true },
    { id: "api", label: "API & Claude-Zugang", icon: TerminalSquare, color: "#d97757", keywords: "token mcp claude code brücke abo rest schnittstelle" },
  ] },
  { title: "App", items: [
    { id: "appearance", label: "Darstellung", icon: Palette, color: "#af52de", keywords: "theme hell dunkel automatisch farbe akzent schrift schriftgröße kompakt bewegung animation app-icon" },
    { id: "notify", label: "Benachrichtigungen", icon: Bell, color: "#ff3b30", keywords: "benachrichtigungston desktop erwähnung ton lautstärke" },
    { id: "sounds", label: "Töne", icon: Volume2, color: "#ff2d55", keywords: "sound klang klangthema lautstärke klingelton anruf audio" },
    { id: "voice", label: "Sprache & Video", icon: Video, color: "#30b956", keywords: "mikrofon kamera push-to-talk rauschunterdrückung hintergrund weichzeichnen" },
  ] },
  { title: "Extras", items: [
    { id: "premium", label: "Premium-Vorteile", icon: Gem, color: "#ff9f0a", keywords: "premium nitro vorteile" },
  ] },
];
const ITEMS = Object.fromEntries(SECTIONS.flatMap((s) => s.items).map((i) => [i.id, i])) as Record<string, SettingsItem>;

export default function UserSettings({ tab: initialTab }: { tab?: string } = {}) {
  const [tab, setTab] = useState(initialTab && ITEMS[initialTab] ? initialTab : "profile");
  const me = useStore((s) => s.me);
  const close = () => useStore.getState().openModal("");
  const item = ITEMS[tab];
  return (
    <SettingsShell ariaLabel="Einstellungen" sections={SECTIONS} active={tab} onSelect={setTab} onClose={close}
      header={
        <div className="flex items-center gap-3 px-0.5">
          <Avatar user={me} size={40} status={me?.status} />
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-fg-strong truncate">{me?.display_name}</div>
            <div className="text-[12px] text-fg-muted truncate">{me?.username}</div>
          </div>
        </div>
      }
      footer={<button onClick={logout} className="w-full flex items-center gap-2.5 h-8 px-2 rounded-lg text-[13.5px] text-danger hover:bg-danger/10 transition-colors"><LogOut size={15} className="mx-[3.5px]" />Abmelden</button>}>
      {tab === "profile" && <ProfileTab item={item} />}
      {tab === "account" && <AccountTab item={item} />}
      {tab === "stats" && <StatsTab item={item} />}
      {tab === "api" && <ApiTab item={item} />}
      {tab === "appearance" && <AppearancePage item={item} />}
      {tab === "notify" && <NotifyTab item={item} onOpenSounds={() => setTab("sounds")} />}
      {tab === "sounds" && <SoundsPage item={item} onOpenNotify={() => setTab("notify")} />}
      {tab === "voice" && <VoiceTab item={item} />}
      {tab === "premium" && <PremiumTab item={item} />}
    </SettingsShell>
  );
}

const Chip = ({ active, onClick, children, style, title }: { active: boolean; onClick: () => void; children: React.ReactNode; style?: React.CSSProperties; title?: string }) => (
  <button type="button" onClick={onClick} title={title} aria-pressed={active}
    className={`press h-8 px-3 rounded-[9px] text-[13px] font-medium transition-colors ${active ? "bg-brand text-brand-fg shadow-1" : "bg-bg-3 text-fg hover:bg-bg-active"}`} style={style}>{children}</button>
);

// ---------------- Profil ----------------
function ProfileTab({ item }: { item: SettingsItem }) {
  const { me, loadMe, guilds } = useStore();
  const [f, setF] = useState({
    displayName: me.display_name, bio: me.bio ?? "", accentColor: me.accent_color ?? "#5865f2", customStatus: me.custom_status ?? "",
    avatarDecoration: me.avatar_decoration as string | null, primary: me.profile_theme?.primary ?? "", secondary: me.profile_theme?.secondary ?? "",
    pronouns: me.pronouns ?? "", statusEmoji: me.status_emoji ?? "", profileEffect: me.profile_effect as string | null, nameplate: me.nameplate as string | null,
    nameStyle: (me.name_style ?? {}) as NameStyle, tagGuildId: me.tag_guild_id as string | null, entranceSoundId: me.entrance_sound_id as string | null,
  });
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const avatarUrl = useMemo(() => (avatar ? URL.createObjectURL(avatar) : null), [avatar]);
  const bannerUrl = useMemo(() => (banner ? URL.createObjectURL(banner) : null), [banner]);
  const ns = f.nameStyle;
  const setNs = (p: Partial<NameStyle>) => setF({ ...f, nameStyle: { ...ns, ...p } });
  const taggable = guilds.filter((g) => g.tag);
  const sounds = guilds.flatMap((g) => (g.sounds ?? []).filter((s: any) => s.guild_id === g.id).map((s: any) => ({ ...s, guildName: g.name })));
  const c1 = ns.colors?.[0] ?? "#00c2ff", c2 = ns.colors?.[1] ?? "#eb459e";
  const save = async () => {
    setBusy(true);
    try {
      const body: any = {
        displayName: f.displayName, bio: f.bio, accentColor: f.accentColor, customStatus: f.customStatus, avatarDecoration: f.avatarDecoration,
        profileTheme: f.primary ? { primary: f.primary, secondary: f.secondary || f.primary } : {},
        pronouns: f.pronouns, statusEmoji: f.statusEmoji, profileEffect: f.profileEffect, nameplate: f.nameplate,
        nameStyle: ns.font || ns.effect || ns.colors?.length ? { font: ns.font ?? "default", effect: ns.effect ?? "solid", colors: ns.colors?.length ? ns.colors : ns.effect && ns.effect !== "solid" ? [c1, c2] : [] } : null,
        tagGuildId: f.tagGuildId, entranceSoundId: f.entranceSoundId,
      };
      if (avatar) body.avatarUrl = await uploadAsset(avatar);
      if (banner) body.bannerUrl = await uploadAsset(banner);
      await api("/me", { method: "PATCH", body }); await loadMe(); toast("Gespeichert");
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const tagGuild = taggable.find((g) => g.id === f.tagGuildId);
  const preview = {
    ...me, display_name: f.displayName, accent_color: f.accentColor, avatar_decoration: f.avatarDecoration, avatar_url: avatarUrl ?? me.avatar_url,
    name_style: ns.font || ns.effect ? ns : null, nameplate: f.nameplate, custom_status: f.customStatus, status_emoji: f.statusEmoji,
    guild_tag: tagGuild ? { tag: tagGuild.tag, badge: tagGuild.tag_badge, name: tagGuild.name } : null,
  };
  return (
    <div>
      <PageHeader item={item} title="Mein Profil" description="So sehen dich andere in Nexus: Name, Bild, Status und dein persönlicher Stil." />
      <div className="flex gap-7 items-start">
        <div className="flex-1 min-w-0">
          <Group title="Über dich" flush>
            <Pad className="!pb-1">
              <div className="grid grid-cols-2 gap-x-3">
                <Input label="Anzeigename" value={f.displayName} onChange={(e: any) => setF({ ...f, displayName: e.target.value })} />
                <Input label="Pronomen" value={f.pronouns} maxLength={40} onChange={(e: any) => setF({ ...f, pronouns: e.target.value })} placeholder="sie/ihr, er/ihm …" />
              </div>
              <div className="flex gap-3">
                <div className="w-20"><Input label="Emoji" value={f.statusEmoji} maxLength={8} onChange={(e: any) => setF({ ...f, statusEmoji: e.target.value })} placeholder="🚀" /></div>
                <div className="flex-1"><Input label="Eigener Status" value={f.customStatus} onChange={(e: any) => setF({ ...f, customStatus: e.target.value })} placeholder="Arbeite an Projekt X" /></div>
              </div>
              <Textarea label="Über mich" hint={`${f.bio.length}/190`} rows={3} maxLength={190} value={f.bio} onChange={(e: any) => setF({ ...f, bio: e.target.value })} />
            </Pad>
          </Group>

          <Group title="Bilder & Farben">
            <Row label="Avatar" description="Quadratisch wirkt am besten. GIF wird animiert."><FilePick label="Bild wählen" accept="image/*" file={avatar} onFile={setAvatar} /></Row>
            <Row label="Profilbanner" description="Breites Bild oben auf deiner Karte. GIF wird animiert."><FilePick label="Bild wählen" accept="image/*" file={banner} onFile={setBanner} /></Row>
            <Row label="Bannerfarbe" description="Wird gezeigt, solange du kein Banner hast."><ColorDot label="Bannerfarbe" value={f.accentColor} onChange={(v) => setF({ ...f, accentColor: v })} /></Row>
            <Row label="Profil-Theme" description="Farbiger Rahmen um deine Profilkarte.">
              {f.primary && <button className="text-[12px] text-fg-muted hover:text-fg mr-1" onClick={() => setF({ ...f, primary: "", secondary: "" })}>Entfernen</button>}
              <ColorDot label="Profil-Theme primär" value={f.primary || "#5865f2"} onChange={(v) => setF({ ...f, primary: v })} />
              <ColorDot label="Profil-Theme sekundär" value={f.secondary || "#eb459e"} onChange={(v) => setF({ ...f, secondary: v })} />
            </Row>
          </Group>

          <Group title="Anzeigenamen-Stil" flush>
            <Pad>
              <div className="text-[12.5px] text-fg-muted mb-2">Schrift</div>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {Object.entries(NAME_FONTS).map(([k, v]) => <Chip key={k} active={(ns.font ?? "default") === k} onClick={() => setNs({ font: k })} style={{ fontFamily: v.css }}>{v.label}</Chip>)}
              </div>
              <div className="text-[12.5px] text-fg-muted mb-2">Effekt</div>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {Object.entries(NAME_EFFECTS).map(([k, l]) => <Chip key={k} active={(ns.effect ?? "solid") === k} onClick={() => setNs({ effect: k })}>{l}</Chip>)}
              </div>
              <div className="flex items-center gap-4 text-[12.5px] text-fg-muted">
                <span className="flex items-center gap-2">Farbe 1 <ColorDot label="Namensfarbe 1" value={c1} onChange={(v) => setNs({ colors: [v, c2] })} /></span>
                {ns.effect && ns.effect !== "solid" && <span className="flex items-center gap-2">Farbe 2 <ColorDot label="Namensfarbe 2" value={c2} onChange={(v) => setNs({ colors: [c1, v] })} /></span>}
                <button className="ml-auto hover:text-fg" onClick={() => setF({ ...f, nameStyle: {} })}>Zurücksetzen</button>
              </div>
            </Pad>
          </Group>

          <Group title="Avatar-Deko" flush>
            <div className="flex flex-wrap gap-1.5 p-3">
              {DECORATIONS.map((d) => {
                const p = decoProps(d.id);
                const sel = f.avatarDecoration === d.id;
                return (
                  <button key={String(d.id)} title={d.label} onClick={() => setF({ ...f, avatarDecoration: d.id })}
                    className={`press p-1.5 rounded-xl transition-colors ${sel ? "bg-brand/15" : "hover:bg-bg-hover"}`} style={sel ? { boxShadow: "0 0 0 2px var(--brand)" } : undefined}>
                    <span className={`block w-10 h-10 rounded-full ${p.className}`} style={{ ...p.style, background: d.id ? undefined : "var(--bg-3)" }}><span className="flex w-full h-full items-center justify-center text-xs text-fg-muted">{!d.id && "–"}</span></span>
                  </button>
                );
              })}
            </div>
          </Group>

          <Group title="Profileffekt" flush>
            <div className="flex flex-wrap gap-1.5 p-3">
              {PROFILE_EFFECTS.map((e) => <Chip key={String(e.id)} active={f.profileEffect === e.id} onClick={() => setF({ ...f, profileEffect: e.id })}>{e.glyphs[0] ?? "–"} {e.label}</Chip>)}
            </div>
          </Group>

          <Group title="Namensschild" description="Hintergrund deines Namens in der Mitgliederliste." flush>
            <div className="grid grid-cols-3 gap-1.5 p-3">
              {NAMEPLATES.map((n) => (
                <button key={String(n.id)} onClick={() => setF({ ...f, nameplate: n.id })}
                  className="press h-10 rounded-[10px] text-[12px] font-semibold text-fg-strong px-3 text-left border border-[var(--separator)]"
                  style={{ background: n.id ? n.bg : "var(--bg-3)", boxShadow: f.nameplate === n.id ? "0 0 0 2px var(--brand)" : undefined }}>{n.label}</button>
              ))}
            </div>
          </Group>

          <Group title="Server-Tag & Eintrittssound" flush>
            <Pad className="!pb-1 grid grid-cols-2 gap-x-3">
              <div>
                <Select label="Server-Tag" value={f.tagGuildId ?? ""} onChange={(e: any) => setF({ ...f, tagGuildId: e.target.value || null })}>
                  <option value="">Kein Tag</option>
                  {taggable.map((g) => <option key={g.id} value={g.id}>{g.tag_badge ?? ""} {g.tag} · {g.name}</option>)}
                </Select>
                {!taggable.length && <p className="text-[12px] text-fg-subtle -mt-1 mb-3">Noch kein Server hat einen Tag. Admins legen ihn in den Server-Einstellungen fest.</p>}
              </div>
              <div className="flex gap-1.5 items-end">
                <div className="flex-1 min-w-0">
                  <Select label="Eintrittssound im Sprachkanal" value={f.entranceSoundId ?? ""} onChange={(e: any) => setF({ ...f, entranceSoundId: e.target.value || null })}>
                    <option value="">Kein Sound</option>
                    {sounds.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.name} · {s.guildName}</option>)}
                  </Select>
                </div>
                {f.entranceSoundId && <IconButton label="Anhören" className="mb-3" onClick={() => { const s = sounds.find((x) => x.id === f.entranceSoundId); if (s) { const a = new Audio(s.url); a.volume = 0.6; a.play(); } }}><Play size={14} /></IconButton>}
              </div>
            </Pad>
          </Group>
        </div>

        <div className="w-[300px] shrink-0 sticky top-6">
          <div className="section-label px-1 mb-2">Vorschau</div>
          <ProfileCard user={preview} banner={bannerUrl ?? me.banner_url} accent={f.accentColor} theme={f.primary ? { primary: f.primary, secondary: f.secondary || f.primary } : null}
            effect={f.profileEffect} status={me.status} pronouns={f.pronouns} badges={[["💎", "Nexus Premium"]]} compact>
            {f.bio && <div className="mt-3 glass-subtle rounded-xl p-3"><ProfileSection title="Über mich"><span className="whitespace-pre-wrap">{f.bio}</span></ProfileSection></div>}
          </ProfileCard>
          <div className="section-label px-1 mt-5 mb-2">In der Mitgliederliste</div>
          <div className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 surface" style={{ background: nameplateBg(f.nameplate) ?? undefined }}>
            <Avatar user={preview} size={32} status={me.status} />
            <span className="truncate font-medium text-[13.5px]"><DisplayName user={preview} /><GuildTag tag={preview.guild_tag} /></span>
          </div>
          <Button className="w-full mt-5" size="lg" onClick={save} loading={busy}>{busy ? "Speichert …" : "Änderungen speichern"}</Button>
        </div>
      </div>
    </div>
  );
}

// ---------------- Account ----------------
function AccountTab({ item }: { item: SettingsItem }) {
  const { me, loadMe } = useStore();
  const [pw, setPw] = useState({ old: "", new: "" });
  const [totp, setTotp] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const setStatus = async (s: string) => { await api("/me", { method: "PATCH", body: { status: s } }); loadMe(); };
  return (
    <div>
      <PageHeader item={item} title="Mein Account" description="Anmeldung, Sicherheit und dein Online-Status." />
      <Group>
        <Row label="Benutzername" description="Damit meldest du dich an. Andere finden dich darüber."><code className="text-[13px] text-fg-strong bg-bg-3 rounded-md px-2 py-1">{me.username}</code></Row>
        {me.created_at && <Row label="Dabei seit"><span className="text-[13px] text-fg-muted">{new Date(me.created_at).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" })}</span></Row>}
      </Group>
      <Group title="Online-Status" description="„Bitte nicht stören“ schaltet Benachrichtigungen und Töne bei Erwähnungen stumm.">
        <div className="grid grid-cols-4 gap-1.5 p-2.5">
          {(["online", "idle", "dnd", "invisible"] as const).map((s) => (
            <button key={s} onClick={() => setStatus(s)} aria-pressed={me.status === s}
              className={`press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium transition-colors ${me.status === s ? "bg-bg-active text-fg-strong" : "text-fg hover:bg-bg-hover"}`}
              style={me.status === s ? { boxShadow: "inset 0 0 0 1px var(--separator)" } : undefined}>
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS_COLOR[s] }} />{STATUS_LABEL[s]}
              {me.status === s && <Check size={14} className="ml-auto text-brand" />}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Passwort ändern" flush>
        <Pad className="!pb-1">
          <div className="flex gap-3 items-end">
            <div className="flex-1"><Input type="password" label="Aktuelles Passwort" autoComplete="current-password" value={pw.old} onChange={(e: any) => setPw({ ...pw, old: e.target.value })} icon={<Lock size={14} />} /></div>
            <div className="flex-1"><Input type="password" label="Neues Passwort" hint="min. 8 Zeichen" autoComplete="new-password" value={pw.new} onChange={(e: any) => setPw({ ...pw, new: e.target.value })} icon={<Lock size={14} />} /></div>
            <Button className="mb-3" disabled={!pw.old || pw.new.length < 8} onClick={() => api("/me", { method: "PATCH", body: { password: pw } }).then(() => { toast("Passwort geändert"); setPw({ old: "", new: "" }); }).catch((e) => toast(e.message))}>Ändern</Button>
          </div>
        </Pad>
      </Group>
      <Group title="Zwei-Faktor-Authentifizierung">
        <Row label={me.totp_enabled ? "2FA ist aktiv" : "2FA ist aus"} description={me.totp_enabled ? "Bei der Anmeldung fragen wir zusätzlich nach einem Code aus deiner Authenticator-App." : "Schütze deinen Account mit einem Code aus einer Authenticator-App (1Password, Aegis, Google Authenticator …)."}
          icon={<span className={`w-9 h-9 rounded-full flex items-center justify-center ${me.totp_enabled ? "bg-ok/15 text-ok" : "bg-bg-3 text-fg-muted"}`}><ShieldCheck size={17} /></span>}>
          {me.totp_enabled
            ? <Button kind="secondary" onClick={async () => { if (await confirmDialog({ title: "2FA deaktivieren?", text: "Dein Account ist danach nur noch durch das Passwort geschützt.", confirm: "Deaktivieren", danger: true })) api("/me/2fa/disable", { body: {} }).then(loadMe); }}>2FA deaktivieren</Button>
            : !totp && <Button onClick={async () => setTotp(await api("/me/2fa/setup", { body: {} }))}>2FA einrichten</Button>}
        </Row>
        {totp && !me.totp_enabled && (
          <Pad>
            <p className="text-[13px] text-fg-muted mb-2">1. Füge diesen Schlüssel in deiner Authenticator-App hinzu oder <a href={totp.uri} className="text-[var(--link)] hover:underline">öffne ihn direkt</a>:</p>
            <div className="flex items-center gap-2 mb-4">
              <code className="flex-1 bg-bg-0 rounded-lg px-3 py-2 break-all text-[13px] font-mono tracking-wider text-fg-strong">{totp.secret}</code>
              <IconButton label="Schlüssel kopieren" onClick={() => { navigator.clipboard.writeText(totp.secret); toast("Kopiert"); }}><Copy size={15} /></IconButton>
            </div>
            <p className="text-[13px] text-fg-muted mb-2">2. Gib den 6-stelligen Code aus der App ein:</p>
            <div className="flex gap-2 items-start">
              <Input value={code} onChange={(e: any) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="123456" inputMode="numeric" className="w-36 tracking-[0.3em] font-mono" wrapClassName="!mb-0" />
              <Button disabled={code.length !== 6} onClick={() => api("/me/2fa/enable", { body: { secret: totp.secret, code } }).then(() => { setTotp(null); setCode(""); loadMe(); toast("2FA aktiv"); }).catch((e) => toast(e.message))}>Aktivieren</Button>
            </div>
          </Pad>
        )}
      </Group>
    </div>
  );
}

// ---------------- Meine Statistiken ----------------
function StatsTab({ item }: { item: SettingsItem }) {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setErr("");
    api(`/me/stats?days=${days}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`).then(setD).catch((e) => setErr(e.message));
  }, [days]);
  const hours = useMemo(() => { const h = Array.from({ length: 24 }, (_, i) => ({ hour: i, n: 0 })); for (const x of d?.hours ?? []) h[x.hour].n = x.n; return h; }, [d]);
  const peak = hours.reduce((a, b) => (b.n > a.n ? b : a), { hour: 0, n: 0 });
  const s = d?.summary;
  const spark = (k: string) => (d?.daily ?? []).map((x: any) => Number(x[k]) || 0);
  return (
    <div className="viz-root">
      <PageHeader item={item} title="Meine Statistiken" description="Deine Aktivität in allen Servern. Nur du siehst diese Zahlen." actions={<RangePicker value={days} onChange={setDays} />} />
      {err && <div className="text-danger text-sm">{err}</div>}
      {!s && !err && <div className="grid grid-cols-4 gap-3">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-[118px]" />)}</div>}
      {s && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <StatTile icon={<Flame size={14} />} label="Aktiv-Serie" value={`${s.streak} ${s.streak === 1 ? "Tag" : "Tage"}`} sub={`${s.activeDays} aktive Tage im Zeitraum`} />
            <StatTile icon={<MessageSquare size={14} />} label="Nachrichten" value={fmtNum(s.messages)} sub={`Ø ${s.avgLength} Zeichen · ${fmtNum(s.allTimeMessages)} insgesamt`} spark={spark("messages")} />
            <StatTile icon={<Mic size={14} />} label="Zeit im Sprachkanal" value={fmtMinutes(s.voiceMinutes)} sub={`${s.voiceSessions} Calls · ${s.streams} Streams`} spark={spark("voice")} />
            <StatTile icon={<Smile size={14} />} label="Reaktionen" value={fmtNum(s.reactionsReceived)} sub={`erhalten · ${fmtNum(s.reactionsGiven)} vergeben`} />
            <StatTile icon={<FileUp size={14} />} label="Hochgeladen" value={fmtBytes(s.fileBytes)} sub={`${s.files} Dateien`} />
            <StatTile icon={<Bot size={14} />} label="Claude-Aufträge" value={fmtNum(s.claudeRuns)} sub={`${fmtNum(s.claudeToolCalls)} Werkzeug-Aufrufe`} />
            <StatTile icon={<Database size={14} />} label="Datenbank-Änderungen" value={fmtNum(s.dbEdits)} />
            <StatTile icon={<Clock size={14} />} label="Aktivste Uhrzeit" value={peak.n ? `${peak.hour}–${peak.hour + 1} Uhr` : "–"} sub={peak.n ? `${fmtNum(peak.n)} Nachrichten` : undefined} />
          </div>
          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title="Nachrichten pro Tag" className="lg:col-span-2" table={{ head: ["Tag", "Nachrichten", "Sprachminuten"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.messages, Math.round(x.voice)]) }}>
              <LineChart data={d.daily} xKey="day" xFormat={dayLabel} series={[{ key: "messages", label: "Nachrichten", color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title="Minuten im Sprachkanal pro Tag" table={{ head: ["Tag", "Minuten"], rows: d.daily.map((x: any) => [dayLabel(x.day), Math.round(x.voice)]) }}>
              <ColumnChart data={d.daily} xKey="day" xFormat={dayLabel} series={[{ key: "voice", label: "Minuten", color: "var(--series-3)", format: (n) => fmtMinutes(n) }]} />
            </ChartCard>
            <ChartCard title="Wann du schreibst" subtitle="Nachrichten nach Uhrzeit" table={{ head: ["Uhrzeit", "Nachrichten"], rows: hours.map((h) => [`${h.hour} Uhr`, h.n]) }}>
              <ColumnChart data={hours} xKey="hour" xFormat={(h) => `${h}`} series={[{ key: "n", label: "Nachrichten", color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title="Deine Top-Kanäle">
              <BarList items={d.topChannels.map((c: any) => ({ key: c.id, label: <span>#{c.name} <span className="text-fg-muted text-xs">{c.guild_name}</span></span>, value: c.messages }))} />
            </ChartCard>
            <ChartCard title="Deine Lieblings-Reaktionen">
              <BarList items={d.topEmojis.map((e: any) => ({ key: e.emoji, label: <span className="text-lg">{e.emoji.startsWith("<") || e.emoji.length > 8 ? "⭐" : e.emoji}</span>, value: e.n }))} />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
const fmtBytes = (b: number) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return `${fmtNum(Math.round(b * 10) / 10)} ${u[i]}`; };

// ---------------- Benachrichtigungen ----------------
function NotifyTab({ item, onOpenSounds }: { item: SettingsItem; onOpenSounds: () => void }) {
  const { me } = useStore();
  const prefs = me.prefs ?? {};
  const [sound, setSound] = useState<string>(prefs.notifySound ?? "default");
  const [vol, setVol] = useState<number>(prefs.notifyVolume ?? 50);
  const [perm, setPerm] = useState(typeof Notification !== "undefined" ? Notification.permission : "denied");
  const [custom, setCustom] = useState<File | null>(null);
  const pick = async (id: string) => { setSound(id); playNotifySound(id, vol / 200); await savePrefs({ notifySound: id }); };
  const permText = perm === "granted" ? "Erlaubt" : perm === "denied" ? "Blockiert: in den Browser-Einstellungen freigeben" : "Noch nicht erlaubt";
  return (
    <div>
      <PageHeader item={item} title="Benachrichtigungen" description="Töne erklingen bei Erwähnungen und Direktnachrichten. Im Status „Bitte nicht stören“ bleibt Nexus stumm." />
      <Group>
        <Row label="Desktop-Benachrichtigungen" description={permText}>
          {perm === "default" ? <Button size="sm" onClick={async () => setPerm(await Notification.requestPermission())}>Erlauben</Button>
            : <Badge tone={perm === "granted" ? "ok" : "danger"}>{perm === "granted" ? "Aktiv" : "Blockiert"}</Badge>}
        </Row>
      </Group>
      <Group title="Benachrichtigungston" flush>
        <div className="grid grid-cols-4 gap-1.5 p-2.5">
          {Object.entries(NOTIFY_SOUNDS).map(([k, v]) => (
            <button key={k} onClick={() => pick(k)} aria-pressed={sound === k}
              className={`press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium transition-colors ${sound === k ? "bg-brand text-brand-fg shadow-1" : "bg-bg-3 text-fg hover:bg-bg-active"}`}>
              <Play size={11} fill="currentColor" />{v.label}
            </button>
          ))}
          {sound.startsWith("url:") && <button onClick={() => pick(sound)} className="press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium bg-brand text-brand-fg"><Play size={11} fill="currentColor" />Eigener Ton</button>}
        </div>
        <div className="divider-x">
          <Row label="Eigener Ton" description="Audiodatei bis 1 MB (MP3, OGG, WAV).">
            <FilePick label="Datei wählen" accept="audio/*" file={custom} onFile={setCustom} />
            {custom && <Button size="sm" icon={<Upload size={13} />} onClick={async () => { if (custom.size > 1024 * 1024) return toast("Max. 1 MB"); const url = await uploadAsset(custom); await pick("url:" + url); setCustom(null); toast("Eigener Ton gespeichert"); }}>Als Ton verwenden</Button>}
          </Row>
        </div>
        <div className="divider-x">
          <Row label="Lautstärke">
            <Slider label="Lautstärke des Benachrichtigungstons" value={vol} min={0} max={100} width={240} format={(v) => `${v} %`} onChange={setVol}
              onCommit={(v) => { playNotifySound(sound, v / 200); savePrefs({ notifyVolume: v }); }} />
          </Row>
        </div>
      </Group>
      <Group>
        <Row label="Oberflächen-Töne & Klingelton" description="Klangthema, Lautstärke und Vorschau aller Töne."
          icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-[#ff2d55]/15 text-[#ff2d55]"><Volume2 size={15} /></span>}>
          <Button kind="secondary" size="sm" onClick={onOpenSounds}>Töne öffnen</Button>
        </Row>
      </Group>
    </div>
  );
}

// ---------------- Sprache & Video ----------------
function VoiceTab({ item }: { item: SettingsItem }) {
  const v = useVoice();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [recording, setRecording] = useState(false);
  const [bgFile, setBgFile] = useState<File | null>(null);
  useEffect(() => { navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(() => {}); }, []);
  useEffect(() => {
    if (!recording) return;
    const h = (e: KeyboardEvent) => { e.preventDefault(); e.stopPropagation(); localStorage.setItem("nexus.ptt", e.code); useVoice.setState({ pttKey: e.code }); setRecording(false); };
    window.addEventListener("keydown", h, { once: true, capture: true });
    return () => window.removeEventListener("keydown", h, { capture: true });
  }, [recording]);
  const bg = v.videoBg;
  const setBg = (b: VideoBg) => setVideoBg(b).catch((e) => toast(e.message ?? "Hintergrund nicht verfügbar"));
  const mics = devices.filter((d) => d.kind === "audioinput"), cams = devices.filter((d) => d.kind === "videoinput");
  const bgTile = (active: boolean, onClick: () => void, children: React.ReactNode, style?: React.CSSProperties) => (
    <button onClick={onClick} className="press w-32 h-20 rounded-xl text-[12.5px] font-medium text-white flex items-end p-2 overflow-hidden relative"
      style={{ ...style, boxShadow: active ? "0 0 0 2px var(--brand)" : "inset 0 0 0 1px var(--separator)" }}>{children}</button>
  );
  return (
    <div>
      <PageHeader item={item} title="Sprache & Video" description="Mikrofon, Eingabemodus und Kamera-Hintergrund für Calls." />
      <Group title="Geräte">
        <Row label="Mikrofone" description={mics.length ? mics.map((d) => d.label || "Mikrofon").join(" · ") : "Keine Mikrofone gefunden oder noch keine Freigabe."} icon={<Mic size={16} className="text-fg-muted" />} />
        <Row label="Kameras" description={cams.length ? cams.map((d) => d.label || "Kamera").join(" · ") : "Keine Kamera gefunden oder noch keine Freigabe."} icon={<Video size={16} className="text-fg-muted" />} />
      </Group>
      <Group title="Eingabe">
        <Row label="Rauschunterdrückung" description="Filtert Tastatur, Lüfter und Hintergrundgeräusche.">
          <Switch checked={v.noiseSuppression} label="Rauschunterdrückung" onChange={(x) => { localStorage.setItem("nexus.ns", x ? "1" : "0"); useVoice.setState({ noiseSuppression: x }); }} />
        </Row>
        <Row label="Eingabemodus" description="In der Desktop-App funktioniert Push-to-Talk auch, wenn Nexus nicht im Vordergrund ist.">
          <Segmented size="sm" value={v.pttKey || recording ? "ptt" : "vad"} onChange={(m) => { if (m === "vad") { localStorage.removeItem("nexus.ptt"); useVoice.setState({ pttKey: null }); setRecording(false); } else setRecording(true); }}
            options={[{ value: "vad", label: "Sprachaktivierung" }, { value: "ptt", label: "Push-to-Talk" }]} />
        </Row>
        {(v.pttKey || recording) && (
          <Row label="Push-to-Talk-Taste">
            <Button kind={recording ? "primary" : "secondary"} size="sm" onClick={() => setRecording(true)}>{recording ? "Taste drücken …" : <><kbd className="kbd">{v.pttKey}</kbd> ändern</>}</Button>
          </Row>
        )}
        {v.audioBitrate > 0 && <Row label="Audioqualität im aktuellen Kanal"><span className="text-[13px] text-fg-muted tabular-nums">{Math.round(v.audioBitrate / 1000)} kbps</span></Row>}
      </Group>
      <Group title="Video-Hintergrund" description="Läuft lokal auf deinem Gerät (Personen-Erkennung im Browser) und wird beim Einschalten der Kamera angewendet." flush>
        <div className="flex flex-wrap gap-2.5 p-3">
          {bgTile(bg.mode === "none", () => setBg({ mode: "none" }), <span className="text-fg">Keiner</span>, { background: "var(--bg-3)" })}
          {bgTile(bg.mode === "blur", () => setBg({ mode: "blur", blur: 10 }), "Weichzeichnen", { background: "radial-gradient(circle at 50% 70%, #c9b9a6 0 18%, transparent 19%), linear-gradient(135deg,#5b6a7d,#9aa5b8)" })}
          {bg.mode === "image" && bg.image && bgTile(true, () => setBg(bg), "Eigenes Bild", { background: `url(${bg.image}) center/cover` })}
          <label className="press w-32 h-20 rounded-xl border-2 border-dashed border-[var(--separator)] text-[12px] text-fg-muted flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-bg-hover">
            <Upload size={15} />Eigenes Bild …<input type="file" accept="image/*" className="hidden" onChange={(e) => setBgFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        {bgFile && <div className="px-3 pb-3"><Button size="sm" onClick={async () => { const url = await uploadAsset(bgFile); setBgFile(null); setBg({ mode: "image", image: url }); }}>„{bgFile.name}“ als Hintergrund verwenden</Button></div>}
      </Group>
    </div>
  );
}

// ---------------- Premium ----------------
function PremiumTab({ item }: { item: SettingsItem }) {
  const { me } = useStore();
  void item;
  return (
    <div>
      <div className="relative overflow-hidden rounded-[20px] p-7 mb-7 text-white shadow-2" style={{ background: "linear-gradient(135deg,#6b4dff,#c03bd6 55%,#1fb6ff)" }}>
        <ProfileEffect effect="stars" />
        <div className="relative flex items-center gap-4">
          <span className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur"><Gem size={28} /></span>
          <div>
            <div className="text-[24px] font-semibold tracking-tight" style={{ fontFamily: "var(--font-display)" }}>Nexus Premium ist für alle aktiv</div>
            <div className="opacity-90 text-[14px]">Nexus ist euer eigener Server. Jede Premium-Funktion ist dauerhaft freigeschaltet, ohne Abo.</div>
            {me.created_at && <div className="text-[12.5px] mt-1.5 opacity-80">Premium seit {new Date(me.created_at).toLocaleDateString("de-DE")}</div>}
          </div>
        </div>
      </div>
      <Group title="Enthalten" flush>
        <div className="grid sm:grid-cols-2">
          {PREMIUM_PERKS.map(([icon, text], i) => (
            <div key={text} className={`flex gap-3 items-start px-4 py-3 text-[13px] ${i > 1 ? "border-t border-[var(--separator)]" : ""} ${i % 2 ? "sm:border-l sm:border-[var(--separator)]" : ""}`}>
              <span className="w-7 h-7 rounded-lg bg-bg-3 flex items-center justify-center text-[15px] shrink-0">{icon}</span><span className="pt-1">{text}</span>
            </div>
          ))}
        </div>
      </Group>
    </div>
  );
}

// ---------------- API ----------------
function ApiTab({ item }: { item: SettingsItem }) {
  const [tokens, setTokens] = useState<any[] | null>(null);
  const [name, setName] = useState("Claude Code");
  const [fresh, setFresh] = useState<string | null>(null);
  const load = async () => setTokens(await api("/me/tokens"));
  useEffect(() => { load(); }, []);
  const origin = (window as any).nexusDesktop?.serverUrl ?? location.origin;
  const create = async () => { const r = await api("/me/tokens", { body: { name } }); setFresh(r.token); load(); };
  const tok = fresh ?? "<DEIN_TOKEN>";
  const copy = (s: string) => { navigator.clipboard.writeText(s); toast("Kopiert"); };
  const mcpCmd = `claude mcp add --transport http nexus ${origin}/mcp --header "Authorization: Bearer ${tok}"`;
  const restCmd = `curl -H "Authorization: Bearer ${tok}" ${origin}/api/guilds`;
  const del = async (t: any) => { if (await confirmDialog({ title: `Token „${t.name}“ widerrufen?`, text: "Sessions, die diesen Token nutzen, verlieren sofort den Zugriff.", confirm: "Widerrufen", danger: true })) { await api(`/me/tokens/${t.id}`, { method: "DELETE" }); load(); } };
  return (
    <div>
      <PageHeader item={item} title="API & Claude-Zugang" description="Mit einem API-Token arbeiten deine Claude-Sessions (Claude Code, claude.ai) direkt in Nexus: Nachrichten lesen und posten, Tabellen pflegen, Dateien und Wiki bearbeiten. Jede Person nutzt ihren eigenen Token." />
      <BridgeStatus />
      <Group title="Neuer Token" flush>
        <Pad className="!pb-1">
          <div className="flex gap-2 items-end">
            <div className="flex-1"><Input label="Token-Name" value={name} onChange={(e: any) => setName(e.target.value)} placeholder="z. B. Claude Code Laptop" /></div>
            <Button className="mb-3" onClick={create} disabled={!name.trim()}>Token erstellen</Button>
          </div>
        </Pad>
        {fresh && (
          <div className="mx-4 mb-4 rounded-xl p-3 border border-ok/40 bg-ok/10">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-fg-strong mb-2"><Check size={15} className="text-ok" />Token erstellt: wird nur jetzt angezeigt</div>
            <div className="flex gap-2 items-center"><code className="flex-1 bg-bg-0 rounded-lg px-3 py-2 break-all text-[12.5px] font-mono text-fg-strong">{fresh}</code><IconButton label="Token kopieren" onClick={() => copy(fresh)}><Copy size={15} /></IconButton></div>
          </div>
        )}
      </Group>
      <Group title="Verbinden" flush>
        <CodeRow icon={<Plug size={14} />} title="In Claude Code hinzufügen" code={mcpCmd} onCopy={() => copy(mcpCmd)} />
        <div className="divider-x"><CodeRow icon={<TerminalSquare size={14} />} title="REST-API" code={restCmd} onCopy={() => copy(restCmd)} /></div>
      </Group>
      <Group title={`Aktive Tokens${tokens ? ` (${tokens.length})` : ""}`}>
        {tokens === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {tokens?.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">Noch keine Tokens. Erstelle oben einen für Claude Code oder die Claude-Brücke.</div>}
        {tokens?.map((t) => (
          <Row key={t.id} label={t.name} description={`erstellt ${fmtTime(t.created_at)}${t.last_used_at ? ` · zuletzt genutzt ${fmtTime(t.last_used_at)}` : " · noch nie genutzt"}`}
            icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted"><KeyRound size={14} /></span>}>
            <IconButton label="Token widerrufen" tone="danger" onClick={() => del(t)}><Trash2 size={15} /></IconButton>
          </Row>
        ))}
      </Group>
    </div>
  );
}
function CodeRow({ icon, title, code, onCopy }: { icon: React.ReactNode; title: string; code: string; onCopy: () => void }) {
  return (
    <div className="p-4">
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-fg-muted mb-2">{icon}{title}</div>
      <div className="flex gap-2 items-start">
        <code className="flex-1 block bg-bg-0 rounded-lg px-3 py-2.5 break-all text-[12.5px] font-mono text-fg-strong leading-relaxed">{code}</code>
        <IconButton label={`${title}: kopieren`} onClick={onCopy}><Copy size={15} /></IconButton>
      </div>
    </div>
  );
}

// Claude-Brücke: zeigt, ob @Claude gerade über das eigene Claude-Abo läuft
function BridgeStatus() {
  const [b, setB] = useState<{ online: boolean; info: any } | null>(null);
  useEffect(() => {
    const load = () => api("/me/bridge").then(setB).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  if (!b) return <div className="skeleton h-[86px] mb-7" />;
  return (
    <div className="surface p-4 mb-7 flex gap-3.5 items-start" style={b.online ? { borderColor: "color-mix(in oklab, var(--ok) 40%, transparent)" } : undefined}>
      <span className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "color-mix(in oklab, #d97757 18%, transparent)", color: "#d97757" }}>
        <Bot size={19} />
        <span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full" style={{ background: b.online ? "var(--ok)" : "var(--fg-subtle)", boxShadow: "0 0 0 2px var(--bg-2)" }} />
      </span>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap text-[14px] font-semibold text-fg-strong">
          Claude-Brücke (dein Claude-Abo)
          <Badge tone={b.online ? "ok" : "neutral"}>{b.online ? "verbunden" : "nicht verbunden"}</Badge>
          {b.online && b.info?.model && b.info.model !== "abo" && <span className="text-[12px] text-fg-muted font-normal">Modell {b.info.model}</span>}
        </div>
        <p className="text-[13px] text-fg-muted mt-1 leading-relaxed">
          {b.online
            ? "Wenn du @Claude schreibst, antwortet Claude über dein eigenes Abo. Es entstehen keine API-Kosten, es gelten die Nutzungslimits deines Abos."
            : "Mit der Claude-Brücke läuft @Claude über dein Claude-Abo statt über einen API-Key. Sie läuft auf deinem Server neben Nexus. Erstelle unten einen Token für die Brücke und folge der Anleitung in deploy/README.md (Abschnitt „Claude über dein Abo“)."}
        </p>
      </div>
    </div>
  );
}
