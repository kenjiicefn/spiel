# Nexus Design-System

Ziel: ruhig, hochwertig, „Apple-artig“: Milchglas über einem farbigen Mesh-Verlauf, viel Luft, weiche Federn, dezente Töne.
**Kein Discord-Look** (keine UPPERCASE-Überschriften, keine harten grauen Blöcke, keine 4-px-Ecken).

## Fläche & Farbe
- Der App-Hintergrund ist ein Mesh-Verlauf (`body`). Darüber liegen **Panes** (`.pane`: Glas, 18 px Radius, Abstand `--pane-gap`).
- Innerhalb eines Panes: Karten `.surface`, schwebende Elemente `.glass-strong`, dezente Flächen `.glass-subtle`.
- Farben nur über Tokens / Tailwind-Utilities: `bg-bg-0…3`, `bg-bg-hover`, `bg-bg-active`, `text-fg`, `text-fg-muted`, `text-fg-subtle`, `text-fg-strong`, `bg-brand`, `text-brand`, `text-ok|warn|danger|info`, `border-[var(--separator)]`.
  Keine festen Hex-Grautöne. Themes: dark (Standard), light, midnight, aurora, sunset, ocean, forest, custom. Alles muss in **light und dark** lesbar sein.
- Trennlinien: `.divider-x` / `.divider-y` oder `border-[var(--separator)]`.
- Schatten: `shadow-1` (fein), `shadow-2` (Karten/Popover), `shadow-3` (Dialoge).
- Radien: Buttons 10 px, Karten 14 px, Dialoge `rounded-2xl`, Avatare rund, App-Icons `rounded-[7px]`–`rounded-xl`.

## Typografie
- Schrift: System (SF Pro) → Inter Variable. Grundgröße 14 px.
- Überschriften: `font-semibold text-fg-strong tracking-tight`, Seitentitel 20–28 px mit `style={{fontFamily:"var(--font-display)"}}`.
- Abschnittstitel: Klasse `.section-label` (12 px, Sentence case). **Nicht** `uppercase`.
- Zahlen in Tabellen/KPIs: `tabular-nums`.

## Bausteine (`components/ui.tsx`)
`Button` (= `Btn`; kind: primary|secondary|glass|ghost|danger|success; size sm|md|lg; `loading`, `icon`),
`IconButton` (label Pflicht → Tooltip/aria), `Input` (label, hint, error, icon), `Textarea`, `Select`,
`Switch`, `Toggle` (Zeile mit Label+Switch), `Segmented`, `Tabs`, `Badge` (tone), `Kbd`, `Skeleton`, `Spinner`,
`Card`, `EmptyState`, `Tooltip`, `Modal` (title, subtitle, icon, size sm|md|lg|xl, footer), `Sheet` (Schublade rechts),
`toast(msg, {kind})`, `await confirmDialog({title, text, danger})`, `Avatar`.
Eigene Varianten nur, wenn es wirklich nichts Passendes gibt.

## Bewegung (`design/motion.tsx`)
- `motion`, `AnimatePresence`, Federn `spring` / `springSoft` / `springSnappy` / `springBouncy`, `tween(d)`, `DUR`.
- Fertige Wrapper: `FadeIn`, `ScaleIn`, `SlideIn`, `Stagger` + `StaggerItem`, `Collapse`, `Pressable`, `PageTransition`.
- CSS: `.press` (drückt sich ein), `.lift` (hebt beim Hover), `.stagger` (Kinder mit `style={{"--i": i}}`), `animate-pop`, `animate-fade-in`, `.skeleton`.
- Listen-Einträge erscheinen gestaffelt, Dialoge/Popover federn ein (scale .94→1), Seitenwechsel blenden über.
- **Kein `transform`/`filter` auf großen Vorfahren** dauerhaft setzen (bricht `position: fixed` und Milchglas).
- `prefers-reduced-motion` wird global respektiert (MotionProvider in `main.tsx`).

## Töne (`design/sounds.ts`)
`playUi(name)` mit: send, receive, mention, join, leave, mute, unmute, toggleOn, toggleOff, success, error, open, close, tap,
callConnect, hangup, screenShare, notify, complete, cash, ringIn, ringOut.
Klingeln in Schleife: `const stop = startRing("in" | "out"); … stop();`
Alles synthetisch (WebAudio), 3 Themen: signature / soft / arcade (`me.prefs.uiSoundTheme`). Einstellungen: `useUiSoundPrefs()`, `setUiSoundPrefs({...})`, Liste `UI_SOUNDS`, `UI_SOUND_THEMES`.
`Button`, `Switch`, `Modal` und `toast` spielen ihre Töne schon selbst – nicht doppelt auslösen.
Faustregel: Töne für **Ergebnisse** (gesendet, erledigt, bezahlt, verbunden), nicht für jede Mausbewegung.

## Logo
`design/Logo.tsx`: `<Logo size variant="tile|mark" />`, `<Wordmark />`. Eigenes Nexus-Zeichen, **keine** fremden Markenlogos (auch nicht Apple, Spotify, TikTok …). Für Dienste: farbige Kachel mit Initiale/Lucide-Icon.

## Business-Module (`src/modules`)
Registry in `modules/index.tsx`; Route `channelId = "hub:<id>"`; Ansicht `modules/<id>/View.tsx` bekommt `{ guild }`.
Layout einer Modul-Seite: Kopfzeile (h-14, Titel + Aktionen rechts), darunter scrollbarer Inhalt `p-6` mit max-Breite wo sinnvoll.

## Texte
Deutsch, Du-Form, kurz. Buttons mit Verb („Rechnung erstellen“). Leere Zustände erklären, was man tun kann, plus Aktion.

## Tests
E2E: `node e2e/e2e.mjs http://localhost:<port>` muss grün bleiben. Vorhandene sichtbare Texte, `title`-Attribute und Platzhalter, die das E2E nutzt, nicht umbenennen.

## Sprache (i18n) & Barrierefreiheit
- Texte stehen in `src/i18n/de.ts` (Quelle, wortgleich) und `en.ts`; im Code `import { t } from "../i18n"` und `t("bereich.schluessel", { name })`. Pluralformen: Schlüssel `x_one` / `x_other` + `{ count }`. Fehlt eine Übersetzung, gilt Deutsch. Der Test `apps/server/test/i18n-web.test.ts` prüft Schlüssel- und Platzhalter-Gleichheit.
- Neue sichtbare Texte (auch `title`, `aria-label`, `placeholder`, Toasts) **immer** über `t()`; Datum/Zahl/Währung über `fmtDate/fmtNumber/fmtCurrency` bzw. `getLocale()`. Die Sprache steht beim Start fest (Wechsel lädt neu), daher dürfen Modul-Konstanten `t()` nutzen.
- Dialoge: `Modal`/`Sheet` haben Fokusfalle, Fokus-Rückgabe und Esc. Eigene Overlays: `useFocusTrap(ref)` aus `a11y/focus.ts` + `data-focus-trap`. Popover (`Floating`) geben den Fokus zurück.
- Ansagen für Bildschirmleser: `announce("…")` aus `a11y/announce.tsx`. Icon-Buttons brauchen `label`. Text auf Flächen ≥ 4,5:1 (`text-fg-subtle` ist bereits so abgestimmt; Akzent als Text → `text-brand`, nicht `bg-brand` + Text mischen).
- Prüfen: `node e2e/a11y.mjs <url>` (Landmarks, Namen, Fokus, Kontrast dark/light, Touch-Ziele) und `node e2e/i18n.mjs <url>`.
