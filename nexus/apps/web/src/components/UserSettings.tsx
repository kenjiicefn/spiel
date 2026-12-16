// Nutzer-Einstellungen: Vollbild im Stil der macOS-Systemeinstellungen (Seitenleiste mit Suche, Seiten aus Karten-Gruppen).
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useState } from "react";
import {
  Copy, Trash2, Play, Flame, MessageSquare, Mic, Smile, FileUp, Bot, Database, Clock, LogOut, User, KeyRound, BarChart3, TerminalSquare,
  Palette, Bell, Volume2, Video, Gem, Check, ShieldCheck, Lock, Upload, Plug,
} from "lucide-react";
import { useStore, STATUS_LABEL, STATUS_COLOR } from "../store";
import { api, fmtTime } from "../api";
import { Button, IconButton, Input, Switch, Avatar, Badge, Segmented, toast, confirmDialog } from "./ui";
import { uploadAsset } from "./Modals";
import { useVoice, setVideoBg, type VideoBg } from "../voice";
import { logout } from "../App";
import { NOTIFY_SOUNDS, PREMIUM_PERKS, ProfileEffect, playNotifySound, normalizeNotifySound } from "../premium";
import { StatTile, ChartCard, LineChart, ColumnChart, BarList, RangePicker, dayLabel, fmtNum, fmtMinutes } from "./Charts";
import { SettingsShell, PageHeader, Group, Row, Pad, Slider, FilePick, type SettingsItem, type SettingsSection } from "../settings/kit";
import ProfilePage from "../settings/ProfilePage";
import AppearancePage from "../settings/AppearancePage";
import SoundsPage from "../settings/SoundsPage";
import ClaudeAboPage from "../settings/ClaudeAboPage";
import NotificationCenterPage from "../settings/NotificationCenterPage";
import { UsernameGroup, TwoFactorGroup, TokenOptions } from "../settings/SecurityPage";
import { Sparkles as ClaudeAboIcon } from "lucide-react";

const savePrefs = async (prefs: Record<string, any>) => { await api("/me", { method: "PATCH", body: { prefs } }); await useStore.getState().loadMe(); };

const SECTIONS: SettingsSection[] = [
  { title: tr("userSettings.persoenlich"), items: [
    { id: "profile", label: tr("userSettings.mein_profil"), icon: User, color: "#5e5ce6", keywords: "name avatar banner bio über mich pronomen status deko effekt namensschild server-tag eintrittssound", wide: true },
    { id: "account", label: tr("userSettings.mein_account"), icon: KeyRound, color: "#8e8e93", keywords: "passwort 2fa zwei-faktor sicherheit online status konto abmelden" },
    { id: "stats", label: tr("userSettings.meine_statistiken"), icon: BarChart3, color: "#0a84ff", keywords: "statistik aktivität nachrichten sprachkanal serie", wide: true },
    { id: "claude-abo", label: tr("userSettings.claude_ueber_mein_abo"), icon: ClaudeAboIcon, color: "#d97757", keywords: "claude abo pro max setup-token claude code ki verbinden" },
    { id: "api", label: tr("userSettings.api_claude_zugang"), icon: TerminalSquare, color: "#d97757", keywords: "token mcp claude code brücke abo rest schnittstelle" },
  ] },
  { title: "App", items: [
    { id: "appearance", label: tr("userSettings.darstellung"), icon: Palette, color: "#af52de", keywords: "theme hell dunkel automatisch farbe akzent schrift schriftgröße kompakt bewegung animation app-icon" },
    { id: "notify", label: tr("chatChatDialogs.benachrichtigungen"), icon: Bell, color: "#ff3b30", keywords: "benachrichtigungston desktop erwähnung ton lautstärke" },
    { id: "notify-center", label: tr("userSettings.zentrale_push"), icon: Bell, color: "#ff9500", keywords: "benachrichtigungen zentrale posteingang glocke push web-push fokus ruhezeiten nicht stören zusammenfassung installieren app pwa" },
    { id: "sounds", label: tr("onboarding.toene"), icon: Volume2, color: "#ff2d55", keywords: "sound klang klangthema lautstärke klingelton anruf audio" },
    { id: "voice", label: tr("userSettings.sprache_video"), icon: Video, color: "#30b956", keywords: "mikrofon kamera push-to-talk rauschunterdrückung hintergrund weichzeichnen" },
  ] },
  { title: "Extras", items: [
    { id: "premium", label: tr("userSettings.premium_vorteile"), icon: Gem, color: "#ff9f0a", keywords: "premium nitro vorteile" },
  ] },
];
const ITEMS = Object.fromEntries(SECTIONS.flatMap((s) => s.items).map((i) => [i.id, i])) as Record<string, SettingsItem>;

export default function UserSettings({ tab: initialTab }: { tab?: string } = {}) {
  const [tab, setTab] = useState(initialTab && ITEMS[initialTab] ? initialTab : "profile");
  const me = useStore((s) => s.me);
  const close = () => useStore.getState().openModal("");
  const item = ITEMS[tab];
  return (
    <SettingsShell ariaLabel={tr("voiceBar.einstellungen")} sections={SECTIONS} active={tab} onSelect={setTab} onClose={close}
      header={
        <div className="flex items-center gap-3 px-0.5">
          <Avatar user={me} size={40} status={me?.status} />
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-fg-strong truncate">{me?.display_name}</div>
            <div className="text-[12px] text-fg-muted truncate">{me?.username}</div>
          </div>
        </div>
      }
      footer={<button onClick={logout} className="w-full flex items-center gap-2.5 h-8 px-2 rounded-lg text-[13.5px] text-danger hover:bg-danger/10 transition-colors"><LogOut size={15} className="mx-[3.5px]" />{tr("userSettings.abmelden")}</button>}>
      {tab === "profile" && <ProfilePage item={item} />}
      {tab === "account" && <AccountTab item={item} />}
      {tab === "stats" && <StatsTab item={item} />}
      {tab === "api" && <ApiTab item={item} />}
      {tab === "claude-abo" && <ClaudeAboPage item={item} />}
      {tab === "appearance" && <AppearancePage item={item} />}
      {tab === "notify" && <NotifyTab item={item} onOpenSounds={() => setTab("sounds")} />}
      {tab === "notify-center" && <NotificationCenterPage item={item} />}
      {tab === "sounds" && <SoundsPage item={item} onOpenNotify={() => setTab("notify")} />}
      {tab === "voice" && <VoiceTab item={item} />}
      {tab === "premium" && <PremiumTab item={item} />}
    </SettingsShell>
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
      <PageHeader item={item} title={tr("userSettings.mein_account")} description={tr("userSettings.anmeldung_sicherheit_und_dein_online")} />
      <UsernameGroup />
      <Group>
        {me.created_at && <Row label={tr("userSettings.dabei_seit")}><span className="text-[13px] text-fg-muted">{new Date(me.created_at).toLocaleDateString(getLocale(), { day: "numeric", month: "long", year: "numeric" })}</span></Row>}
      </Group>
      <Group title={tr("userSettings.online_status")} description={tr("userSettings.bitte_nicht_stoeren_schaltet_benachrichtigungen")}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2.5">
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
      <Group title={tr("userSettings.passwort_aendern")} flush>
        <Pad className="!pb-1">
          <div className="flex gap-3 items-end max-sm:flex-col max-sm:items-stretch">
            <div className="flex-1"><Input type="password" label={tr("userSettings.aktuelles_passwort")} autoComplete="current-password" value={pw.old} onChange={(e: any) => setPw({ ...pw, old: e.target.value })} icon={<Lock size={14} />} /></div>
            <div className="flex-1"><Input type="password" label={tr("userSettings.neues_passwort")} hint={tr("userSettings.min_8_zeichen")} autoComplete="new-password" value={pw.new} onChange={(e: any) => setPw({ ...pw, new: e.target.value })} icon={<Lock size={14} />} /></div>
            <Button className="sm:mb-3 max-sm:mb-3" disabled={!pw.old || pw.new.length < 8} onClick={() => api("/me", { method: "PATCH", body: { password: pw } }).then(() => { toast(tr("userSettings.passwort_geaendert")); setPw({ old: "", new: "" }); }).catch((e) => toast(e.message))}>{tr("userSettings.aendern_2")}</Button>
          </div>
        </Pad>
      </Group>
      <TwoFactorGroup />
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
      <PageHeader item={item} title={tr("userSettings.meine_statistiken")} description={tr("userSettings.deine_aktivitaet_in_allen_servern")} actions={<RangePicker value={days} onChange={setDays} />} />
      {err && <div className="text-danger text-sm">{err}</div>}
      {!s && !err && <div className="grid grid-cols-2 @3xl:grid-cols-4 gap-3">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-[118px]" />)}</div>}
      {s && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
            <StatTile icon={<Flame size={14} />} label={tr("userSettings.aktiv_serie")} value={`${s.streak} ${s.streak === 1 ? tr("guildSettings.tag") : tr("userSettings.tage")}`} sub={tr("userSettings.activedays_aktive_tage_im_zeitraum", { activeDays: s.activeDays })} />
            <StatTile icon={<MessageSquare size={14} />} label={tr("insights.nachrichten")} value={fmtNum(s.messages)} sub={`Ø ${s.avgLength} Zeichen · ${fmtNum(s.allTimeMessages)} insgesamt`} spark={spark("messages")} />
            <StatTile icon={<Mic size={14} />} label={tr("userSettings.zeit_im_sprachkanal")} value={fmtMinutes(s.voiceMinutes)} sub={`${s.voiceSessions} Calls · ${s.streams} Streams`} spark={spark("voice")} />
            <StatTile icon={<Smile size={14} />} label={tr("userSettings.reaktionen")} value={fmtNum(s.reactionsReceived)} sub={`erhalten · ${fmtNum(s.reactionsGiven)} vergeben`} />
            <StatTile icon={<FileUp size={14} />} label={tr("userSettings.hochgeladen")} value={fmtBytes(s.fileBytes)} sub={`${s.files} Dateien`} />
            <StatTile icon={<Bot size={14} />} label={tr("userSettings.claude_auftraege")} value={fmtNum(s.claudeRuns)} sub={`${fmtNum(s.claudeToolCalls)} Werkzeug-Aufrufe`} />
            <StatTile icon={<Database size={14} />} label={tr("insights.datenbank_aenderungen")} value={fmtNum(s.dbEdits)} />
            <StatTile icon={<Clock size={14} />} label={tr("userSettings.aktivste_uhrzeit")} value={peak.n ? `${peak.hour}–${peak.hour + 1} Uhr` : "–"} sub={peak.n ? `${fmtNum(peak.n)} Nachrichten` : undefined} />
          </div>
          <div className="grid lg:grid-cols-2 gap-3">
            <ChartCard title={tr("insights.nachrichten_pro_tag")} className="lg:col-span-2" table={{ head: ["Tag", "Nachrichten", "Sprachminuten"], rows: d.daily.map((x: any) => [dayLabel(x.day), x.messages, Math.round(x.voice)]) }}>
              <LineChart data={d.daily} xKey="day" xFormat={dayLabel} series={[{ key: "messages", label: tr("insights.nachrichten"), color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title={tr("userSettings.minuten_im_sprachkanal_pro_tag")} table={{ head: ["Tag", "Minuten"], rows: d.daily.map((x: any) => [dayLabel(x.day), Math.round(x.voice)]) }}>
              <ColumnChart data={d.daily} xKey="day" xFormat={dayLabel} series={[{ key: "voice", label: tr("guildSettings.minuten"), color: "var(--series-3)", format: (n) => fmtMinutes(n) }]} />
            </ChartCard>
            <ChartCard title={tr("userSettings.wann_du_schreibst")} subtitle={tr("userSettings.nachrichten_nach_uhrzeit")} table={{ head: ["Uhrzeit", "Nachrichten"], rows: hours.map((h) => [`${h.hour} Uhr`, h.n]) }}>
              <ColumnChart data={hours} xKey="hour" xFormat={(h) => `${h}`} series={[{ key: "n", label: tr("insights.nachrichten"), color: "var(--series-1)" }]} />
            </ChartCard>
            <ChartCard title={tr("userSettings.deine_top_kanaele")}>
              <BarList items={d.topChannels.map((c: any) => ({ key: c.id, label: <span>#{c.name} <span className="text-fg-muted text-xs">{c.guild_name}</span></span>, value: c.messages }))} />
            </ChartCard>
            <ChartCard title={tr("userSettings.deine_lieblings_reaktionen")}>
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
  const [sound, setSound] = useState<string>(normalizeNotifySound(prefs.notifySound));
  const [vol, setVol] = useState<number>(prefs.notifyVolume ?? 50);
  const [perm, setPerm] = useState(typeof Notification !== "undefined" ? Notification.permission : "denied");
  const [custom, setCustom] = useState<File | null>(null);
  const pick = async (id: string) => { setSound(id); playNotifySound(id, vol / 200); await savePrefs({ notifySound: id }); };
  const permText = perm === "granted" ? tr("chatCodeCards.erlaubt") : perm === "denied" ? tr("userSettings.blockiert_in_den_browser_einstellungen") : tr("userSettings.noch_nicht_erlaubt");
  return (
    <div>
      <PageHeader item={item} title={tr("chatChatDialogs.benachrichtigungen")} description={tr("userSettings.toene_erklingen_bei_erwaehnungen_und")} />
      <Group>
        <Row label={tr("userSettings.desktop_benachrichtigungen")} description={permText}>
          {perm === "default" ? <Button size="sm" onClick={async () => setPerm(await Notification.requestPermission())}>{tr("chatCodeCards.erlauben")}</Button>
            : <Badge tone={perm === "granted" ? "ok" : "danger"}>{perm === "granted" ? tr("userSettings.aktiv") : tr("userSettings.blockiert")}</Badge>}
        </Row>
      </Group>
      <Group title={tr("userSettings.benachrichtigungston")} flush>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2.5">
          {Object.entries(NOTIFY_SOUNDS).map(([k, v]) => (
            <button key={k} onClick={() => pick(k)} aria-pressed={sound === k}
              className={`press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium transition-colors ${sound === k ? "bg-brand text-brand-fg shadow-1" : "bg-bg-3 text-fg hover:bg-bg-active"}`}>
              <Play size={11} fill="currentColor" />{v.label}
            </button>
          ))}
          {sound.startsWith("url:") && <button onClick={() => pick(sound)} className="press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium bg-brand text-brand-fg"><Play size={11} fill="currentColor" />{tr("userSettings.eigener_ton")}</button>}
        </div>
        <div className="divider-x">
          <Row label={tr("userSettings.eigener_ton")} description={tr("userSettings.audiodatei_bis_1_mb_mp3")}>
            <FilePick label={tr("userSettings.datei_waehlen")} accept="audio/*" file={custom} onFile={setCustom} />
            {custom && <Button size="sm" icon={<Upload size={13} />} onClick={async () => { if (custom.size > 1024 * 1024) return toast("Max. 1 MB"); const url = await uploadAsset(custom); await pick("url:" + url); setCustom(null); toast(tr("userSettings.eigener_ton_gespeichert")); }}>{tr("userSettings.als_ton_verwenden")}</Button>}
          </Row>
        </div>
        <div className="divider-x">
          <Row label={tr("callTile.lautstaerke")}>
            <Slider label={tr("userSettings.lautstaerke_des_benachrichtigungstons")} value={vol} min={0} max={100} width={240} format={(v) => `${v} %`} onChange={setVol}
              onCommit={(v) => { playNotifySound(sound, v / 200); savePrefs({ notifyVolume: v }); }} />
          </Row>
        </div>
      </Group>
      <Group>
        <Row label={tr("userSettings.oberflaechen_toene_klingelton")} description={tr("userSettings.klangthema_lautstaerke_und_vorschau_aller")}
          icon={<span className="w-8 h-8 rounded-full flex items-center justify-center bg-[#ff2d55]/15 text-[#ff2d55]"><Volume2 size={15} /></span>}>
          <Button kind="secondary" size="sm" onClick={onOpenSounds}>{tr("userSettings.toene_oeffnen")}</Button>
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
  const setBg = (b: VideoBg) => setVideoBg(b).catch((e) => toast(e.message ?? tr("userSettings.hintergrund_nicht_verfuegbar")));
  const mics = devices.filter((d) => d.kind === "audioinput"), cams = devices.filter((d) => d.kind === "videoinput");
  const bgTile = (active: boolean, onClick: () => void, children: React.ReactNode, style?: React.CSSProperties) => (
    <button onClick={onClick} className="press w-32 h-20 rounded-xl text-[12.5px] font-medium text-white flex items-end p-2 overflow-hidden relative"
      style={{ ...style, boxShadow: active ? "0 0 0 2px var(--brand)" : "inset 0 0 0 1px var(--separator)" }}>{children}</button>
  );
  return (
    <div>
      <PageHeader item={item} title={tr("userSettings.sprache_video")} description={tr("userSettings.mikrofon_eingabemodus_und_kamera_hintergrund")} />
      <Group title={tr("userSettings.geraete")}>
        <Row label={tr("userSettings.mikrofone")} description={mics.length ? mics.map((d) => d.label || tr("callDevices.mikrofon")).join(" · ") : tr("userSettings.keine_mikrofone_gefunden_oder_noch")} icon={<Mic size={16} className="text-fg-muted" />} />
        <Row label={tr("userSettings.kameras")} description={cams.length ? cams.map((d) => d.label || tr("callControls.kamera")).join(" · ") : tr("userSettings.keine_kamera_gefunden_oder_noch")} icon={<Video size={16} className="text-fg-muted" />} />
      </Group>
      <Group title={tr("userSettings.eingabe")}>
        <Row label={tr("userSettings.rauschunterdrueckung")} description={tr("userSettings.filtert_tastatur_luefter_und_hintergrundgeraeusche")}>
          <Switch checked={v.noiseSuppression} label={tr("userSettings.rauschunterdrueckung")} onChange={(x) => { localStorage.setItem("nexus.ns", x ? "1" : "0"); useVoice.setState({ noiseSuppression: x }); }} />
        </Row>
        <Row label={tr("userSettings.eingabemodus")} description={tr("userSettings.in_der_desktop_app_funktioniert")}>
          <Segmented size="sm" value={v.pttKey || recording ? "ptt" : "vad"} onChange={(m) => { if (m === "vad") { localStorage.removeItem("nexus.ptt"); useVoice.setState({ pttKey: null }); setRecording(false); } else setRecording(true); }}
            options={[{ value: "vad", label: tr("userSettings.sprachaktivierung") }, { value: "ptt", label: tr("userSettings.push_to_talk") }]} />
        </Row>
        {(v.pttKey || recording) && (
          <Row label={tr("userSettings.push_to_talk_taste")}>
            <Button kind={recording ? "primary" : "secondary"} size="sm" onClick={() => setRecording(true)}>{recording ? tr("userSettings.taste_druecken") : <><kbd className="kbd">{v.pttKey}</kbd> {tr("userSettings.aendern")}</>}</Button>
          </Row>
        )}
        {v.audioBitrate > 0 && <Row label={tr("userSettings.audioqualitaet_im_aktuellen_kanal")}><span className="text-[13px] text-fg-muted tabular-nums">{Math.round(v.audioBitrate / 1000)} kbps</span></Row>}
      </Group>
      <Group title={tr("callControls.video_hintergrund")} description={tr("userSettings.laeuft_lokal_auf_deinem_geraet")} flush>
        <div className="flex flex-wrap gap-2.5 p-3">
          {bgTile(bg.mode === "none", () => setBg({ mode: "none" }), <span className="text-fg">{tr("userSettings.keiner")}</span>, { background: "var(--bg-3)" })}
          {bgTile(bg.mode === "blur", () => setBg({ mode: "blur", blur: 10 }), "Weichzeichnen", { background: "radial-gradient(circle at 50% 70%, #c9b9a6 0 18%, transparent 19%), linear-gradient(135deg,#5b6a7d,#9aa5b8)" })}
          {bg.mode === "image" && bg.image && bgTile(true, () => setBg(bg), "Eigenes Bild", { background: `url(${bg.image}) center/cover` })}
          <label className="press w-32 h-20 rounded-xl border-2 border-dashed border-[var(--separator)] text-[12px] text-fg-muted flex flex-col items-center justify-center gap-1 cursor-pointer hover:bg-bg-hover">
            <Upload size={15} />{tr("userSettings.eigenes_bild")}<input type="file" accept="image/*" className="hidden" onChange={(e) => setBgFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        {bgFile && <div className="px-3 pb-3"><Button size="sm" onClick={async () => { const url = await uploadAsset(bgFile); setBgFile(null); setBg({ mode: "image", image: url }); }}>{tr("userSettings.name_als_hintergrund_verwenden", { name: bgFile.name })}</Button></div>}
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
            <div className="text-[24px] font-semibold tracking-tight" style={{ fontFamily: "var(--font-display)" }}>{tr("userSettings.nexus_premium_ist_fuer_alle")}</div>
            <div className="opacity-90 text-[14px]">{tr("userSettings.nexus_ist_euer_eigener_server")}</div>
            {me.created_at && <div className="text-[12.5px] mt-1.5 opacity-80">Premium seit {new Date(me.created_at).toLocaleDateString(getLocale())}</div>}
          </div>
        </div>
      </div>
      <Group title={tr("userSettings.enthalten")} flush>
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
  const [scope, setScope] = useState("write"); const [days, setDays] = useState("90");
  const [fresh, setFresh] = useState<string | null>(null);
  const load = async () => setTokens(await api("/me/tokens"));
  useEffect(() => { load(); }, []);
  const origin = (window as any).nexusDesktop?.serverUrl ?? location.origin;
  const create = async () => { const r = await api("/me/tokens", { body: { name, scope, expiresDays: days ? Number(days) : null } }).catch((e) => { toast(e.message); return null; }); if (r) { setFresh(r.token); load(); } };
  const tok = fresh ?? "<DEIN_TOKEN>";
  const copy = (s: string) => { navigator.clipboard.writeText(s); toast(tr("channelSettings.kopiert")); };
  const mcpCmd = `claude mcp add --transport http nexus ${origin}/mcp --header "Authorization: Bearer ${tok}"`;
  const restCmd = `curl -H "Authorization: Bearer ${tok}" ${origin}/api/guilds`;
  const del = async (t: any) => { if (await confirmDialog({ title: `Token „${t.name}“ widerrufen?`, text: tr("userSettings.sessions_die_diesen_token_nutzen"), confirm: tr("userSettings.widerrufen"), danger: true })) { await api(`/me/tokens/${t.id}`, { method: "DELETE" }); load(); } };
  return (
    <div>
      <PageHeader item={item} title={tr("userSettings.api_claude_zugang")} description={tr("userSettings.mit_einem_api_token_arbeiten")} />
      <BridgeStatus />
      <Group title={tr("userSettings.neuer_token")} flush>
        <Pad className="!pb-1">
          <div className="flex gap-2 items-end">
            <div className="flex-1"><Input label={tr("userSettings.token_name")} value={name} onChange={(e: any) => setName(e.target.value)} placeholder={tr("userSettings.z_b_claude_code_laptop")} /></div>
            <Button className="mb-3" onClick={create} disabled={!name.trim()}>{tr("userSettings.token_erstellen")}</Button>
          </div>
          <TokenOptions scope={scope} setScope={setScope} days={days} setDays={setDays} />
        </Pad>
        {fresh && (
          <div className="mx-4 mb-4 rounded-xl p-3 border border-ok/40 bg-ok/10">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-fg-strong mb-2"><Check size={15} className="text-ok" />{tr("userSettings.token_erstellt_wird_nur_jetzt")}</div>
            <div className="flex gap-2 items-center"><code className="flex-1 bg-bg-0 rounded-lg px-3 py-2 break-all text-[12.5px] font-mono text-fg-strong">{fresh}</code><IconButton label={tr("userSettings.token_kopieren")} onClick={() => copy(fresh)}><Copy size={15} /></IconButton></div>
          </div>
        )}
      </Group>
      <Group title={tr("guildSettings.verbinden")} flush>
        <CodeRow icon={<Plug size={14} />} title={tr("userSettings.in_claude_code_hinzufuegen")} code={mcpCmd} onCopy={() => copy(mcpCmd)} />
        <div className="divider-x"><CodeRow icon={<TerminalSquare size={14} />} title="REST-API" code={restCmd} onCopy={() => copy(restCmd)} /></div>
      </Group>
      <Group title={`Aktive Tokens${tokens ? ` (${tokens.length})` : ""}`}>
        {tokens === null && <div className="p-4"><div className="skeleton h-5 w-1/2" /></div>}
        {tokens?.length === 0 && <div className="px-4 py-6 text-center text-[13px] text-fg-muted">{tr("userSettings.noch_keine_tokens_erstelle_oben")}</div>}
        {tokens?.map((t) => (
          <Row key={t.id} label={t.name} description={`${({ read: tr("userSettings.nur_lesen"), write: tr("userSettings.lesen_schreiben"), full: tr("userSettings.voller_zugriff") } as any)[t.scope] ?? t.scope} · ${t.expired ? "abgelaufen" : t.expires_at ? tr("userSettings.gueltig_bis_v", { v: new Date(t.expires_at).toLocaleDateString(getLocale()) }) : "unbegrenzt"} · erstellt ${fmtTime(t.created_at)}${t.last_used_at ? ` · zuletzt genutzt ${fmtTime(t.last_used_at)}` : tr("userSettings.noch_nie_genutzt")}`}
            icon={<span className="w-8 h-8 rounded-lg bg-bg-3 flex items-center justify-center text-fg-muted"><KeyRound size={14} /></span>}>
            <IconButton label={tr("userSettings.token_widerrufen")} tone="danger" onClick={() => del(t)}><Trash2 size={15} /></IconButton>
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
          {tr("userSettings.claude_bruecke_dein_claude_abo")}
          <Badge tone={b.online ? "ok" : "neutral"}>{b.online ? "verbunden" : "nicht verbunden"}</Badge>
          {b.online && b.info?.model && b.info.model !== "abo" && <span className="text-[12px] text-fg-muted font-normal">{tr("guildSettings.modell_model", { model: b.info.model })}</span>}
        </div>
        <p className="text-[13px] text-fg-muted mt-1 leading-relaxed">
          {b.online
            ? tr("userSettings.wenn_du_claude_schreibst_antwortet")
            : tr("userSettings.mit_der_claude_bruecke_laeuft")}
        </p>
      </div>
    </div>
  );
}
