import { useEffect, useState } from "react";
import { X, Copy, Trash2 } from "lucide-react";
import { useStore, STATUS_LABEL, STATUS_COLOR } from "../store";
import { api, fmtTime } from "../api";
import { Btn, Input, Textarea, Toggle, Avatar, toast } from "./ui";
import { uploadAsset } from "./Modals";
import { useVoice } from "../voice";
import { logout } from "../App";

const THEMES = [["dark", "Dunkel", "#313338"], ["midnight", "Mitternacht", "#000"], ["light", "Hell", "#fff"], ["aurora", "Aurora ✦", "linear-gradient(135deg,#0f2b3d,#1d1145,#0b3b37)"], ["sunset", "Sonnenuntergang ✦", "linear-gradient(135deg,#3b1530,#5a2235,#6b3a1e)"], ["ocean", "Ozean ✦", "linear-gradient(160deg,#052540,#08385e,#0c4f6e)"], ["forest", "Wald ✦", "linear-gradient(160deg,#142a17,#1f3d22,#2c3d16)"]];
const DECOS = [null, "#f0b232", "#5865f2", "#eb459e", "#23a55a", "#00c2ff", "#d97757"];

export default function UserSettings() {
  const [tab, setTab] = useState("profile");
  const tabs: [string, string][] = [["profile", "Mein Profil"], ["account", "Mein Account"], ["appearance", "Darstellung"], ["voice", "Sprache & Video"], ["premium", "Premium"], ["api", "API & Claude-Zugang"]];
  return (
    <div className="fixed inset-0 z-50 flex settings-bg">
      <nav className="w-[260px] bg-bg-1 flex flex-col items-end py-14 pr-2 shrink-0">
        <div className="w-48">
          <div className="text-xs font-bold uppercase text-fg-muted px-2 mb-1">Benutzereinstellungen</div>
          {tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`w-full text-left px-2 py-1.5 rounded mb-0.5 ${tab === k ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:bg-bg-hover"}`}>{l}</button>)}
          <div className="h-px bg-bg-active my-2" />
          <button onClick={logout} className="w-full text-left px-2 py-1.5 rounded text-danger hover:bg-bg-hover">Abmelden</button>
        </div>
      </nav>
      <div className="flex-1 overflow-y-auto py-14 px-10 max-w-3xl">
        {tab === "profile" && <ProfileTab />}
        {tab === "account" && <AccountTab />}
        {tab === "appearance" && <AppearanceTab />}
        {tab === "voice" && <VoiceTab />}
        {tab === "premium" && <PremiumTab />}
        {tab === "api" && <ApiTab />}
      </div>
      <button onClick={() => useStore.getState().openModal("")} className="absolute top-14 right-10 w-9 h-9 rounded-full border-2 border-fg-muted text-fg-muted flex items-center justify-center hover:text-fg"><X /></button>
    </div>
  );
}

function ProfileTab() {
  const { me, loadMe } = useStore();
  const [f, setF] = useState({ displayName: me.display_name, bio: me.bio ?? "", accentColor: me.accent_color ?? "#5865f2", customStatus: me.custom_status ?? "", avatarDecoration: me.avatar_decoration, primary: me.profile_theme?.primary ?? "", secondary: me.profile_theme?.secondary ?? "" });
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);
  const save = async () => {
    const body: any = { displayName: f.displayName, bio: f.bio, accentColor: f.accentColor, customStatus: f.customStatus, avatarDecoration: f.avatarDecoration, profileTheme: f.primary ? { primary: f.primary, secondary: f.secondary || f.primary } : {} };
    if (avatar) body.avatarUrl = await uploadAsset(avatar);
    if (banner) body.bannerUrl = await uploadAsset(banner);
    await api("/me", { method: "PATCH", body }); await loadMe(); toast("Gespeichert");
  };
  const preview = { ...me, display_name: f.displayName, accent_color: f.accentColor, avatar_decoration: f.avatarDecoration, avatar_url: avatar ? URL.createObjectURL(avatar) : me.avatar_url };
  return (
    <div className="flex gap-8">
      <div className="flex-1">
        <h2 className="text-xl font-bold text-fg-strong mb-4">Profil</h2>
        <Input label="Anzeigename" value={f.displayName} onChange={(e: any) => setF({ ...f, displayName: e.target.value })} />
        <Input label="Eigener Status" value={f.customStatus} onChange={(e: any) => setF({ ...f, customStatus: e.target.value })} placeholder="Arbeite an Projekt X 🚀" />
        <Textarea label="Über mich" rows={4} maxLength={190} value={f.bio} onChange={(e: any) => setF({ ...f, bio: e.target.value })} />
        <div className="grid grid-cols-2 gap-4 mb-3">
          <label className="block"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Avatar (GIF = animiert)</div><input type="file" accept="image/*" onChange={(e) => setAvatar(e.target.files?.[0] ?? null)} className="text-sm" /></label>
          <label className="block"><div className="text-xs font-bold uppercase text-fg-muted mb-1">Profilbanner</div><input type="file" accept="image/*" onChange={(e) => setBanner(e.target.files?.[0] ?? null)} className="text-sm" /></label>
        </div>
        <div className="flex gap-4 mb-3">
          <label><div className="text-xs font-bold uppercase text-fg-muted mb-1">Bannerfarbe</div><input type="color" value={f.accentColor} onChange={(e) => setF({ ...f, accentColor: e.target.value })} /></label>
          <label><div className="text-xs font-bold uppercase text-fg-muted mb-1">Profil-Theme primär</div><input type="color" value={f.primary || "#5865f2"} onChange={(e) => setF({ ...f, primary: e.target.value })} /></label>
          <label><div className="text-xs font-bold uppercase text-fg-muted mb-1">sekundär</div><input type="color" value={f.secondary || "#eb459e"} onChange={(e) => setF({ ...f, secondary: e.target.value })} /></label>
        </div>
        <div className="text-xs font-bold uppercase text-fg-muted mb-1">Avatar-Deko</div>
        <div className="flex gap-2 mb-4">{DECOS.map((d) => <button key={String(d)} onClick={() => setF({ ...f, avatarDecoration: d })} className={`w-10 h-10 rounded-full border-2 ${f.avatarDecoration === d ? "border-fg-strong" : "border-transparent"}`} style={{ background: d ?? "var(--bg-0)" }}>{!d && "–"}</button>)}</div>
        <Btn onClick={save}>Änderungen speichern</Btn>
      </div>
      <div className="w-72">
        <div className="text-xs font-bold uppercase text-fg-muted mb-2">Vorschau</div>
        <div className="rounded-lg overflow-hidden" style={{ background: f.primary ? `linear-gradient(${f.primary}, ${f.secondary || f.primary})` : "var(--bg-1)", padding: f.primary ? 3 : 0 }}>
          <div className="rounded-lg overflow-hidden bg-bg-1" style={{ background: "var(--bg-1)" }}>
            <div className="h-16" style={{ background: banner ? `url(${URL.createObjectURL(banner)}) center/cover` : me.banner_url ? `url(${me.banner_url}) center/cover` : f.accentColor }} />
            <div className="px-3 -mt-8"><Avatar user={preview} size={64} status={me.status} /></div>
            <div className="p-3"><div className="font-bold text-fg-strong">{f.displayName}</div><div className="text-xs text-fg-muted">{me.username}</div><div className="text-sm mt-2 whitespace-pre-wrap">{f.bio}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}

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
        <div className="flex gap-2">{(["online", "idle", "dnd", "invisible"] as const).map((s) => (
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

function AppearanceTab() {
  const { me, loadMe } = useStore();
  const set = async (t: string) => { document.documentElement.dataset.theme = t; await api("/me", { method: "PATCH", body: { appTheme: t } }); loadMe(); };
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Darstellung</h2>
      <div className="text-xs font-bold uppercase text-fg-muted mb-2">Theme (✦ = Premium-Farbverläufe, für alle frei)</div>
      <div className="flex flex-wrap gap-3">
        {THEMES.map(([k, l, bg]) => (
          <button key={k} onClick={() => set(k)} className="flex flex-col items-center gap-1">
            <span className={`w-16 h-16 rounded-full border-4 ${me.app_theme === k ? "border-brand" : "border-bg-active"}`} style={{ background: bg }} />
            <span className="text-xs">{l}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function VoiceTab() {
  const v = useVoice();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [recording, setRecording] = useState(false);
  useEffect(() => { navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(() => {}); }, []);
  useEffect(() => {
    if (!recording) return;
    const h = (e: KeyboardEvent) => { e.preventDefault(); localStorage.setItem("nexus.ptt", e.code); useVoice.setState({ pttKey: e.code }); setRecording(false); };
    window.addEventListener("keydown", h, { once: true });
    return () => window.removeEventListener("keydown", h);
  }, [recording]);
  return (
    <div>
      <h2 className="text-xl font-bold text-fg-strong mb-4">Sprache & Video</h2>
      <div className="text-xs font-bold uppercase text-fg-muted mb-1">Eingabegeräte</div>
      <ul className="text-sm mb-4 list-disc pl-5">{devices.filter((d) => d.kind === "audioinput").map((d) => <li key={d.deviceId}>{d.label || "Mikrofon"}</li>)}</ul>
      <Toggle checked={v.noiseSuppression} onChange={(x) => { localStorage.setItem("nexus.ns", x ? "1" : "0"); useVoice.setState({ noiseSuppression: x }); }} label="Rauschunterdrückung" />
      <div className="mt-4">
        <div className="text-xs font-bold uppercase text-fg-muted mb-1">Eingabemodus</div>
        <div className="flex gap-2 items-center">
          <Btn kind={v.pttKey ? "secondary" : "primary"} onClick={() => { localStorage.removeItem("nexus.ptt"); useVoice.setState({ pttKey: null }); }}>Sprachaktivierung</Btn>
          <Btn kind={v.pttKey ? "primary" : "secondary"} onClick={() => setRecording(true)}>{recording ? "Taste drücken …" : v.pttKey ? `Push-to-Talk: ${v.pttKey}` : "Push-to-Talk"}</Btn>
        </div>
        <p className="text-xs text-fg-muted mt-2">In der Desktop-App funktioniert Push-to-Talk auch, wenn Nexus nicht im Vordergrund ist.</p>
      </div>
    </div>
  );
}

function PremiumTab() {
  const perks = ["Uploads bis 50 GB pro Datei (fortsetzbar)", "Nachrichten bis 4.000 Zeichen", "Bildschirm teilen in 4K / 60 FPS", "Animierte Avatare, Profilbanner, Profil-Themes und Avatar-Deko", "Server-Profile (Spitzname + Avatar pro Server)", "Eigene & animierte Emojis und Sticker auf allen Servern", "Super-Reaktionen", "Eigene Soundboard-Sounds", "Farbverlauf-App-Themes", "Server-Boost-Vorteile immer aktiv: Banner, Vanity-URL, hohe Audioqualität", "Unbegrenzte Server und Pins"];
  return (
    <div>
      <div className="rounded-xl p-6 mb-4 text-white" style={{ background: "linear-gradient(135deg,#7c5cff,#00c2ff)" }}>
        <div className="text-2xl font-extrabold">💎 Premium – für alle aktiv</div>
        <div className="opacity-90">Nexus ist euer eigener Server. Alle Premium-Funktionen sind dauerhaft freigeschaltet.</div>
      </div>
      <ul className="space-y-2">{perks.map((p) => <li key={p} className="flex gap-2"><span className="text-ok">✓</span>{p}</li>)}</ul>
    </div>
  );
}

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
