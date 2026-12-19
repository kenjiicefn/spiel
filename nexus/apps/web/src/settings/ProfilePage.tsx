// Einstellungen → Mein Profil: breite Live-Vorschau (Profilkarte, Chat-Zeile, Mitgliederliste) + gruppierte Karten.
// Alle Änderungen sind ein Entwurf; die schwebende Leiste unten speichert oder setzt zurück.
import { t as tr, getLocale } from "../i18n";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Copy, Play, Pause, Smile, X, Bold, Italic, Code, Link2, Eye, Check, AtSign, Volume2, Sparkles } from "lucide-react";
import { useStore, STATUS_LABEL, STATUS_COLOR } from "../store";
import { api } from "../api";
import { Avatar, Input, Textarea, Select, IconButton, Badge, toast } from "../components/ui";
import { uploadAsset } from "../components/Modals";
import { motion, AnimatePresence, springBouncy } from "../design/motion";
import { playUi } from "../design/sounds";
import { renderMarkdown } from "../markdown";
import {
  NAME_FONTS, NAME_EFFECTS, DECORATIONS, PROFILE_EFFECTS, NAMEPLATES,
  DisplayName, GuildTag, ProfileEffect, nameplateBg, nameStyleProps, type NameStyle,
} from "../premium";
import { PageHeader, Group, Row, ChoiceCard, Swatches, DropZone, SaveBar, FieldGrid, type SettingsItem } from "./kit";
import { ProfileCard, ProfileSection } from "./ProfileCard";
import { ImageCropper, type CropKind } from "./ImageCropper";
import { ACCENTS } from "./appearance";

const cx = (...c: unknown[]) => c.filter(Boolean).join(" ");

const THEME_PRESETS: [string, string, string][] = [
  ["Indigo", "#5865f2", "#eb459e"], ["Polarlicht", "#00c2a8", "#7c5cff"], ["Pfirsich", "#ff7e5f", "#feb47b"], ["Lagune", "#2193b0", "#6dd5ed"],
  ["Minze", "#11998e", "#38ef7d"], ["Sonne", "#f7971e", "#ffd200"], ["Nacht", "#8e2de2", "#4a00e0"], ["Graphit", "#3a3d45", "#8e8e98"],
];
const NAME_COLORS = ["#ffffff", "#00c2ff", "#eb459e", "#47e891", "#ffc371", "#ff5f6d", "#8f6bff", "#f0b232"];
const PRONOUNS = ["sie/ihr", "er/ihm", "they/them", "sie/er"];
const STATUS_PRESETS: [string, string][] = [["🎯", "Im Fokus"], ["📞", "In Meetings"], ["🚀", "Am Shippen"], ["☕", "Kurze Pause"], ["🏖️", "Im Urlaub"], ["🤒", "Krank"]];
const EMOJIS = ["😀", "😎", "🤓", "🥳", "😴", "🤒", "🎯", "🚀", "💼", "📞", "💻", "🎧", "☕", "🍕", "🏖️", "✈️", "🏠", "🔥", "✨", "💡", "📚", "🎮", "🎨", "🏋️", "🌱", "❤️", "✅", "⏳", "🛠️", "📈"];

type Draft = {
  displayName: string; pronouns: string; bio: string; accentColor: string; customStatus: string; statusEmoji: string; status: string;
  avatarDecoration: string | null; primary: string; secondary: string; profileEffect: string | null; nameplate: string | null;
  nameStyle: NameStyle; tagGuildId: string | null; entranceSoundId: string | null;
};
const fromMe = (me: any): Draft => ({
  displayName: me.display_name ?? "", pronouns: me.pronouns ?? "", bio: me.bio ?? "", accentColor: me.accent_color ?? "#5865f2",
  customStatus: me.custom_status ?? "", statusEmoji: me.status_emoji ?? "", status: me.status ?? "online",
  avatarDecoration: me.avatar_decoration ?? null, primary: me.profile_theme?.primary ?? "", secondary: me.profile_theme?.secondary ?? "",
  profileEffect: me.profile_effect ?? null, nameplate: me.nameplate ?? null, nameStyle: (me.name_style ?? {}) as NameStyle,
  tagGuildId: me.tag_guild_id ?? null, entranceSoundId: me.entrance_sound_id ?? null,
});
type Img = { file: File; url: string } | "remove" | null;

export default function ProfilePage({ item }: { item: SettingsItem }) {
  const { me, loadMe, guilds } = useStore();
  const [baseline, setBaseline] = useState<Draft>(() => fromMe(me));
  const [f, setF] = useState<Draft>(baseline);
  const [avatar, setAvatar] = useState<Img>(null);
  const [banner, setBanner] = useState<Img>(null);
  const [crop, setCrop] = useState<{ file: File; kind: CropKind } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Draft>) => setF((x) => ({ ...x, ...p }));
  const ns = f.nameStyle;
  const setNs = (p: Partial<NameStyle>) => set({ nameStyle: { ...ns, ...p } });
  const c1 = ns.colors?.[0] ?? "#00c2ff", c2 = ns.colors?.[1] ?? "#eb459e";
  const taggable = guilds.filter((g) => g.tag);
  const sounds = guilds.flatMap((g) => (g.sounds ?? []).filter((s: any) => s.guild_id === g.id).map((s: any) => ({ ...s, guildName: g.name })));
  const dirty = JSON.stringify(f) !== JSON.stringify(baseline) || !!avatar || !!banner;
  // Profil anderswo geändert (z. B. Status in der Seitenleiste): ohne offenen Entwurf übernehmen
  const meKey = JSON.stringify(fromMe(me));
  useEffect(() => { if (!dirty) { const d = fromMe(me); setBaseline(d); setF(d); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [meKey]);

  const pickImage = (file: File, kind: CropKind) => {
    if (file.size > 8 * 1024 * 1024) return toast(tr("settingsProfilePage.das_bild_ist_groesser_als"), { kind: "error" });
    if (file.type === "image/gif") { // GIFs bleiben animiert, darum ohne Zuschnitt
      const v = { file, url: URL.createObjectURL(file) };
      kind === "avatar" ? setAvatar(v) : setBanner(v);
      return;
    }
    setCrop({ file, kind });
  };
  const imgUrl = (i: Img, cur: string | null | undefined) => (i === "remove" ? null : i ? i.url : cur ?? null);
  const avatarUrl = imgUrl(avatar, me.avatar_url), bannerUrl = imgUrl(banner, me.banner_url);

  const reset = () => { const d = fromMe(useStore.getState().me); setBaseline(d); setF(d); setAvatar(null); setBanner(null); playUi("tap"); };
  const save = async () => {
    if (!f.displayName.trim()) return toast(tr("settingsProfilePage.der_anzeigename_darf_nicht_leer"), { kind: "error" });
    setBusy(true);
    try {
      const body: any = {
        displayName: f.displayName.trim(), bio: f.bio, accentColor: f.accentColor, customStatus: f.customStatus, avatarDecoration: f.avatarDecoration,
        profileTheme: f.primary ? { primary: f.primary, secondary: f.secondary || f.primary } : {},
        pronouns: f.pronouns, statusEmoji: f.statusEmoji, profileEffect: f.profileEffect, nameplate: f.nameplate, status: f.status,
        nameStyle: ns.font || ns.effect || ns.colors?.length ? { font: ns.font ?? "default", effect: ns.effect ?? "solid", colors: ns.colors?.length ? ns.colors : ns.effect && ns.effect !== "solid" ? [c1, c2] : [] } : null,
        tagGuildId: f.tagGuildId, entranceSoundId: f.entranceSoundId,
      };
      if (avatar === "remove") body.avatarUrl = null; else if (avatar) body.avatarUrl = await uploadAsset(avatar.file);
      if (banner === "remove") body.bannerUrl = null; else if (banner) body.bannerUrl = await uploadAsset(banner.file);
      await api("/me", { method: "PATCH", body });
      await loadMe();
      { const d = fromMe(useStore.getState().me); setBaseline(d); setF(d); } setAvatar(null); setBanner(null);
      toast(tr("chatChatPanel.gespeichert"), { kind: "success" });
    } catch (e: any) { toast(e.message, { kind: "error" }); } finally { setBusy(false); }
  };

  const tagGuild = taggable.find((g) => g.id === f.tagGuildId);
  const preview = {
    ...me, display_name: f.displayName || me.username, accent_color: f.accentColor, avatar_decoration: f.avatarDecoration, avatar_url: avatarUrl,
    name_style: ns.font || ns.effect || ns.colors?.length ? ns : null, nameplate: f.nameplate, custom_status: f.customStatus, status_emoji: f.statusEmoji,
    guild_tag: tagGuild ? { tag: tagGuild.tag, badge: tagGuild.tag_badge, name: tagGuild.name } : null,
  };
  const theme = f.primary ? { primary: f.primary, secondary: f.secondary || f.primary } : null;

  return (
    <div>
      <PageHeader item={item} title={tr("userSettings.mein_profil")} description={tr("settingsProfilePage.so_sehen_dich_andere_in")} />
      <div className="grid gap-7 @4xl:grid-cols-[minmax(0,1fr)_368px] items-start">
        {/* ---------- Vorschau ---------- */}
        <aside className="@4xl:order-2 @4xl:sticky @4xl:top-4 min-w-0" aria-label={tr("commandPalette.vorschau")}>
          <PreviewStage user={preview} banner={bannerUrl} accent={f.accentColor} theme={theme} effect={f.profileEffect} status={f.status} pronouns={f.pronouns} bio={f.bio} createdAt={me.created_at} />
        </aside>

        {/* ---------- Formular ---------- */}
        <div className="@4xl:order-1 min-w-0">
          <Group title={tr("settingsProfilePage.identitaet")} flush>
            <FieldGrid>
              <Input label={tr("settingsProfilePage.anzeigename")} hint={`${f.displayName.length}/32`} maxLength={32} value={f.displayName} onChange={(e: any) => set({ displayName: e.target.value })} placeholder={me.username} />
              <div className="mb-3">
                <div className="flex items-baseline justify-between mb-1.5 text-[12.5px] font-medium text-fg-muted">{tr("settingsProfilePage.benutzername")}<span className="text-fg-subtle font-normal">{tr("settingsProfilePage.zum_anmelden")}</span></div>
                <div className="field !flex items-center gap-2 !pr-1 !bg-transparent" style={{ borderStyle: "dashed" }}>
                  <AtSign size={14} className="text-fg-subtle shrink-0" />
                  <span className="flex-1 truncate text-fg-strong">{me.username}</span>
                  <IconButton label={tr("settingsProfilePage.benutzernamen_kopieren")} size="sm" onClick={() => { navigator.clipboard?.writeText(me.username); toast(tr("channelSettings.kopiert"), { kind: "success" }); }}><Copy size={13} /></IconButton>
                </div>
              </div>
            </FieldGrid>
            <div className="px-4 pb-4">
              <Input label={tr("settingsProfilePage.pronomen")} hint={`${f.pronouns.length}/40`} maxLength={40} value={f.pronouns} onChange={(e: any) => set({ pronouns: e.target.value })} placeholder={tr("settingsProfilePage.z_b_sie_ihr")} wrapClassName="!mb-2" />
              <div className="flex gap-1.5 flex-wrap">
                {PRONOUNS.map((p) => <Pill key={p} active={f.pronouns === p} onClick={() => set({ pronouns: f.pronouns === p ? "" : p })}>{p}</Pill>)}
              </div>
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.bilder")} flush description={tr("settingsProfilePage.avatar_und_banner_kannst_du")}>
            <div className="p-4 grid gap-4 @xl:grid-cols-[132px_minmax(0,1fr)] items-start">
              <div>
                <div className="section-label text-[12px] mb-2">Avatar</div>
                <DropZone label={tr("settingsProfilePage.avatar_hochladen")} hint="PNG, JPG, GIF" shape="circle" className="w-[116px] h-[116px]" preview={avatarUrl}
                  onFile={(fl) => pickImage(fl, "avatar")} onRemove={() => setAvatar(me.avatar_url ? "remove" : null)}>
                  <Avatar user={{ ...preview, avatar_decoration: null }} size={116} />
                </DropZone>
              </div>
              <div className="min-w-0">
                <div className="section-label text-[12px] mb-2">Banner</div>
                <DropZone label={tr("guildSettings.banner_hochladen")} hint={tr("guildSettings.breites_bild_ideal_1500_500")} className="w-full aspect-[3/1] max-h-[150px]" preview={bannerUrl}
                  style={bannerUrl ? undefined : { background: `linear-gradient(135deg, ${f.accentColor}, color-mix(in oklab, ${f.accentColor} 55%, #000))` }}
                  onFile={(fl) => pickImage(fl, "banner")} onRemove={() => setBanner(me.banner_url ? "remove" : null)} />
              </div>
            </div>
            <div className="divider-x">
              <Row label={tr("settingsProfilePage.bannerfarbe")} description={tr("settingsProfilePage.wird_gezeigt_solange_du_kein")}>
                <Swatches label={tr("settingsProfilePage.bannerfarbe")} value={f.accentColor} onChange={(v) => v && set({ accentColor: v })} colors={ACCENTS.slice(0, 7).map((a) => a.color)} />
              </Row>
            </div>
          </Group>

          <BioEditor value={f.bio} onChange={(bio) => set({ bio })} />

          <Group title={tr("settingsProfilePage.status_aktivitaet")} flush>
            <div className="grid grid-cols-2 @xl:grid-cols-4 gap-1.5 p-2.5">
              {(["online", "idle", "dnd", "invisible"] as const).map((s) => (
                <button key={s} type="button" onClick={() => set({ status: s })} aria-pressed={f.status === s}
                  className={cx("press flex items-center gap-2 h-10 px-3 rounded-[10px] text-[13px] font-medium transition-colors", f.status === s ? "bg-bg-active text-fg-strong" : "text-fg hover:bg-bg-hover")}
                  style={f.status === s ? { boxShadow: "inset 0 0 0 1px var(--separator)" } : undefined}>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: STATUS_COLOR[s] }} /><span className="truncate">{STATUS_LABEL[s]}</span>
                  {f.status === s && <Check size={14} className="ml-auto text-brand shrink-0" />}
                </button>
              ))}
            </div>
            <div className="divider-x p-4">
              <div className="text-[12.5px] font-medium text-fg-muted mb-1.5">{tr("settingsProfilePage.eigener_status")}</div>
              <div className="flex gap-2 items-center">
                <EmojiButton value={f.statusEmoji} onChange={(statusEmoji) => set({ statusEmoji })} />
                <Input value={f.customStatus} maxLength={128} onChange={(e: any) => set({ customStatus: e.target.value })} placeholder={tr("profile.workingOn")} aria-label={tr("settingsProfilePage.eigener_status")} wrapClassName="!mb-0 flex-1" />
                {(f.customStatus || f.statusEmoji) && <IconButton label={tr("settingsProfilePage.status_loeschen")} onClick={() => set({ customStatus: "", statusEmoji: "" })}><X size={15} /></IconButton>}
              </div>
              <div className="flex gap-1.5 flex-wrap mt-2.5">
                {STATUS_PRESETS.map(([e, t]) => <Pill key={t} active={f.customStatus === t && f.statusEmoji === e} onClick={() => set({ customStatus: t, statusEmoji: e })}><span className="mr-1">{e}</span>{t}</Pill>)}
              </div>
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.profil_theme")} flush description={tr("settingsProfilePage.farbiger_rahmen_um_deine_profilkarte")}>
            <div className="grid grid-cols-3 @xl:grid-cols-5 gap-1.5 p-2.5">
              <ChoiceCard selected={!f.primary} onClick={() => set({ primary: "", secondary: "" })} layoutGroup="pt-tile" label={tr("settingsProfilePage.kein_theme")}>
                <MiniCard accent={f.accentColor} />
                <TileLabel>{tr("settingsProfilePage.ohne")}</TileLabel>
              </ChoiceCard>
              {THEME_PRESETS.map(([l, a, b]) => (
                <ChoiceCard key={l} selected={f.primary === a && f.secondary === b} onClick={() => set({ primary: a, secondary: b })} layoutGroup="pt-tile" label={`Theme ${l}`}>
                  <MiniCard accent={f.accentColor} ring={[a, b]} />
                  <TileLabel>{l}</TileLabel>
                </ChoiceCard>
              ))}
            </div>
            <div className="divider-x">
              <Row label={tr("settingsProfilePage.eigene_farben")} description={tr("settingsProfilePage.oben_und_unten_im_verlauf")}>
                <ColorPick label={tr("settingsProfilePage.profil_theme_primaer")} value={f.primary || "#5865f2"} onChange={(v) => set({ primary: v, secondary: f.secondary || "#eb459e" })} />
                <ColorPick label={tr("settingsProfilePage.profil_theme_sekundaer")} value={f.secondary || "#eb459e"} onChange={(v) => set({ secondary: v, primary: f.primary || "#5865f2" })} />
              </Row>
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.anzeigenamen_stil")} flush action={(ns.font || ns.effect || ns.colors?.length) ? <button className="text-[12px] text-fg-muted hover:text-fg" onClick={() => set({ nameStyle: {} })}>{tr("modals.zuruecksetzen")}</button> : undefined}>
            <div className="px-4 pt-3.5 text-[12.5px] font-medium text-fg-muted">{tr("invoicesSettings.schrift")}</div>
            <div className="grid grid-cols-2 @xl:grid-cols-4 gap-1.5 p-2.5">
              {Object.entries(NAME_FONTS).map(([k, v]) => (
                <ChoiceCard key={k} selected={(ns.font ?? "default") === k} onClick={() => setNs({ font: k })} layoutGroup="font-tile" label={v.label}>
                  <div className="h-12 rounded-[10px] bg-bg-0/60 flex items-center justify-center px-2 overflow-hidden" style={{ boxShadow: "inset 0 0 0 1px var(--separator)" }}>
                    <span className="truncate text-[16px] font-semibold text-fg-strong" style={{ fontFamily: v.css, fontSize: k === "pixel" ? 11 : 16 }}>{f.displayName || me.username}</span>
                  </div>
                  <TileLabel>{v.label}</TileLabel>
                </ChoiceCard>
              ))}
            </div>
            <div className="px-4 pt-2 text-[12.5px] font-medium text-fg-muted divider-x">{tr("settingsProfilePage.effekt")}</div>
            <div className="grid grid-cols-3 @xl:grid-cols-6 gap-1.5 p-2.5">
              {Object.entries(NAME_EFFECTS).map(([k, l]) => {
                const p = nameStyleProps({ font: ns.font, effect: k, colors: k === "solid" ? [c1] : [c1, c2] });
                return (
                  <ChoiceCard key={k} selected={(ns.effect ?? "solid") === k} onClick={() => setNs({ effect: k })} layoutGroup="fx-tile" label={l}>
                    <div className="h-12 rounded-[10px] bg-bg-0/60 flex items-center justify-center px-2 overflow-hidden" style={{ boxShadow: "inset 0 0 0 1px var(--separator)" }}>
                      <span className={cx("truncate text-[15px] font-bold", p.className)} style={p.style}>Aa</span>
                    </div>
                    <TileLabel>{l}</TileLabel>
                  </ChoiceCard>
                );
              })}
            </div>
            <div className="divider-x">
              <Row label={tr("socialCampaigns.farbe")} description={ns.effect && ns.effect !== "solid" ? tr("settingsProfilePage.zwei_farben_fuer_verlauf_und") : tr("settingsProfilePage.ohne_eigene_farbe_gilt_die")}>
                <div className="flex flex-col gap-2 items-end">
                  <Swatches label={tr("settingsProfilePage.namensfarbe_1")} value={ns.colors?.[0] ?? null} allowNone noneLabel="Rolle" colors={NAME_COLORS.slice(0, 6)}
                    onChange={(v) => setNs({ colors: v ? (ns.effect && ns.effect !== "solid" ? [v, c2] : [v]) : [] })} />
                  {ns.effect && ns.effect !== "solid" && <Swatches label={tr("settingsProfilePage.namensfarbe_2")} value={c2} colors={NAME_COLORS.slice(2, 8)} onChange={(v) => v && setNs({ colors: [c1, v] })} />}
                </div>
              </Row>
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.avatar_deko")} flush>
            <div className="grid grid-cols-4 @xl:grid-cols-6 gap-1.5 p-2.5">
              {DECORATIONS.map((d) => (
                <ChoiceCard key={String(d.id)} selected={f.avatarDecoration === d.id} onClick={() => set({ avatarDecoration: d.id })} layoutGroup="deco-tile" label={`Deko ${d.label}`}>
                  <div className="h-[72px] rounded-[10px] flex items-center justify-center" style={{ background: "color-mix(in oklab, var(--bg-0) 60%, transparent)", boxShadow: "inset 0 0 0 1px var(--separator)" }}>
                    <Avatar user={{ ...preview, avatar_decoration: d.id }} size={44} />
                  </div>
                  <TileLabel>{d.label}</TileLabel>
                </ChoiceCard>
              ))}
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.profileffekt")} flush description={tr("settingsProfilePage.animierte_ebene_ueber_deiner_profilkarte")}>
            <div className="grid grid-cols-3 @xl:grid-cols-5 gap-1.5 p-2.5">
              {PROFILE_EFFECTS.map((e) => (
                <ChoiceCard key={String(e.id)} selected={f.profileEffect === e.id} onClick={() => set({ profileEffect: e.id })} layoutGroup="pe-tile" label={`Profileffekt ${e.label}`}>
                  <div className="relative h-[64px] rounded-[10px] overflow-hidden" style={{ background: `linear-gradient(150deg, color-mix(in oklab, ${f.accentColor} 70%, #000), color-mix(in oklab, ${f.accentColor} 25%, #000))` }}>
                    <ProfileEffect effect={e.id} />
                    <span className="absolute inset-0 flex items-center justify-center text-white/85 text-[20px] drop-shadow">{e.glyphs[0] ?? "–"}</span>
                  </div>
                  <TileLabel>{e.label}</TileLabel>
                </ChoiceCard>
              ))}
            </div>
          </Group>

          <Group title={tr("settingsProfilePage.namensschild")} flush description={tr("settingsProfilePage.hintergrund_deines_eintrags_in_der")}>
            <div className="grid grid-cols-2 @xl:grid-cols-3 gap-1.5 p-2.5">
              {NAMEPLATES.map((n) => (
                <ChoiceCard key={String(n.id)} selected={f.nameplate === n.id} onClick={() => set({ nameplate: n.id })} layoutGroup="np-tile" label={`Namensschild ${n.label}`}>
                  <div className="h-11 rounded-[10px] flex items-center gap-2 px-2.5 overflow-hidden" style={{ background: n.id ? n.bg : "color-mix(in oklab, var(--bg-0) 60%, transparent)", boxShadow: "inset 0 0 0 1px var(--separator)" }}>
                    <Avatar user={preview} size={24} />
                    <span className="truncate text-[12.5px] font-medium text-fg-strong"><DisplayName user={preview} /></span>
                  </div>
                  <TileLabel>{n.label}</TileLabel>
                </ChoiceCard>
              ))}
            </div>
          </Group>

          <Group title={tr("guildSettings.server_tag")} description={taggable.length ? tr("settingsProfilePage.der_tag_steht_neben_deinem") : tr("settingsProfilePage.noch_kein_server_hat_einen")}>
            <Row label={tr("settingsProfilePage.tag_tragen")} description={tr("settingsProfilePage.nur_server_in_denen_du")}>
              {tagGuild && <span className="hidden @lg:inline-flex"><GuildTag tag={{ tag: tagGuild.tag!, badge: tagGuild.tag_badge, name: tagGuild.name }} /></span>}
              <div className="w-56 [&>div]:!mb-0">
                <Select value={f.tagGuildId ?? ""} onChange={(e: any) => set({ tagGuildId: e.target.value || null })} aria-label={tr("guildSettings.server_tag")} disabled={!taggable.length}>
                  <option value="">{tr("settingsProfilePage.kein_tag")}</option>
                  {taggable.map((g) => <option key={g.id} value={g.id}>{g.tag_badge ?? ""} {g.tag} · {g.name}</option>)}
                </Select>
              </div>
            </Row>
          </Group>

          <SoundPicker sounds={sounds} value={f.entranceSoundId} onChange={(entranceSoundId) => set({ entranceSoundId })} />

          <SaveBar dirty={dirty} busy={busy} onSave={save} onReset={reset} />
        </div>
      </div>
      {crop && <ImageCropper file={crop.file} kind={crop.kind} onCancel={() => setCrop(null)}
        onDone={(file) => { const v = { file, url: URL.createObjectURL(file) }; crop.kind === "avatar" ? setAvatar(v) : setBanner(v); setCrop(null); }} />}
    </div>
  );
}

// ---------------------------------------------------------------- Vorschau
function PreviewStage({ user, banner, accent, theme, effect, status, pronouns, bio, createdAt }: {
  user: any; banner: string | null; accent: string; theme: { primary: string; secondary: string } | null; effect: string | null; status: string; pronouns: string; bio: string; createdAt?: string;
}) {
  const bioHtml = useMemo(() => (bio ? renderMarkdown(bio) : ""), [bio]);
  const time = new Date().toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" });
  return (
    <div className="rounded-[20px] p-4 @4xl:p-5 relative overflow-hidden" style={{ background: "radial-gradient(120% 70% at 0% 0%, color-mix(in oklab, var(--brand) 22%, transparent), transparent 60%), radial-gradient(90% 70% at 100% 100%, color-mix(in oklab, " + accent + " 20%, transparent), transparent 60%), color-mix(in oklab, var(--bg-1) 70%, transparent)", boxShadow: "inset 0 0 0 1px var(--separator)" }}>
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="section-label text-[12px] flex items-center gap-1.5"><Eye size={13} />{tr("settingsProfilePage.live_vorschau")}</div>
        <Badge tone="brand"><Sparkles size={10} />{tr("settingsProfilePage.so_sehen_dich_andere")}</Badge>
      </div>
      <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-1 items-start">
        <ProfileCard user={user} banner={banner} accent={accent} theme={theme} effect={effect} status={status} pronouns={pronouns} badges={[["💎", "Nexus Premium"]]} compact>
          {(bio || createdAt) && (
            <div className="mt-3 glass-subtle rounded-xl p-3 space-y-3">
              {bio && <ProfileSection title={tr("modals.ueber_mich")}><div className="md break-words" dangerouslySetInnerHTML={{ __html: bioHtml }} /></ProfileSection>}
              {createdAt && <ProfileSection title={tr("userSettings.dabei_seit")}>{new Date(createdAt).toLocaleDateString(getLocale(), { day: "numeric", month: "long", year: "numeric" })}</ProfileSection>}
            </div>
          )}
        </ProfileCard>
        <div className="space-y-4 min-w-0">
          <div>
            <div className="text-[11.5px] font-medium text-fg-subtle mb-1.5 px-0.5">{tr("settingsProfilePage.im_chat")}</div>
            <div className="pane !rounded-[14px] px-3 py-3 flex gap-3">
              <Avatar user={user} size={38} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="text-[14px] font-semibold"><DisplayName user={user} /></span>
                  <GuildTag tag={user.guild_tag} />
                  <span className="text-[11px] text-fg-subtle">{tr("settingsProfilePage.heute_um_time", { time })}</span>
                </div>
                <div className="text-[13.5px] text-fg mt-0.5">{tr("settingsProfilePage.moin_zusammen_das_angebot_fuer")}</div>
              </div>
            </div>
          </div>
          <div>
            <div className="text-[11.5px] font-medium text-fg-subtle mb-1.5 px-0.5">{tr("settingsProfilePage.in_der_mitgliederliste")}</div>
            <div className="pane !rounded-[14px] p-1.5">
              <div className="flex items-center gap-2.5 px-2 h-11 rounded-[10px]" style={{ background: nameplateBg(user.nameplate) }}>
                <Avatar user={user} size={32} status={status === "invisible" ? "offline" : status} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium flex items-center gap-1 text-fg"><DisplayName user={user} className="truncate" /><GuildTag tag={user.guild_tag} /></div>
                  {(user.custom_status || user.status_emoji) && <div className="text-[11.5px] text-fg-subtle truncate">{user.status_emoji && <span className="mr-1">{user.status_emoji}</span>}{user.custom_status}</div>}
                </div>
              </div>
              <div className="flex items-center gap-2.5 px-2 h-11 opacity-45">
                <span className="w-8 h-8 rounded-full bg-bg-3" /><span className="h-2.5 w-24 rounded-full bg-bg-3" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Über mich
function BioEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const html = useMemo(() => (value.trim() ? renderMarkdown(value) : ""), [value]);
  const wrap = (a: string, b = a, ph = "Text") => {
    const t = ref.current; if (!t) return;
    const s = t.selectionStart, e = t.selectionEnd, sel = value.slice(s, e) || ph;
    const next = (value.slice(0, s) + a + sel + b + value.slice(e)).slice(0, 190);
    onChange(next);
    requestAnimationFrame(() => { t.focus(); t.setSelectionRange(s + a.length, s + a.length + sel.length); });
  };
  const n = value.length;
  return (
    <Group title={tr("modals.ueber_mich")} flush description={tr("settingsProfilePage.markdown_geht_fett_kursiv_code")}>
      <div className="flex items-center gap-0.5 px-2 pt-2">
        <IconButton label={tr("settingsProfilePage.fett")} size="sm" onClick={() => wrap("**")}><Bold size={14} /></IconButton>
        <IconButton label={tr("settingsProfilePage.kursiv")} size="sm" onClick={() => wrap("*")}><Italic size={14} /></IconButton>
        <IconButton label="Code" size="sm" onClick={() => wrap("`")}><Code size={14} /></IconButton>
        <IconButton label="Link" size="sm" onClick={() => wrap("[", "](https://)", "Linktext")}><Link2 size={14} /></IconButton>
        <span className={cx("ml-auto pr-2 text-[12px] tabular-nums transition-colors", n >= 190 ? "text-danger font-semibold" : n > 160 ? "text-warn" : "text-fg-subtle")}>{n}/190</span>
      </div>
      <div className="px-4 pt-1">
        <Textarea ref={ref} aria-label={tr("modals.ueber_mich")} rows={4} maxLength={190} value={value} onChange={(e: any) => onChange(e.target.value)} placeholder={tr("settingsProfilePage.erzaehl_kurz_wer_du_bist")} />
      </div>
      <div className="divider-x px-4 py-3">
        <div className="text-[11.5px] font-medium text-fg-subtle mb-1">{tr("commandPalette.vorschau")}</div>
        {html ? <div className="md text-[13.5px] text-fg break-words" dangerouslySetInnerHTML={{ __html: html }} /> : <div className="text-[13px] text-fg-subtle italic">{tr("settingsProfilePage.noch_nichts_geschrieben")}</div>}
      </div>
    </Group>
  );
}

// ---------------------------------------------------------------- Eintrittssound
function SoundPicker({ sounds, value, onChange }: { sounds: any[]; value: string | null; onChange: (v: string | null) => void }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  const play = (s: any) => {
    audio.current?.pause();
    if (playing === s.id) { setPlaying(null); return; }
    const a = new Audio(s.url); a.volume = 0.6; audio.current = a; setPlaying(s.id);
    a.onended = () => setPlaying(null); a.play().catch(() => setPlaying(null));
  };
  return (
    <Group title={tr("settingsProfilePage.eintrittssound")} flush description={sounds.length ? tr("settingsProfilePage.spielt_fuer_alle_wenn_du") : tr("settingsProfilePage.noch_keine_sounds_lade_sie")}>
      <div className="grid grid-cols-2 @xl:grid-cols-3 gap-1.5 p-2.5">
        <ChoiceCard selected={!value} onClick={() => onChange(null)} layoutGroup="snd-tile" label={tr("settingsProfilePage.kein_eintrittssound")}>
          <div className="h-12 rounded-[10px] flex items-center gap-2.5 px-3 text-fg-muted" style={{ boxShadow: "inset 0 0 0 1px var(--separator)" }}>
            <Volume2 size={16} /><span className="text-[13px] font-medium">{tr("settingsProfilePage.kein_sound")}</span>
          </div>
        </ChoiceCard>
        {sounds.map((s) => (
          <div key={s.id} className="relative">
            <ChoiceCard selected={value === s.id} onClick={() => onChange(s.id)} layoutGroup="snd-tile" label={`Eintrittssound ${s.name}`} className="w-full">
              <div className="h-12 rounded-[10px] flex items-center gap-2.5 pl-3 pr-10" style={{ boxShadow: "inset 0 0 0 1px var(--separator)" }}>
                <span className="text-[18px] leading-none">{s.emoji}</span>
                <span className="min-w-0"><span className="block truncate text-[13px] font-medium text-fg-strong">{s.name}</span><span className="block truncate text-[11px] text-fg-subtle">{s.guildName}</span></span>
              </div>
            </ChoiceCard>
            <IconButton label={playing === s.id ? tr("sounds.stop", { name: s.name }) : tr("sounds.listenTo", { name: s.name })} size="sm" onClick={() => play(s)} className="!absolute right-3 top-1/2 -translate-y-1/2" active={playing === s.id}>
              {playing === s.id ? <Pause size={13} /> : <Play size={13} />}
            </IconButton>
          </div>
        ))}
      </div>
    </Group>
  );
}

// ---------------------------------------------------------------- Kleinteile
const TileLabel = ({ children }: { children: ReactNode }) => <div className="text-[12px] text-center mt-1.5 mb-0.5 text-fg font-medium truncate">{children}</div>;

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx("press h-7 px-3 rounded-full text-[12.5px] font-medium transition-colors border", active ? "bg-brand text-brand-fg border-transparent shadow-1" : "bg-bg-3/70 text-fg border-[var(--separator)] hover:bg-bg-active")}>{children}</button>
  );
}

function MiniCard({ accent, ring }: { accent: string; ring?: [string, string] }) {
  return (
    <div className="h-[72px] rounded-[11px] p-[2.5px]" style={{ background: ring ? `linear-gradient(160deg, ${ring[0]}, ${ring[1]})` : "var(--separator)" }}>
      <div className="h-full rounded-[9px] overflow-hidden flex flex-col" style={{ background: "var(--bg-2)" }}>
        <div className="h-[26px]" style={{ background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent} 55%, #000))` }} />
        <div className="px-2 -mt-2.5 flex items-end gap-1.5">
          <span className="w-5 h-5 rounded-full bg-bg-3" style={{ boxShadow: "0 0 0 2px var(--bg-2)" }} />
        </div>
        <span className="mx-2 mt-1.5 h-1.5 w-10 rounded-full bg-fg-muted/40" />
        <span className="mx-2 mt-1 h-1.5 w-7 rounded-full bg-fg-muted/25" />
      </div>
    </div>
  );
}

function ColorPick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="press relative inline-flex items-center gap-2 h-8 pl-1 pr-3 rounded-full cursor-pointer bg-bg-3 border border-[var(--separator)] text-[12.5px] font-medium text-fg-strong" title={label}>
      <span className="w-6 h-6 rounded-full" style={{ background: value, boxShadow: "inset 0 0 0 1px rgb(0 0 0 / .15)" }} />
      <span className="font-mono text-[11.5px] uppercase">{value}</span>
      <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
    </label>
  );
}

function EmojiButton({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    document.addEventListener("mousedown", h); window.addEventListener("keydown", k, true);
    return () => { document.removeEventListener("mousedown", h); window.removeEventListener("keydown", k, true); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={tr("settingsProfilePage.status_emoji_waehlen")} aria-expanded={open} onClick={() => setOpen(!open)}
        className="press w-10 h-10 rounded-[10px] flex items-center justify-center text-[19px] bg-bg-3 border border-[var(--separator)] hover:bg-bg-active">
        {value || <Smile size={17} className="text-fg-muted" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div data-esc-layer="" className="absolute z-40 left-0 top-12 glass-strong rounded-2xl p-2 w-[268px]" initial={{ opacity: 0, scale: 0.94, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={springBouncy}>
            <div className="grid grid-cols-8 gap-0.5">
              {EMOJIS.map((e) => (
                <button key={e} type="button" onClick={() => { onChange(e); setOpen(false); }} aria-label={`Emoji ${e}`}
                  className={cx("press w-7 h-7 rounded-lg text-[17px] flex items-center justify-center hover:bg-bg-hover", value === e && "bg-bg-active")}>{e}</button>
              ))}
            </div>
            <div className="divider-x mt-2 pt-2 flex items-center gap-2">
              <input aria-label={tr("settingsProfilePage.eigenes_emoji")} maxLength={8} placeholder={tr("settingsProfilePage.eigenes")} className="field !h-7 !py-0 !text-[12.5px] flex-1" onKeyDown={(e) => { const v = (e.target as HTMLInputElement).value.trim(); if (e.key === "Enter" && v) { onChange(v); setOpen(false); } }} />
              {value && <button type="button" onClick={() => { onChange(""); setOpen(false); }} className="text-[12px] text-fg-muted hover:text-fg">{tr("callRoster.entfernen")}</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
