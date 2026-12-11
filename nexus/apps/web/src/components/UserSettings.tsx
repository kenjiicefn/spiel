import { useEffect, useMemo, useState } from "react";
import { X, Copy, Trash2, Play, Flame, MessageSquare, Mic, Smile, FileUp, Bot, Database } from "lucide-react";
import { useStore, STATUS_LABEL, STATUS_COLOR } from "../store";
import { api, fmtTime } from "../api";
import { Btn, Input, Textarea, Toggle, Avatar, toast } from "./ui";
import { uploadAsset } from "./Modals";
import { useVoice, setVideoBg, type VideoBg } from "../voice";
import { logout } from "../App";
import {
  NAME_FONTS, NAME_EFFECTS, DECORATIONS, PROFILE_EFFECTS, NAMEPLATES, NOTIFY_SOUNDS, APP_ICONS, PREMIUM_PERKS,
  DisplayName, GuildTag, ProfileEffect, decoProps, nameplateBg, playNotifySound, appIconSvg, applyAppIcon, applyCustomTheme,
  type NameStyle, type CustomTheme,
} from "../premium";
import { StatTile, ChartCard, LineChart, ColumnChart, BarList, RangePicker, dayLabel, fmtNum, fmtMinutes } from "./Charts";

const THEMES = [["dark", "Dunkel", "#313338"], ["midnight", "Mitternacht", "#000"], ["light", "Hell", "#fff"], ["aurora", "Aurora ✦", "linear-gradient(135deg,#0f2b3d,#1d1145,#0b3b37)"], ["sunset", "Sonnenuntergang ✦", "linear-gradient(135deg,#3b1530,#5a2235,#6b3a1e)"], ["ocean", "Ozean ✦", "linear-gradient(160deg,#052540,#08385e,#0c4f6e)"], ["forest", "Wald ✦", "linear-gradient(160deg,#142a17,#1f3d22,#2c3d16)"]];
const Label = ({ children }: { children: any }) => <div className="text-xs font-bold uppercase text-fg-muted mb-1.5 mt-4">{children}</div>;
const savePrefs = async (prefs: Record<string, any>) => { await api("/me", { method: "PATCH", body: { prefs } }); await useStore.getState().loadMe(); };

export default function UserSettings() {
  const [tab, setTab] = useState("profile");
  const groups: [string, [string, string][]][] = [
    ["Benutzereinstellungen", [["profile", "Mein Profil"], ["account", "Mein Account"], ["stats", "Meine Statistiken"], ["api", "API & Claude-Zugang"]]],
    ["App-Einstellungen", [["appearance", "Darstellung"], ["notify", "Benachrichtigungen"], ["voice", "Sprache & Video"]]],
    ["Premium", [["premium", "💎 Premium-Vorteile"]]],
  ];
  return (
    <div className="fixed inset-0 z-50 flex settings-bg">
      <nav className="w-[260px] bg-bg-1 flex flex-col items-end py-14 pr-2 shrink-0 overflow-y-auto">
        <div className="w-48">
          {groups.map(([g, tabs]) => (
            <div key={g} className="mb-3">
              <div className="text-xs font-bold uppercase text-fg-muted px-2 mb-1">{g}</div>
              {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`w-full text-left px-2 py-1.5 rounded mb-0.5 ${tab === k ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>{l}</button>)}
            </div>
          ))}
          <div className="h-px bg-bg-active my-2" />
          <button onClick={logout} className="w-full text-left px-2 py-1.5 rounded text-danger hover:bg-bg-hover">Abmelden</button>
        </div>
      </nav>
      <div className={`flex-1 overflow-y-auto py-14 pl-10 pr-24 ${tab === "stats" ? "max-w-5xl" : "max-w-3xl"}`}>
        {tab === "profile" && <ProfileTab />}
        {tab === "account" && <AccountTab />}
        {tab === "stats" && <StatsTab />}
        {tab === "appearance" && <AppearanceTab />}
        {tab === "notify" && <NotifyTab />}
        {tab === "voice" && <VoiceTab />}
        {tab === "premium" && <PremiumTab />}
        {tab === "api" && <ApiTab />}
      </div>
      <button onClick={() => useStore.getState().openModal("")} aria-label="Schließen" className="absolute top-14 right-10 w-9 h-9 rounded-full border-2 border-fg-muted text-fg-muted flex items-center justify-center hover:text-fg"><X /></button>
    </div>
  );
}

// ---------------- Profil ----------------
function ProfileTab() {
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
    name_style: ns.font || ns.effect ? ns : null, nameplate: f.nameplate, guild_tag: tagGuild ? { tag: tagGuild.tag, badge: tagGuild.tag_badge, name: tagGuild.name } : null,
  };
  const c1 = ns.colors?.[0] ?? "#00c2ff", c2 = ns.colors?.[1] ?? "#eb459e";
  return (
    <div className="flex gap-8">
      <div className="flex-1 min-w-0">
        <h2 className="text-xl font-bold text-fg-strong mb-2">Profil</h2>
        <div className="grid grid-cols-2 gap-x-4">
          <Input label="Anzeigename" value={f.displayName} onChange={(e: any) => setF({ ...f, displayName: e.target.value })} />
          <Input label="Pronomen" value={f.pronouns} maxLength={40} onChange={(e: any) => setF({ ...f, pronouns: e.target.value })} placeholder="sie/ihr, er/ihm …" />
        </div>
        <div className="flex gap-2">
          <div className="w-20"><Input label="Emoji" value={f.statusEmoji} maxLength={8} onChange={(e: any) => setF({ ...f, statusEmoji: e.target.value })} placeholder="🚀" /></div>
          <div className="flex-1"><Input label="Eigener Status" value={f.customStatus} onChange={(e: any) => setF({ ...f, customStatus: e.target.value })} placeholder="Arbeite an Projekt X" /></div>
        </div>
        <Textarea label="Über mich" rows={3} maxLength={190} value={f.bio} onChange={(e: any) => setF({ ...f, bio: e.target.value })} />

        <Label>Anzeigenamen-Stil</Label>
        <div className="bg-bg-1 rounded-lg p-3">
          <div className="flex flex-wrap gap-1.5 mb-2">
            {Object.entries(NAME_FONTS).map(([k, v]) => (
              <button key={k} onClick={() => setNs({ font: k })} className={`px-2.5 py-1 rounded text-sm ${(ns.font ?? "default") === k ? "bg-brand text-white" : "bg-bg-0 hover:bg-bg-hover"}`} style={{ fontFamily: v.css }}>{v.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {Object.entries(NAME_EFFECTS).map(([k, l]) => (
              <button key={k} onClick={() => setNs({ effect: k })} className={`px-2.5 py-1 rounded text-sm ${(ns.effect ?? "solid") === k ? "bg-brand text-white" : "bg-bg-0 hover:bg-bg-hover"}`}>{l}</button>
            ))}
          </div>
          <div className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-1.5">Farbe 1 <input type="color" value={c1} onChange={(e) => setNs({ colors: [e.target.value, c2] })} /></label>
            {ns.effect && ns.effect !== "solid" && <label className="flex items-center gap-1.5">Farbe 2 <input type="color" value={c2} onChange={(e) => setNs({ colors: [c1, e.target.value] })} /></label>}
            <button className="text-fg-muted hover:text-fg ml-auto text-xs" onClick={() => setF({ ...f, nameStyle: {} })}>Zurücksetzen</button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block"><Label>Avatar (GIF = animiert)</Label><input type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] ?? null)} className="text-sm w-full" /></label>
          <label className="block"><Label>Profilbanner (GIF = animiert)</Label><input type="file" accept="image/*" onChange={(e) => setBanner(e.target.files?.[0] ?? null)} className="text-sm w-full" /></label>
        </div>
        <div className="flex gap-4">
          <label><Label>Bannerfarbe</Label><input type="color" value={f.accentColor} onChange={(e) => setF({ ...f, accentColor: e.target.value })} /></label>
          <label><Label>Profil-Theme primär</Label><input type="color" value={f.primary || "#5865f2"} onChange={(e) => setF({ ...f, primary: e.target.value })} /></label>
          <label><Label>sekundär</Label><input type="color" value={f.secondary || "#eb459e"} onChange={(e) => setF({ ...f, secondary: e.target.value })} /></label>
          {f.primary && <button className="text-xs text-fg-muted hover:text-fg self-end mb-1" onClick={() => setF({ ...f, primary: "", secondary: "" })}>Theme entfernen</button>}
        </div>

        <Label>Avatar-Deko</Label>
        <div className="flex flex-wrap gap-2">
          {DECORATIONS.map((d) => {
            const p = decoProps(d.id);
            return (
              <button key={String(d.id)} title={d.label} onClick={() => setF({ ...f, avatarDecoration: d.id })} className={`p-1 rounded-lg border-2 ${f.avatarDecoration === d.id ? "border-brand" : "border-transparent hover:border-bg-active"}`}>
                <span className={`block w-10 h-10 rounded-full ${p.className}`} style={{ ...p.style, background: d.id ? undefined : "var(--bg-0)" }}><span className="flex w-full h-full items-center justify-center text-xs text-fg-muted">{!d.id && "–"}</span></span>
              </button>
            );
          })}
        </div>

        <Label>Profileffekt</Label>
        <div className="flex flex-wrap gap-2">
          {PROFILE_EFFECTS.map((e) => (
            <button key={String(e.id)} onClick={() => setF({ ...f, profileEffect: e.id })} className={`px-3 py-1.5 rounded text-sm ${f.profileEffect === e.id ? "bg-brand text-white" : "bg-bg-1 hover:bg-bg-hover"}`}>{e.glyphs[0] ?? "–"} {e.label}</button>
          ))}
        </div>

        <Label>Namensschild (Mitgliederliste)</Label>
        <div className="grid grid-cols-3 gap-2">
          {NAMEPLATES.map((n) => (
            <button key={String(n.id)} onClick={() => setF({ ...f, nameplate: n.id })} className={`h-10 rounded text-xs font-semibold text-white border-2 ${f.nameplate === n.id ? "border-brand" : "border-transparent"}`} style={{ background: n.bg ?? "var(--bg-1)" }}>{n.label}</button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <label className="block"><Label>Server-Tag</Label>
            <select value={f.tagGuildId ?? ""} onChange={(e) => setF({ ...f, tagGuildId: e.target.value || null })} className="w-full bg-bg-0 rounded px-3 py-2">
              <option value="">Kein Tag</option>
              {taggable.map((g) => <option key={g.id} value={g.id}>{g.tag_badge ?? ""} {g.tag} · {g.name}</option>)}
            </select>
            {!taggable.length && <p className="text-xs text-fg-muted mt-1">Noch kein Server hat einen Tag. Admins legen ihn in den Server-Einstellungen fest.</p>}
          </label>
          <label className="block"><Label>Eintrittssound im Sprachkanal</Label>
            <div className="flex gap-1">
              <select value={f.entranceSoundId ?? ""} onChange={(e) => setF({ ...f, entranceSoundId: e.target.value || null })} className="flex-1 min-w-0 bg-bg-0 rounded px-3 py-2">
                <option value="">Kein Sound</option>
                {sounds.map((s) => <option key={s.id} value={s.id}>{s.emoji} {s.name} · {s.guildName}</option>)}
              </select>
              {f.entranceSoundId && <button aria-label="Anhören" className="px-2 rounded bg-bg-1 hover:bg-bg-hover" onClick={() => { const s = sounds.find((x) => x.id === f.entranceSoundId); if (s) { const a = new Audio(s.url); a.volume = 0.6; a.play(); } }}><Play size={14} /></button>}
            </div>
          </label>
        </div>
        <div className="mt-6 flex gap-2"><Btn onClick={save} disabled={busy}>{busy ? "Speichert …" : "Änderungen speichern"}</Btn></div>
      </div>

      <div className="w-72 shrink-0">
        <div className="text-xs font-bold uppercase text-fg-muted mb-2 mt-1">Vorschau</div>
        <div className="sticky top-0">
          <div className="rounded-lg overflow-hidden" style={{ background: f.primary ? `linear-gradient(${f.primary}, ${f.secondary || f.primary})` : "var(--bg-1)", padding: f.primary ? 3 : 0 }}>
            <div className="relative rounded-lg overflow-hidden" style={{ background: "var(--bg-1)" }}>
              <ProfileEffect effect={f.profileEffect} />
              <div className="h-20" style={{ background: bannerUrl ? `url(${bannerUrl}) center/cover` : me.banner_url ? `url(${me.banner_url}) center/cover` : f.accentColor }} />
              <div className="px-3 -mt-9"><Avatar user={preview} size={72} status={me.status} /></div>
              <div className="p-3">
                <div className="text-lg font-bold"><DisplayName user={preview} /><GuildTag tag={preview.guild_tag} /></div>
                <div className="text-xs text-fg-muted">{me.username}{f.pronouns && ` · ${f.pronouns}`}</div>
                {(f.customStatus || f.statusEmoji) && <div className="text-sm mt-2">{f.statusEmoji} {f.customStatus}</div>}
                <div className="text-sm mt-2 whitespace-pre-wrap">{f.bio}</div>
              </div>
            </div>
          </div>
          <div className="text-xs font-bold uppercase text-fg-muted mt-4 mb-2">In der Mitgliederliste</div>
          <div className="flex items-center gap-2 rounded px-2 py-1.5" style={{ background: nameplateBg(f.nameplate) ?? "var(--bg-1)" }}>
            <Avatar user={preview} size={32} status={me.status} />
            <span className="truncate font-medium"><DisplayName user={preview} /><GuildTag tag={preview.guild_tag} /></span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- Account ----------------
function AccountTab() {
  const { me, loadMe } = useStore();
  const [pw, setPw] = useState({ old: "", new: "" });
  const [totp, setTotp] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Mein Account</h2>
      <div className="bg-bg-1 rounded-lg p-4 mb-6">
        <div className="text-xs font-bold uppercase text-fg-muted mb-2">Online-Status</div>
        <div className="flex gap-2 flex-wrap">{(["online", "idle", "dnd", "invisible"] as const).map((s) => (
          <button key={s} onClick={async () => { await api("/me", { method: "PATCH", body: { status: s } }); loadMe(); }} className={`px-3 py-1.5 rounded flex items-center gap-2 ${me.status === s ? "bg-bg-active" : "bg-bg-0"}`}>
            <span className="w-3 h-3 rounded-full" style={{ background: STATUS_COLOR[s] }} />{STATUS_LABEL[s]}</button>))}</div>
      </div>
      <h3 className="font-semibold mb-2">Passwort ändern</h3>
      <div className="flex gap-2 items-end">
        <div className="flex-1"><Input type="password" label="Aktuell" value={pw.old} onChange={(e: any) => setPw({ ...pw, old: e.target.value })} /></div>
        <div className="flex-1"><Input type="password" label="Neu (min. 8)" value={pw.new} onChange={(e: any) => setPw({ ...pw, new: e.target.value })} /></div>
        <Btn className="mb-3" onClick={() => api("/me", { method: "PATCH", body: { password: pw } }).then(() => { toast("Passwort geändert"); setPw({ old: "", new: "" }); }).catch((e) => toast(e.message))}>Ändern</Btn>
      </div>
      <h3 className="font-semibold mt-6 mb-2">Zwei-Faktor-Authentifizierung</h3>
      {me.totp_enabled ? <Btn kind="danger" onClick={() => api("/me/2fa/disable", { body: {} }).then(loadMe)}>2FA deaktivieren</Btn>
        : totp ? (
          <div className="bg-bg-1 rounded p-4">
            <p className="text-sm mb-2">Füge diesen Schlüssel in deiner Authenticator-App hinzu (Google Authenticator, 1Password, Aegis …):</p>
            <code className="block bg-bg-0 p-2 rounded break-all text-sm mb-2">{totp.secret}</code>
            <a href={totp.uri} className="text-[#00a8fc] text-sm">Mit App öffnen</a>
            <div className="flex gap-2 mt-3"><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-stelliger Code" className="bg-bg-0 rounded px-3 py-2" /><Btn onClick={() => api("/me/2fa/enable", { body: { secret: totp.secret, code } }).then(() => { setTotp(null); loadMe(); toast("2FA aktiv"); }).catch((e) => toast(e.message))}>Aktivieren</Btn></div>
          </div>
        ) : <Btn onClick={async () => setTotp(await api("/me/2fa/setup", { body: {} }))}>2FA einrichten</Btn>}
    </div>
  );
}

// ---------------- Meine Statistiken ----------------
function StatsTab() {
  const [days, setDays] = useState(30);
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    setD(null); setErr("");
    api(`/me/stats?days=${days}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`).then(setD).catch((e) => setErr(e.message));
  }, [days]);
  const hours = useMemo(() => { const h = Array.from({ length: 24 }, (_, i) => ({ hour: i, n: 0 })); for (const x of d?.hours ?? []) h[x.hour].n = x.n; return h; }, [d]);
  const peak = hours.reduce((a, b) => (b.n > a.n ? b : a), { hour: 0, n: 0 });
  const s = d?.summary;
  return (
    <div className="viz-root">
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <h2 className="text-xl font-bold text-fg-strong flex-1">Meine Statistiken</h2>
        <RangePicker value={days} onChange={setDays} />
      </div>
      {err && <div className="text-danger text-sm">{err}</div>}
      {!d && !err && <div className="text-fg-muted text-sm">Lade …</div>}
      {s && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <StatTile icon={<Flame size={14} />} label="Aktiv-Serie" value={`${s.streak} ${s.streak === 1 ? "Tag" : "Tage"}`} sub={`${s.activeDays} aktive Tage im Zeitraum`} />
            <StatTile icon={<MessageSquare size={14} />} label="Nachrichten" value={fmtNum(s.messages)} sub={`Ø ${s.avgLength} Zeichen · ${fmtNum(s.allTimeMessages)} insgesamt`} />
            <StatTile icon={<Mic size={14} />} label="Zeit im Sprachkanal" value={fmtMinutes(s.voiceMinutes)} sub={`${s.voiceSessions} Calls · ${s.streams} Streams`} />
            <StatTile icon={<Smile size={14} />} label="Reaktionen" value={fmtNum(s.reactionsReceived)} sub={`erhalten · ${fmtNum(s.reactionsGiven)} vergeben`} />
            <StatTile icon={<FileUp size={14} />} label="Hochgeladen" value={fmtBytes(s.fileBytes)} sub={`${s.files} Dateien`} />
            <StatTile icon={<Bot size={14} />} label="Claude-Aufträge" value={fmtNum(s.claudeRuns)} sub={`${fmtNum(s.claudeToolCalls)} Werkzeug-Aufrufe`} />
            <StatTile icon={<Database size={14} />} label="Datenbank-Änderungen" value={fmtNum(s.dbEdits)} />
            <StatTile label="Aktivste Uhrzeit" value={peak.n ? `${peak.hour}–${peak.hour + 1} Uhr` : "–"} sub={peak.n ? `${fmtNum(peak.n)} Nachrichten` : undefined} />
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
              <BarList items={d.topEmojis.map((e: any) => ({ key: e.emoji, label: <span className="text-lg">{e.emoji.startsWith("<") || e.emoji.length > 8 ? "⭐" : e.emoji}</span>, value: e.n }))} color="var(--series-2)" />
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
const fmtBytes = (b: number) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return `${fmtNum(Math.round(b * 10) / 10)} ${u[i]}`; };

// ---------------- Darstellung ----------------
function AppearanceTab() {
  const { me, loadMe } = useStore();
  const prefs = me.prefs ?? {};
  const [ct, setCt] = useState<CustomTheme>(prefs.customTheme ?? { a: "#6a3df0", b: "#00a3c4", accent: "#ff5ca8", angle: 135 });
  const set = async (t: string) => {
    document.documentElement.dataset.theme = t;
    applyCustomTheme(t === "custom" ? ct : null);
    await api("/me", { method: "PATCH", body: { appTheme: t } }); loadMe();
  };
  const updateCustom = (p: Partial<CustomTheme>) => {
    const next = { ...ct, ...p }; setCt(next);
    if (document.documentElement.dataset.theme === "custom") applyCustomTheme(next);
  };
  const saveCustom = async () => { document.documentElement.dataset.theme = "custom"; applyCustomTheme(ct); await api("/me", { method: "PATCH", body: { appTheme: "custom", prefs: { customTheme: ct } } }); await loadMe(); toast("Eigenes Theme gespeichert"); };
  const appIcon = prefs.appIcon ?? "default";
  const [compact, setCompact] = useState(!!prefs.compact);
  const [fontScale, setFontScale] = useState<number>(prefs.fontScale ?? 100);
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-2">Darstellung</h2>
      <Label>Theme (✦ = Farbverlauf)</Label>
      <div className="flex flex-wrap gap-3">
        {THEMES.map(([k, l, bg]) => (
          <button key={k} onClick={() => set(k)} className="flex flex-col items-center gap-1">
            <span className={`w-16 h-16 rounded-full border-4 ${me.app_theme === k ? "border-brand" : "border-bg-active"}`} style={{ background: bg }} />
            <span className="text-xs">{l}</span>
          </button>
        ))}
        <button onClick={() => set("custom")} className="flex flex-col items-center gap-1">
          <span className={`w-16 h-16 rounded-full border-4 ${me.app_theme === "custom" ? "border-brand" : "border-bg-active"}`} style={{ background: `linear-gradient(${ct.angle ?? 135}deg, ${ct.a}, ${ct.b})` }} />
          <span className="text-xs">Eigenes ✦</span>
        </button>
      </div>

      <Label>Eigenes Theme gestalten</Label>
      <div className="bg-bg-1 rounded-lg p-4 flex flex-wrap gap-5 items-end">
        <label className="text-sm">Farbe 1<br /><input type="color" value={ct.a} onChange={(e) => updateCustom({ a: e.target.value })} /></label>
        <label className="text-sm">Farbe 2<br /><input type="color" value={ct.b} onChange={(e) => updateCustom({ b: e.target.value })} /></label>
        <label className="text-sm">Akzent<br /><input type="color" value={ct.accent} onChange={(e) => updateCustom({ accent: e.target.value })} /></label>
        <label className="text-sm flex-1 min-w-40">Winkel {ct.angle ?? 135}°<br /><input type="range" min={0} max={360} value={ct.angle ?? 135} onChange={(e) => updateCustom({ angle: +e.target.value })} className="w-full" /></label>
        <Btn onClick={saveCustom}>Anwenden & speichern</Btn>
      </div>

      <Label>App-Icon</Label>
      <div className="flex flex-wrap gap-3">
        {APP_ICONS.map((i) => (
          <button key={i.id} title={i.label} onClick={async () => { applyAppIcon(i.id); await savePrefs({ appIcon: i.id }); }} className="flex flex-col items-center gap-1">
            <img alt="" src={`data:image/svg+xml;utf8,${encodeURIComponent(appIconSvg(i.id))}`} className={`w-14 h-14 rounded-2xl border-4 ${appIcon === i.id ? "border-brand" : "border-transparent"}`} />
            <span className="text-xs">{i.label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-fg-muted mt-2">Ändert das Tab-Symbol im Browser und das Fenster- bzw. Taskleisten-Icon der Desktop-App.</p>

      <Label>Chat-Darstellung</Label>
      <Toggle checked={compact} onChange={async (x) => { setCompact(x); document.documentElement.dataset.compact = x ? "1" : ""; await savePrefs({ compact: x }); }} label="Kompakter Modus (weniger Abstand zwischen Nachrichten)" />
      <div className="mt-3 text-sm">Schriftgröße: {fontScale} %</div>
      <input type="range" min={85} max={125} step={5} value={fontScale} onChange={(e) => { setFontScale(+e.target.value); document.documentElement.style.fontSize = `${+e.target.value}%`; }} onPointerUp={() => savePrefs({ fontScale })} onKeyUp={() => savePrefs({ fontScale })} className="w-64" />
    </div>
  );
}

// ---------------- Benachrichtigungen ----------------
function NotifyTab() {
  const { me } = useStore();
  const prefs = me.prefs ?? {};
  const [sound, setSound] = useState<string>(prefs.notifySound ?? "default");
  const [vol, setVol] = useState<number>(prefs.notifyVolume ?? 50);
  const [perm, setPerm] = useState(typeof Notification !== "undefined" ? Notification.permission : "denied");
  const [custom, setCustom] = useState<File | null>(null);
  const pick = async (id: string) => { setSound(id); playNotifySound(id, vol / 200); await savePrefs({ notifySound: id }); };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-2">Benachrichtigungen</h2>
      <div className="bg-bg-1 rounded-lg p-4 flex items-center gap-3">
        <div className="flex-1 text-sm">Desktop-Benachrichtigungen: <b>{perm === "granted" ? "erlaubt" : perm === "denied" ? "blockiert (in den Browser-Einstellungen freigeben)" : "noch nicht erlaubt"}</b></div>
        {perm === "default" && <Btn onClick={async () => setPerm(await Notification.requestPermission())}>Erlauben</Btn>}
      </div>
      <Label>Benachrichtigungston</Label>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Object.entries(NOTIFY_SOUNDS).map(([k, v]) => (
          <button key={k} onClick={() => pick(k)} className={`flex items-center gap-2 px-3 py-2 rounded text-sm ${sound === k ? "bg-brand text-white" : "bg-bg-1 hover:bg-bg-hover"}`}><Play size={12} />{v.label}</button>
        ))}
        {sound.startsWith("url:") && <button onClick={() => pick(sound)} className="flex items-center gap-2 px-3 py-2 rounded text-sm bg-brand text-white"><Play size={12} />Eigener Ton</button>}
      </div>
      <div className="flex items-center gap-2 mt-3">
        <input type="file" accept="audio/*" onChange={(e) => setCustom(e.target.files?.[0] ?? null)} className="text-sm" />
        {custom && <Btn onClick={async () => { if (custom.size > 1024 * 1024) return toast("Max. 1 MB"); const url = await uploadAsset(custom); await pick("url:" + url); setCustom(null); toast("Eigener Ton gespeichert"); }}>Als Ton verwenden</Btn>}
      </div>
      <Label>Lautstärke {vol} %</Label>
      <input type="range" min={0} max={100} value={vol} onChange={(e) => setVol(+e.target.value)} onPointerUp={() => { playNotifySound(sound, vol / 200); savePrefs({ notifyVolume: vol }); }} className="w-64" />
      <p className="text-xs text-fg-muted mt-4">Töne erklingen bei Erwähnungen und Direktnachrichten. Im Status „Bitte nicht stören" bleibt Nexus stumm.</p>
    </div>
  );
}

// ---------------- Sprache & Video ----------------
function VoiceTab() {
  const v = useVoice();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [recording, setRecording] = useState(false);
  const [bgFile, setBgFile] = useState<File | null>(null);
  useEffect(() => { navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(() => {}); }, []);
  useEffect(() => {
    if (!recording) return;
    const h = (e: KeyboardEvent) => { e.preventDefault(); localStorage.setItem("nexus.ptt", e.code); useVoice.setState({ pttKey: e.code }); setRecording(false); };
    window.addEventListener("keydown", h, { once: true });
    return () => window.removeEventListener("keydown", h);
  }, [recording]);
  const bg = v.videoBg;
  const setBg = (b: VideoBg) => setVideoBg(b).catch((e) => toast(e.message ?? "Hintergrund nicht verfügbar"));
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-2">Sprache & Video</h2>
      <Label>Eingabegeräte</Label>
      <ul className="text-sm mb-2 list-disc pl-5">{devices.filter((d) => d.kind === "audioinput").map((d) => <li key={d.deviceId}>{d.label || "Mikrofon"}</li>)}</ul>
      <Toggle checked={v.noiseSuppression} onChange={(x) => { localStorage.setItem("nexus.ns", x ? "1" : "0"); useVoice.setState({ noiseSuppression: x }); }} label="Rauschunterdrückung" />
      <Label>Eingabemodus</Label>
      <div className="flex gap-2 items-center">
        <Btn kind={v.pttKey ? "secondary" : "primary"} onClick={() => { localStorage.removeItem("nexus.ptt"); useVoice.setState({ pttKey: null }); }}>Sprachaktivierung</Btn>
        <Btn kind={v.pttKey ? "primary" : "secondary"} onClick={() => setRecording(true)}>{recording ? "Taste drücken …" : v.pttKey ? `Push-to-Talk: ${v.pttKey}` : "Push-to-Talk"}</Btn>
      </div>
      <p className="text-xs text-fg-muted mt-2">In der Desktop-App funktioniert Push-to-Talk auch, wenn Nexus nicht im Vordergrund ist.</p>

      <Label>Video-Hintergrund</Label>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setBg({ mode: "none" })} className={`w-28 h-16 rounded border-2 text-sm bg-bg-1 ${bg.mode === "none" ? "border-brand" : "border-transparent"}`}>Keiner</button>
        <button onClick={() => setBg({ mode: "blur", blur: 10 })} className={`w-28 h-16 rounded border-2 text-sm ${bg.mode === "blur" ? "border-brand" : "border-transparent"}`} style={{ background: "linear-gradient(135deg,#556,#99a)", filter: "saturate(.7)" }}>Weichzeichnen</button>
        {bg.mode === "image" && bg.image && <button onClick={() => setBg(bg)} className="w-28 h-16 rounded border-2 border-brand" style={{ background: `url(${bg.image}) center/cover` }} />}
        <label className="w-28 h-16 rounded border-2 border-dashed border-bg-active text-xs flex items-center justify-center text-center cursor-pointer hover:bg-bg-hover">
          Eigenes Bild…<input type="file" accept="image/*" className="hidden" onChange={(e) => setBgFile(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      {bgFile && <div className="mt-2"><Btn onClick={async () => { const url = await uploadAsset(bgFile); setBgFile(null); setBg({ mode: "image", image: url }); }}>„{bgFile.name}" als Hintergrund</Btn></div>}
      <p className="text-xs text-fg-muted mt-2">Läuft lokal auf deinem Gerät (Personen-Erkennung im Browser) und wird beim Einschalten der Kamera angewendet.</p>
      {v.audioBitrate > 0 && <p className="text-xs text-fg-muted mt-4">Audioqualität im aktuellen Kanal: {Math.round(v.audioBitrate / 1000)} kbps</p>}
    </div>
  );
}

// ---------------- Premium ----------------
function PremiumTab() {
  const { me } = useStore();
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl p-6 mb-5 text-white" style={{ background: "linear-gradient(135deg,#7c5cff,#d946ef 55%,#00c2ff)" }}>
        <ProfileEffect effect="stars" />
        <div className="relative text-2xl font-extrabold">💎 Nexus Premium – für alle aktiv</div>
        <div className="relative opacity-90">Nexus ist euer eigener Server. Jede Premium-Funktion ist dauerhaft freigeschaltet, ohne Abo.</div>
        {me.created_at && <div className="relative text-sm mt-2 opacity-90">Premium seit {new Date(me.created_at).toLocaleDateString("de-DE")}</div>}
      </div>
      <div className="grid sm:grid-cols-2 gap-2">
        {PREMIUM_PERKS.map(([icon, text]) => (
          <div key={text} className="flex gap-3 items-start bg-bg-1 rounded-lg p-3 text-sm"><span className="text-lg leading-5">{icon}</span><span>{text}</span></div>
        ))}
      </div>
    </div>
  );
}

// ---------------- API ----------------
function ApiTab() {
  const [tokens, setTokens] = useState<any[]>([]);
  const [name, setName] = useState("Claude Code");
  const [fresh, setFresh] = useState<string | null>(null);
  const load = async () => setTokens(await api("/me/tokens"));
  useEffect(() => { load(); }, []);
  const origin = (window as any).nexusDesktop?.serverUrl ?? location.origin;
  const create = async () => { const r = await api("/me/tokens", { body: { name } }); setFresh(r.token); load(); };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-2">API & Claude-Zugang</h2>
      <p className="text-sm text-fg-muted mb-4">Mit einem API-Token können deine Claude-Sessions (Claude Code, claude.ai) direkt in Nexus arbeiten: Nachrichten lesen und posten, Tabellen pflegen, Dateien lesen und schreiben, Wiki-Seiten bearbeiten. Jeder Teamkollege nutzt seinen eigenen Token und seinen eigenen Claude-Account, alle arbeiten im selben Workspace.</p>
      <BridgeStatus />
      <div className="flex gap-2 items-end"><div className="flex-1"><Input label="Token-Name" value={name} onChange={(e: any) => setName(e.target.value)} /></div><Btn className="mb-3" onClick={create}>Token erstellen</Btn></div>
      {fresh && (
        <div className="bg-ok/15 border border-ok rounded p-3 mb-4 text-sm">
          <div className="font-semibold mb-1">Token (wird nur einmal angezeigt):</div>
          <div className="flex gap-2"><code className="flex-1 bg-bg-0 rounded p-2 break-all">{fresh}</code><button onClick={() => { navigator.clipboard.writeText(fresh); toast("Kopiert"); }}><Copy size={18} /></button></div>
          <div className="font-semibold mt-3 mb-1">In Claude Code hinzufügen:</div>
          <code className="block bg-bg-0 rounded p-2 break-all">claude mcp add --transport http nexus {origin}/mcp --header "Authorization: Bearer {fresh}"</code>
          <div className="font-semibold mt-3 mb-1">REST-API:</div>
          <code className="block bg-bg-0 rounded p-2 break-all">curl -H "Authorization: Bearer {fresh}" {origin}/api/guilds</code>
        </div>
      )}
      {tokens.map((t) => <div key={t.id} className="flex items-center justify-between py-2 border-b border-bg-3 text-sm"><span><b>{t.name}</b> · erstellt {fmtTime(t.created_at)}{t.last_used_at && ` · zuletzt ${fmtTime(t.last_used_at)}`}</span><button className="text-danger" onClick={() => api(`/me/tokens/${t.id}`, { method: "DELETE" }).then(load)}><Trash2 size={16} /></button></div>)}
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
  if (!b) return null;
  return (
    <div className={`rounded-lg p-4 mb-5 border ${b.online ? "border-ok bg-ok/10" : "border-bg-active bg-bg-1"}`}>
      <div className="flex items-center gap-2 font-semibold">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: b.online ? "var(--color-ok, #23a55a)" : "#80848e" }} />
        Claude-Brücke (dein Claude-Abo): {b.online ? "verbunden" : "nicht verbunden"}
        {b.online && b.info?.model && b.info.model !== "abo" && <span className="text-xs text-fg-muted font-normal">· Modell {b.info.model}</span>}
      </div>
      <p className="text-sm text-fg-muted mt-1">
        {b.online
          ? "Wenn du @Claude schreibst, antwortet Claude über dein eigenes Abo. Es entstehen keine API-Kosten, es gelten die Nutzungslimits deines Abos."
          : "Mit der Claude-Brücke läuft @Claude über dein Claude-Abo statt über einen API-Key. Sie läuft auf deinem Server neben Nexus. Erstelle unten einen Token für die Brücke und folge der Anleitung in deploy/README.md (Abschnitt „Claude über dein Abo“)."}
      </p>
    </div>
  );
}
