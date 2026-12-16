import { t } from "../i18n";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff } from "lucide-react";
import { motion, AnimatePresence, springBouncy, springSnappy } from "../design/motion";
import { playUi } from "../design/sounds";
import { useNotifications, setPanelOpen, focusActive } from "./store";
import NotificationPanel from "./NotificationPanel";

/** Glocke für die Server-Leiste (Desktop und Schublade auf dem Handy). */
export function NotificationBell() {
  const total = useNotifications((s) => s.unread.total);
  const open = useNotifications((s) => s.open);
  const focus = useNotifications((s) => focusActive(s.focusUntil));
  const ref = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => { if (wasOpen.current && !open) ref.current?.focus(); wasOpen.current = open; }, [open]);
  const Icon = focus ? BellOff : Bell;
  return (
    <>
      <motion.button ref={ref} whileHover={{ scale: 1.06, y: -1 }} whileTap={{ scale: 0.94 }} transition={springSnappy}
        onClick={() => { playUi("tap"); setPanelOpen(!open); }} data-testid="notification-bell" title={t("chatChatDialogs.benachrichtigungen")}
        aria-label={`Benachrichtigungen${total ? `, ${total} ungelesen` : ""}${focus ? ", Fokus-Modus aktiv" : ""}`} aria-haspopup="dialog" aria-expanded={open}
        className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${open ? "bg-bg-active text-fg-strong" : "text-fg-muted hover:text-fg-strong hover:bg-bg-hover"}`}>
        <Icon size={18} className={focus ? "text-brand" : ""} />
        <AnimatePresence>
          {total > 0 && (
            <motion.span key="b" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={springBouncy} data-testid="notification-badge"
              className={`absolute top-0 right-0 min-w-[17px] h-[17px] px-1 rounded-full text-white text-[10px] font-bold tabular-nums flex items-center justify-center ${focus ? "bg-fg-muted" : "bg-danger"}`}
              style={{ boxShadow: "0 0 0 2px var(--status-ring)" }}>{total > 99 ? "99+" : total}</motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      {createPortal(<AnimatePresence>{open && <NotificationPanel key="panel" />}</AnimatePresence>, document.body)}
    </>
  );
}

/** Kleiner Punkt am Menü-Knopf auf dem Handy, wenn es Ungelesenes gibt. */
export function MenuBadge() {
  const total = useNotifications((s) => s.unread.total);
  if (!total) return null;
  return <span aria-hidden className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-danger pointer-events-none" style={{ boxShadow: "0 0 0 2px var(--status-ring)" }} />;
}
