import { t, t as tr } from "../i18n";
import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Plus, Compass, Download, Search, ArchiveRestore } from "lucide-react";
import { useStore } from "../store";
import { Logo } from "../design/Logo";
import { motion, AnimatePresence, springSnappy, springBouncy, tween, DUR } from "../design/motion";
import { openPalette, MOD } from "./Shortcuts";
import { Avatar } from "./ui";
import { NotificationBell } from "../notifications/NotificationBell";

/**
 * Schwebender Tooltip rechts neben dem Element. Wie <Tooltip side="right"> aus ui.tsx,
 * aber per Portal gerendert, damit ihn die scrollbare Leiste nicht abschneidet.
 */
function SideTip({ label, children }: { label: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const show = () => { const r = ref.current?.getBoundingClientRect(); if (r) setPos({ x: r.right + 12, y: r.top + r.height / 2 }); };
  return (
    <div ref={ref} className="relative flex justify-center w-full" onMouseEnter={show} onMouseLeave={() => setPos(null)} onFocus={show} onBlur={() => setPos(null)}>
      {children}
      {createPortal(
        <AnimatePresence>
          {pos && (
            <motion.div role="tooltip" className="fixed z-[80] pointer-events-none glass-strong rounded-lg px-2.5 py-1.5 text-[12.5px] font-medium text-fg-strong whitespace-nowrap"
              style={{ left: pos.x, top: pos.y, translateY: "-50%" }}
              initial={{ opacity: 0, x: -4, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: -2, transition: tween(DUR.instant) }} transition={springSnappy}>
              {label}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

const Badge = ({ n }: { n: number }) => (
  <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={springBouncy}
    className="absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10.5px] font-bold tabular-nums flex items-center justify-center"
    style={{ boxShadow: "0 0 0 2.5px var(--status-ring)" }}>{n > 99 ? "99+" : n}</motion.span>
);

/** Aktive/ungelesen-Markierung links: weiche Leuchtpille. */
function Pill({ active, dot }: { active: boolean; dot: boolean }) {
  return (
    <motion.span className="absolute -left-[10px] top-1/2 w-[4px] rounded-full bg-fg-strong"
      style={{ translateY: "-50%", boxShadow: active ? "0 0 10px 1px color-mix(in oklab, var(--brand) 70%, transparent)" : "none" }}
      initial={false} animate={{ height: active ? 26 : dot ? 7 : 0, opacity: active || dot ? 1 : 0 }} transition={springSnappy} />
  );
}

const tileMotion = { whileHover: { scale: 1.06, y: -1 }, whileTap: { scale: 0.94 }, transition: springSnappy } as const;

function ActionBtn({ title, onClick, children, tip }: { title: string; onClick: () => void; children: ReactNode; tip: string }) {
  return (
    <SideTip label={tip}>
      <motion.button {...tileMotion} onClick={onClick} title={title} aria-label={title}
        className="w-11 h-11 rounded-2xl flex items-center justify-center text-fg-muted hover:text-ok bg-bg-2 hover:bg-bg-3 border border-[var(--separator)] transition-colors">
        {children}
      </motion.button>
    </SideTip>
  );
}

export default function ServerBar() {
  const { guilds, guildId, select, openModal, unread, dms } = useStore();
  const dmUnread = dms.filter((d) => unread[d.id]);
  const homeMentions = dmUnread.reduce((n, d) => n + (unread[d.id]?.count ?? 0), 0);
  return (
    <nav className="pane w-[64px] shrink-0 flex flex-col items-center" aria-label="Server">
      <div className="flex-1 w-full overflow-y-auto overflow-x-hidden flex flex-col items-center gap-2 py-3 [scrollbar-width:none]">
        <SideTip label={t("serverBar.startseite_direktnachrichten")}>
          <div className="relative">
            <Pill active={!guildId} dot={false} />
            <motion.button {...tileMotion} onClick={() => select(null, null)} aria-label={t("serverBar.direktnachrichten")} data-testid="home-button"
              className="w-11 h-11 rounded-2xl flex items-center justify-center"
              style={{ filter: guildId ? "saturate(.85)" : undefined, boxShadow: !guildId ? "0 8px 22px -8px color-mix(in oklab, var(--brand) 85%, transparent)" : undefined }}>
              <Logo size={44} />
            </motion.button>
            {homeMentions > 0 && <Badge n={homeMentions} />}
          </div>
        </SideTip>
        <AnimatePresence initial={false}>
          {dmUnread.map((d) => (
            <motion.div key={d.id} className="w-full" initial={{ opacity: 0, scale: 0.6, height: 0 }} animate={{ opacity: 1, scale: 1, height: 44 }} exit={{ opacity: 0, scale: 0.6, height: 0 }} transition={springSnappy}>
              <SideTip label={d.recipients?.[0]?.display_name ?? d.name ?? t("chatChatDialogs.direktnachricht")}>
                <motion.button {...tileMotion} onClick={() => select(null, d.id)} className="relative" aria-label={`Direktnachricht ${d.recipients?.[0]?.display_name ?? ""}`}>
                  <Avatar user={d.recipients?.[0]} size={44} />
                  <Badge n={unread[d.id].count} />
                </motion.button>
              </SideTip>
            </motion.div>
          ))}
        </AnimatePresence>
        <div className="w-7 h-px bg-[var(--separator)] my-1 shrink-0" />
        {guilds.map((g) => {
          const active = g.id === guildId;
          const u = g.channels.filter((c) => unread[c.id]);
          const mentions = u.filter((c) => unread[c.id].mention).reduce((n, c) => n + unread[c.id].count, 0);
          const initials = g.name.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
          return (
            <SideTip key={g.id} label={g.name}>
              <div className="relative">
                <Pill active={active} dot={u.length > 0} />
                <motion.button {...tileMotion} onClick={() => select(g.id)} aria-label={g.name} aria-current={active ? "page" : undefined}
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center overflow-hidden border transition-[background-color,border-color,box-shadow,border-radius] duration-200 ${active ? "border-transparent" : "border-[var(--separator)] bg-bg-2 hover:bg-bg-3 hover:border-[var(--glass-border)] [box-shadow:inset_0_1px_0_var(--glass-highlight)]"}`}
                  style={active ? {
                    background: g.icon_url ? undefined : "linear-gradient(135deg, color-mix(in oklab, var(--brand) 92%, white), color-mix(in oklab, var(--brand) 70%, #000))",
                    boxShadow: "0 0 0 2px color-mix(in oklab, var(--brand) 55%, transparent), 0 8px 20px -8px color-mix(in oklab, var(--brand) 80%, transparent)",
                  } : undefined}>
                  {g.icon_url ? <img src={g.icon_url} alt="" className="w-full h-full object-cover" draggable={false} />
                    : <span className={`text-[13px] font-semibold tracking-tight ${active ? "text-white" : "text-fg-strong"}`}>{initials}</span>}
                </motion.button>
                {mentions > 0 && <Badge n={mentions} />}
              </div>
            </SideTip>
          );
        })}
        <ActionBtn title={t("serverBar.server_hinzufuegen")} tip={t("serverBar.server_hinzufuegen")} onClick={() => openModal("createGuild")}><Plus size={20} /></ActionBtn>
        <ActionBtn title={t("serverBar.server_beitreten")} tip={t("serverBar.server_beitreten")} onClick={() => openModal("joinInvite", {})}><Compass size={19} /></ActionBtn>
        <ActionBtn title={tr("backup.serverBar")} tip={tr("backup.serverBar")} onClick={() => openModal("importGuild")}><ArchiveRestore size={18} /></ActionBtn>
        {!(window as any).nexusDesktop && (
          <ActionBtn title={t("serverBar.app_herunterladen")} tip={t("serverBar.app_herunterladen")} onClick={() => openModal("download")}><Download size={18} /></ActionBtn>
        )}
      </div>
      <div className="w-full flex flex-col items-center gap-1 py-2.5" style={{ borderTop: "1px solid var(--separator)" }}>
        <SideTip label={t("chatChatDialogs.benachrichtigungen")}><NotificationBell /></SideTip>
        <SideTip label={<span className="flex items-center gap-1.5">{t("commandPalette.befehlspalette")} <kbd className="kbd">{MOD}</kbd><kbd className="kbd">K</kbd></span>}>
          <motion.button {...tileMotion} onClick={openPalette} aria-label={t("serverBar.befehlspalette_oeffnen")}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-fg-muted hover:text-fg-strong hover:bg-bg-hover transition-colors">
            <Search size={18} />
          </motion.button>
        </SideTip>
      </div>
    </nav>
  );
}
