// Tastenkürzel: globale Tasten (Palette, Kanalwechsel, Übersicht) und der Dialog „Tastenkürzel“.
import { t } from "../i18n";
import { useEffect, type ReactNode } from "react";
import { create } from "zustand";
import { Keyboard } from "lucide-react";
import { useStore, type Guild } from "../store";
import { HUB_MODULES } from "../modules";
import { Modal, Kbd, Section } from "./ui";

// ---------------------------------------------------------------- UI-Zustand der Navigation
type NavUi = { palette: boolean; shortcuts: boolean; drawer: boolean };
export const useNavUi = create<NavUi>(() => ({ palette: false, shortcuts: false, drawer: false }));
export const openPalette = () => useNavUi.setState({ palette: true, shortcuts: false });
export const closePalette = () => useNavUi.setState({ palette: false });
export const togglePalette = () => useNavUi.setState((s) => ({ palette: !s.palette, shortcuts: false }));
export const openShortcuts = () => useNavUi.setState({ shortcuts: true, palette: false });
export const closeShortcuts = () => useNavUi.setState({ shortcuts: false });
export const setDrawer = (drawer: boolean) => useNavUi.setState({ drawer });

export const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD = IS_MAC ? "⌘" : t("shortcuts.ctrl");
export const ALT = IS_MAC ? "⌥" : "Alt";

// ---------------------------------------------------------------- Reihenfolge in der Seitenleiste
/** Alle Ziele eines Servers in der Reihenfolge der Seitenleiste (Business-Module, lose Kanäle, Kategorien). */
export function guildNavOrder(guild: Guild): string[] {
  const chans = guild.channels.filter((c) => c.type !== "category");
  const loose = chans.filter((c) => !c.parent_id);
  const cats = guild.channels.filter((c) => c.type === "category");
  return [
    ...HUB_MODULES.map((m) => `hub:${m.id}`),
    ...loose.map((c) => c.id),
    ...cats.flatMap((cat) => chans.filter((c) => c.parent_id === cat.id).map((c) => c.id)),
  ];
}

function moveChannel(dir: 1 | -1, unreadOnly: boolean) {
  const st = useStore.getState();
  const g = st.guilds.find((x) => x.id === st.guildId);
  if (g) {
    const order = guildNavOrder(g);
    const i = order.indexOf(st.channelId ?? "");
    for (let k = 1; k <= order.length; k++) {
      const next = order[(i + dir * k + order.length * 2) % order.length];
      if (!unreadOnly || st.unread[next]) { st.select(g.id, next); return; }
      if (k === order.length) return;
    }
    return;
  }
  // Startseite: Startseite → DMs
  const order: (string | null)[] = [null, ...st.dms.map((d) => d.id)];
  const i = Math.max(0, order.indexOf(st.channelId));
  for (let k = 1; k <= order.length; k++) {
    const next = order[(i + dir * k + order.length * 2) % order.length];
    if (!unreadOnly || (next && st.unread[next])) { st.select(null, next); return; }
  }
}

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
};

/** Einmal in der App-Hülle aufrufen. */
export function useGlobalShortcuts() {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && !e.shiftKey && !e.altKey && (k === "k" || k === "p")) { e.preventDefault(); e.stopPropagation(); togglePalette(); return; }
      if (mod && (k === "/" || e.code === "Slash")) { e.preventDefault(); openShortcuts(); return; }
      if (mod && k === ",") { e.preventDefault(); useStore.getState().openModal("userSettings"); return; }
      if (e.altKey && !mod && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        if (useNavUi.getState().palette) return;
        e.preventDefault();
        moveChannel(e.key === "ArrowDown" ? 1 : -1, e.shiftKey);
        return;
      }
      if (e.key === "?" && !mod && !isTyping(e.target) && !useStore.getState().modal && !useNavUi.getState().palette) { e.preventDefault(); openShortcuts(); }
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  }, []);
}

// ---------------------------------------------------------------- Dialog
const GROUPS: { title: string; items: { label: string; keys: ReactNode[][] }[] }[] = [
  {
    title: "Navigation",
    items: [
      { label: t("serverBar.befehlspalette_oeffnen"), keys: [[MOD, "K"], [MOD, "P"]] },
      { label: t("shortcuts.naechster_kanal"), keys: [[ALT, "↓"]] },
      { label: t("shortcuts.vorheriger_kanal"), keys: [[ALT, "↑"]] },
      { label: t("shortcuts.naechster_ungelesener_kanal"), keys: [[ALT, "⇧", "↓"]] },
      { label: t("shortcuts.vorheriger_ungelesener_kanal"), keys: [[ALT, "⇧", "↑"]] },
    ],
  },
  {
    title: t("channelSettings.allgemein"),
    items: [
      { label: t("shortcuts.tastenkuerzel_anzeigen"), keys: [["?"], [MOD, "/"]] },
      { label: t("shortcuts.einstellungen_oeffnen"), keys: [[MOD, ","]] },
      { label: t("shortcuts.dialog_oder_palette_schliessen"), keys: [["Esc"]] },
    ],
  },
  {
    title: t("shortcuts.in_der_befehlspalette"),
    items: [
      { label: t("shortcuts.auswahl_bewegen"), keys: [["↑"], ["↓"]] },
      { label: t("shortcuts.ausfuehren"), keys: [["↵"]] },
    ],
  },
  {
    title: t("shortcuts.paletteFilters"),
    items: [
      { label: t("chatComposer.befehle_2"), keys: [[">"]] },
      { label: t("chatComposer.kanaele"), keys: [["#"]] },
      { label: t("guildSettings.personen"), keys: [["@"]] },
      { label: t("crmDetail.aufgaben"), keys: [["t:"]] },
      { label: t("searchparse.kunden"), keys: [["k:"]] },
      { label: "Deals", keys: [["d:"]] },
      { label: t("searchparse.rechnungen_angebote"), keys: [["r:"]] },
      { label: t("calendarView.termine"), keys: [["e:"]] },
      { label: "Wiki", keys: [["w:"]] },
      { label: t("chatCodeCards.dateien"), keys: [["f:"]] },
      { label: t("insights.nachrichten"), keys: [["m:"]] },
      { label: t("searchparse.datenbankzeilen"), keys: [["db:"]] },
    ],
  },
  {
    title: t("insights.nachrichten"),
    items: [
      { label: t("chatComposer.senden_2"), keys: [["↵"]] },
      { label: t("shortcuts.neue_zeile"), keys: [["⇧", "↵"]] },
      { label: t("shortcuts.editLast"), keys: [["↑"]] },
      { label: t("shortcuts.slashCommands"), keys: [["/"]] },
      { label: t("shortcuts.mentionSomeone"), keys: [["@"]] },
      { label: t("shortcuts.emojiSuggest"), keys: [[":"]] },
      { label: t("shortcuts.searchChannel"), keys: [[MOD, "F"]] },
      { label: t("shortcuts.discardReply"), keys: [["Esc"]] },
    ],
  },
  {
    title: t("shortcuts.inCalls"),
    items: [
      { label: t("shortcuts.toggleMic"), keys: [["M"]] },
      { label: t("shortcuts.toggleScreen"), keys: [["S"]] },
      { label: t("shortcuts.raiseHand"), keys: [["H"]] },
    ],
  },
  {
    title: t("shortcuts.accessibility"),
    items: [
      { label: t("shortcuts.skipLink"), keys: [["Tab"]] },
      { label: t("shortcuts.moveFocus"), keys: [["Tab"], ["⇧", "Tab"]] },
      { label: t("shortcuts.activate"), keys: [["↵"], ["␣"]] },
    ],
  },
];

export function ShortcutsHost() {
  const open = useNavUi((s) => s.shortcuts);
  if (!open) return null;
  return (
    <Modal title={t("callControls.tastenkuerzel")} subtitle={t("shortcuts.schneller_durch_nexus_ganz_ohne")} icon={<Keyboard size={18} />} size="lg" onClose={closeShortcuts}>
      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5 stagger" data-testid="shortcuts">
        {GROUPS.map((g, gi) => (
          <div key={g.title} style={{ "--i": gi } as any} className="min-w-0">
            <Section title={g.title}>
              {g.items.map((it) => (
                <div key={it.label} className="flex items-center justify-between gap-3 px-3.5 min-h-11 py-1.5 text-[13.5px]">
                  <span className="text-fg md:truncate">{it.label}</span>
                  <span className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                    {it.keys.map((combo, ci) => (
                      <span key={ci} className="flex items-center gap-0.5">
                        {ci > 0 && <span className="text-fg-subtle text-[11px] mr-1">{t("shortcuts.or")}</span>}
                        {combo.map((k, ki) => <Kbd key={ki}>{k}</Kbd>)}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </Section>
          </div>
        ))}
      </div>
    </Modal>
  );
}
