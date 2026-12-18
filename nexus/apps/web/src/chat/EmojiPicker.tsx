// Emoji-Picker: Suche, Kategorien, zuletzt benutzt, Server-Emojis (überall nutzbar) und Sticker.
import { t as tr } from "../i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Clock, Sparkles, Sticker as StickerIcon, Zap } from "lucide-react";
import { useStore } from "../store";
import { motion, springSnappy } from "../design/motion";
import { EMOJI_CATS, getRecentEmojis, pushRecentEmoji } from "./emojiData";
import { NEXUS_STICKERS } from "../sound/nexusStickers";

export function EmojiGlyph({ e, emojis, size = 16 }: { e: string; emojis: any[]; size?: number }) {
  const custom = e.match(/^:([\w]+):$/);
  if (custom) { const em = emojis.find((x) => x.name === custom[1]); if (em) return <img src={em.url} alt={e} style={{ width: size, height: size }} className="object-contain" />; }
  return <span style={{ fontSize: size, lineHeight: 1 }}>{e}</span>;
}

type Section = { id: string; label: string; icon: React.ReactNode; items: { e: string; label: string; url?: string }[] };

export function EmojiPicker({ onPick, onClose, allowSuper, stickers, onSticker, initialTab = "emoji" }: {
  onPick: (e: string, sup?: boolean) => void; onClose: () => void; allowSuper?: boolean; stickers?: boolean; onSticker?: (s: any) => void; initialTab?: "emoji" | "sticker";
}) {
  const allEmojis = useStore((s) => s.allEmojis);
  const [sup, setSup] = useState(false);
  const [tab, setTab] = useState<"emoji" | "sticker">(initialTab);
  const [q, setQ] = useState("");
  const [hover, setHover] = useState<{ e: string; label: string; url?: string } | null>(null);
  const [activeCat, setActiveCat] = useState<string>("");
  const scroller = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { search.current?.focus({ preventScroll: true }); }, [tab]);

  const custom = allEmojis.filter((e) => e.kind === "emoji");
  const stick = allEmojis.filter((e) => e.kind === "sticker");

  const sections: Section[] = useMemo(() => {
    const recent = getRecentEmojis();
    const s: Section[] = [];
    if (recent.length) s.push({
      id: "recent", label: tr("chatEmojiPicker.zuletzt_benutzt"), icon: <Clock size={15} />,
      items: recent.map((e) => { const c = e.match(/^:(\w+):$/); const em = c && custom.find((x) => x.name === c[1]); return { e, label: c ? e : (EMOJI_CATS.flatMap((x) => x.items).find((x) => x.e === e)?.k.split(" ")[0] ?? e), url: em?.url }; }).filter((x) => !x.e.startsWith(":") || x.url),
    });
    if (custom.length) s.push({ id: "server", label: tr("chatEmojiPicker.server_emojis_ueberall_nutzbar"), icon: <Sparkles size={15} />, items: custom.map((e) => ({ e: `:${e.name}:`, label: `:${e.name}: · ${e.guild_name ?? ""}`, url: e.url })) });
    for (const c of EMOJI_CATS) s.push({ id: c.id, label: c.label, icon: <span className="text-[15px] leading-none grayscale-[.2]">{c.icon}</span>, items: c.items.map((x) => ({ e: x.e, label: x.k.split(" ")[0] })) });
    return s;
  }, [allEmojis]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    const out: Section["items"] = [];
    for (const e of custom) if (e.name.toLowerCase().includes(s)) out.push({ e: `:${e.name}:`, label: `:${e.name}:`, url: e.url });
    for (const c of EMOJI_CATS) for (const x of c.items) if (x.k.split(" ").some((w) => w.startsWith(s))) out.push({ e: x.e, label: x.k.split(" ")[0] });
    for (const c of EMOJI_CATS) for (const x of c.items) if (!out.some((o) => o.e === x.e) && x.k.includes(s)) out.push({ e: x.e, label: x.k.split(" ")[0] });
    return out;
  }, [q, allEmojis]);

  void onClose; // Schließen übernimmt der umgebende Floating-Container
  const pick = (e: string) => { pushRecentEmoji(e); onPick(e, sup); };

  const onScroll = () => {
    const el = scroller.current; if (!el) return;
    const heads = [...el.querySelectorAll<HTMLElement>("[data-cat]")];
    let cur = heads[0]?.dataset.cat ?? "";
    const top = el.getBoundingClientRect().top;
    for (const h of heads) if (h.getBoundingClientRect().top - top <= 12) cur = h.dataset.cat!;
    setActiveCat(cur);
  };
  useEffect(() => { onScroll(); }, [sections, results]);
  const jump = (id: string) => {
    setQ("");
    requestAnimationFrame(() => {
      const el = scroller.current?.querySelector<HTMLElement>(`[data-cat="${id}"]`);
      const sc = scroller.current;
      if (el && sc) sc.scrollTo({ top: sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top, behavior: "smooth" });
    });
  };

  const Cell = ({ it }: { it: Section["items"][number] }) => (
    <button type="button" className="press w-9 h-9 rounded-[10px] flex items-center justify-center hover:bg-bg-active text-[24px] leading-none"
      onMouseEnter={() => setHover(it)} onClick={() => pick(it.e)} aria-label={it.label} data-emoji={it.e}>
      {it.url ? <img src={it.url} alt={it.e} className="w-7 h-7 object-contain" /> : it.e}
    </button>
  );

  return (
    <div className="glass-strong rounded-2xl w-[356px] overflow-hidden flex flex-col" role="dialog" aria-label={tr("chatEmojiPicker.emoji_auswahl")}
      onKeyDown={(e) => { if (e.key === "Enter" && results?.[0]) { e.preventDefault(); pick(results[0].e); } }}>
      <div className="flex items-center gap-1 px-2.5 pt-2.5">
        {stickers ? (
          <div className="inline-flex p-0.5 rounded-[10px] bg-bg-3">
            {(["emoji", "sticker"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTab(t)} className={`relative h-7 px-3 text-[12.5px] font-medium rounded-lg ${tab === t ? "text-fg-strong" : "text-fg-muted hover:text-fg"}`}>
                {tab === t && <motion.span layoutId="ep-tab" className="absolute inset-0 rounded-lg shadow-1" style={{ background: "var(--glass-strong)" }} transition={springSnappy} />}
                <span className="relative flex items-center gap-1.5">{t === "emoji" ? "Emoji" : <><StickerIcon size={13} />{tr("chatComposer.sticker")}</>}</span>
              </button>
            ))}
          </div>
        ) : <div className="text-[13px] font-semibold text-fg-strong px-1">{tr("chatEmojiPicker.reagieren")}</div>}
        <div className="flex-1" />
        {allowSuper && (
          <button type="button" onClick={() => setSup(!sup)} title={tr("chatEmojiPicker.super_reaktion_mit_grosser_animation")}
            className={`press h-7 px-2.5 rounded-lg text-[12px] font-semibold flex items-center gap-1 transition-colors ${sup ? "text-[#1a1200] shadow-1" : "text-warn hover:bg-warn/10"}`}
            style={sup ? { background: "linear-gradient(135deg,#ffd76a,#ffb340)" } : undefined}>
            <Zap size={13} fill={sup ? "currentColor" : "none"} />{tr("chatEmojiPicker.super_reaktion")}
          </button>
        )}
      </div>

      {tab === "emoji" ? (
        <>
          <div className="px-2.5 pt-2">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
              <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("chatEmojiPicker.emoji_suchen")} className="field !h-8 !py-1 !pl-8 !text-[13px]" />
            </div>
          </div>
          {!results && (
            <div className="flex items-center gap-0.5 px-2 pt-2 pb-1 border-b border-[var(--separator)]">
              {sections.map((s) => (
                <button key={s.id} type="button" title={s.label} onClick={() => jump(s.id)}
                  className={`relative flex-1 h-7 rounded-lg flex items-center justify-center transition-colors ${activeCat === s.id ? "text-fg-strong" : "text-fg-subtle hover:text-fg"}`}>
                  {activeCat === s.id && <motion.span layoutId="ep-cat" className="absolute inset-0 rounded-lg bg-bg-active" transition={springSnappy} />}
                  <span className="relative">{s.icon}</span>
                </button>
              ))}
            </div>
          )}
          <div ref={scroller} onScroll={onScroll} className="h-[272px] overflow-y-auto px-2 pb-2 relative">
            {results ? (
              results.length ? (
                <div className="pt-2 grid grid-cols-9 gap-0.5">{results.map((it) => <Cell key={it.e} it={it} />)}</div>
              ) : <div className="h-full flex flex-col items-center justify-center text-center text-fg-muted text-[13px] gap-1"><span className="text-3xl">🔍</span>{tr("chatEmojiPicker.nichts_gefunden_fuer_q", { q })}</div>
            ) : sections.map((s) => (
              <div key={s.id}>
                <div data-cat={s.id} className="section-label pt-2.5 pb-1 px-1">{s.label}</div>
                <div className="grid grid-cols-9 gap-0.5">{s.items.map((it) => <Cell key={it.e} it={it} />)}</div>
              </div>
            ))}
          </div>
          <div className="h-11 px-3 flex items-center gap-2.5 border-t border-[var(--separator)] bg-bg-1">
            {hover ? <>
              <span className="w-7 h-7 flex items-center justify-center text-[24px] leading-none">{hover.url ? <img src={hover.url} className="w-7 h-7 object-contain" /> : hover.e}</span>
              <span className="text-[13px] text-fg-strong font-medium truncate">{hover.label}</span>
            </> : <span className="text-[12.5px] text-fg-subtle">{allowSuper ? tr("chatEmojiPicker.waehle_eine_reaktion") : tr("chatEmojiPicker.waehle_ein_emoji")}</span>}
          </div>
        </>
      ) : (
        <StickerTab stickers={stick} onSticker={onSticker} />
      )}
    </div>
  );
}

/** Sticker-Tab: eingebautes Paket „Nexus“ (Maskottchen Nexi) oben, darunter Server-Sticker nach Server gruppiert. */
function StickerTab({ stickers, onSticker }: { stickers: any[]; onSticker?: (s: any) => void }) {
  const [q, setQ] = useState("");
  const [hover, setHover] = useState<{ name: string; url: string; group: string } | null>(null);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => { search.current?.focus({ preventScroll: true }); }, []);
  const query = q.trim().toLowerCase();
  const groups = useMemo(() => {
    const out: { id: string; label: string; icon?: string; items: { id: string; name: string; url: string; keywords: string }[] }[] = [];
    out.push({ id: "nexus", label: "Nexus", icon: "/stickers/nexus/hallo.svg", items: NEXUS_STICKERS });
    const byGuild = new Map<string, any[]>();
    for (const s of stickers) { const k = s.guild_name ?? "Server"; byGuild.set(k, [...(byGuild.get(k) ?? []), s]); }
    for (const [g, list] of byGuild) out.push({ id: "g:" + g, label: g, items: list.map((s) => ({ id: s.id, name: s.name, url: s.url, keywords: "" })) });
    return out.map((g) => ({ ...g, items: g.items.filter((s) => !query || s.name.toLowerCase().includes(query) || s.keywords.includes(query)) })).filter((g) => g.items.length);
  }, [stickers, query]);
  const send = (s: { id: string; name: string; url: string }) => onSticker?.({ id: s.id, name: s.name, url: s.url });
  return (
    <>
      <div className="px-2.5 pt-2">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
          <input ref={search} value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("chatEmojiPicker.sticker_suchen")} className="field !h-8 !py-1 !pl-8 !text-[13px]"
            onKeyDown={(e) => { if (e.key === "Enter" && groups[0]?.items[0]) { e.preventDefault(); send(groups[0].items[0]); } }} />
        </div>
      </div>
      <div className="h-[300px] overflow-y-auto px-2 pb-2" role="list" aria-label={tr("chatComposer.sticker")}>
        {groups.length ? groups.map((g) => (
          <div key={g.id}>
            <div className="section-label pt-2.5 pb-1 px-1 flex items-center gap-1.5">
              {g.icon ? <img src={g.icon} alt="" className="w-4 h-4 object-contain" /> : <StickerIcon size={13} />}
              {g.label}
              {g.id === "nexus" && <span className="text-fg-subtle font-normal">{tr("chatEmojiPicker.mit_nexi")}</span>}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {g.items.map((s) => (
                <button key={s.id} type="button" title={s.name} aria-label={`Sticker ${s.name} senden`} data-sticker={s.id}
                  className="press lift p-1 rounded-xl hover:bg-bg-hover focus-visible:bg-bg-hover"
                  onMouseEnter={() => setHover({ name: s.name, url: s.url, group: g.label })} onFocus={() => setHover({ name: s.name, url: s.url, group: g.label })}
                  onClick={() => send(s)}>
                  <img src={s.url} alt={s.name} loading="lazy" draggable={false} className="w-full aspect-square object-contain" />
                </button>
              ))}
            </div>
          </div>
        )) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-fg-muted text-[13px] gap-1"><span className="text-3xl">🔍</span>{tr("chatEmojiPicker.kein_sticker_fuer_q", { q })}</div>
        )}
        {!query && !stickers.length && (
          <div className="mt-3 mx-1 rounded-xl px-3 py-2.5 text-[12px] text-fg-muted flex items-center gap-2" style={{ background: "color-mix(in oklab, var(--brand) 8%, transparent)" }}>
            <StickerIcon size={14} className="text-brand shrink-0" />{tr("chatEmojiPicker.eigene_sticker_laedst_du_in")}
          </div>
        )}
      </div>
      <div className="h-11 px-3 flex items-center gap-2.5 border-t border-[var(--separator)] bg-bg-1">
        {hover ? <>
          <img src={hover.url} alt="" className="w-7 h-7 object-contain" />
          <span className="text-[13px] text-fg-strong font-medium truncate">{hover.name}</span>
          <span className="text-[12px] text-fg-subtle truncate">· {hover.group}</span>
        </> : <span className="text-[12.5px] text-fg-subtle">{tr("chatEmojiPicker.tippe_auf_einen_sticker_um")}</span>}
      </div>
    </>
  );
}
