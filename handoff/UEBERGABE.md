# Nexus – Übergabe (Stand 18.12.2026)

Zweck dieser Datei: Eine neue Claude- oder ChatGPT-Session soll hier ohne Vorwissen weiterarbeiten können. Keine Zugangsdaten in dieser Datei; die darf es im Repo nie geben.

## Projekt in einem Satz
**Nexus** ist eine selbst gehostete Business-Zentrale (Chat, Calls, Aufgaben, CRM/Rechnungen, Kalender, Wiki/Datenbank, Mail, Automationen, Berichte, Backup) für Gründerteams. Claude läuft über das **eigene Abo jeder Person** (`claude -p`, Token der auslösenden Person). Es gibt eine Windows-App (Electron, lokal mit eingebetteter Postgres/LiveKit) mit Auto-Update.

- Repo `kenjiicefn/spiel`, Ordner `nexus/`, Arbeitsbranch **`claude/sharp-knuth-04g5y3`** (nur dorthin pushen, keine PRs, außer der Nutzer will es).
- Monorepo (pnpm): `apps/server` (Fastify 5, Socket.IO, Postgres, zod, vitest, Migrationen `apps/server/migrations/NNN_*.sql`), `apps/web` (React 19, Vite, Tailwind v4, zustand), `apps/desktop` (Electron, electron-builder, electron-updater).
- Module-Registry: `apps/server/src/modules/index.ts` und `apps/web/src/modules/index.tsx`; i18n `apps/web/src/i18n/{de,en}.ts`.
- Jeder Push nach `nexus/**` baut per GitHub Actions den Windows-Installer in das Release `nexus-latest` (Auto-Update). Deshalb **nur geprüfte Stände pushen**.

## Was fertig und gepusht ist (letzter Commit `28d6bce`, Windows-CI grün)
- Phase 1 (Bestehendes perfekt): Chat, Calls, Aufgaben, CRM/Rechnungen, Kalender, Social/Konnektoren (197), Wiki/DB/Dateien, Claude-Abo, Admin, Suche, Benachrichtigungen, Englisch + Barrierefreiheit, Sicherheits-Überarbeitung, Deep-Links.
- Phase 2: Automationen, öffentliche Formulare/Kundenportal, Berichte, Backup (`.nexus`), E-Mail-Posteingang (eigener IMAP/SMTP-Client), Besprechungen mit Claude.
- Phase 3, Welle 1 (`28d6bce`): **Claude-Agenten pro Abteilung** (Migr. 038–039), **Assist**-Schnellaktionen in Modulen (ohne Migration), **Claude-Schritte in Automationen** (Migr. 042–043).
- Migrationen 040–041 sind bewusst unbenutzt (Lücke ist okay; Migrationen werden pro Dateiname getrackt). **Bereits committete Migrationen nie ändern**, nur neue Dateien.

## Was NICHT fertig ist: Welle 2 (liegt nur als Patch vor)
Drei Hintergrundagenten wurden vom Nutzungslimit mitten in der Arbeit gestoppt. Ihr Stand ist **ungeprüft** und liegt als Patch in `handoff/welle2-wip.patch` (70 Dateien, gegen `28d6bce`). **Nicht blind committen!** Anwenden mit:
```bash
git checkout claude/sharp-knuth-04g5y3 && git pull
git apply --index handoff/welle2-wip.patch
```
Dann prüfen (siehe unten) und erst bei grünem Ergebnis committen/pushen.

| Teil | Inhalt | Migrationen | Ports/DB der Tests |
|---|---|---|---|
| D Live-Zusammenarbeit | Presence, Cursor, konfliktfreies Bearbeiten im Wiki und in der Datenbank (`modules/collab`, `workspace/collab`) | 044 (045 geplant) | nx_p3d, 4563, 5663 |
| E Team-Stand | Aktivitäts-Feed, „woran arbeitet X", Claude-Aktivität mit Datenschutz-Opt-in, Team-Rückblick (`modules/team/*`) | 046–047 | nx_p3e, 4564, 5664 |
| F Ziele & Meilensteine | neues Modul `goals`: Ziele/Key Results, Meilensteine, Umsatz-Tracker, Wochen-Check-in | 048–049 | nx_p3f, 4565, 5665 |

Offen je Teil: Fertigstellen der Dateien, `tsc` (Server+Web), `vitest run`, eigenes E2E (`e2e/collab.mjs`, `e2e/team-stand.mjs`, `e2e/goals.mjs`), bestehendes `e2e/e2e.mjs`, Screenshots dunkel/hell/Handy ansehen, Abschlussbericht. Agenten-Regeln: `AGENT-RULES.md`, `P2-COMMON.md`, `P3-COMMON.md`, `P3W2-COMMON.md` (lagen im Scratchpad der alten Session; Kernpunkte unten).

## Prüfablauf vor jedem Push
1. Sauberer Worktree: `git worktree add --detach <pfad> HEAD`, Änderungen per `git diff --cached --binary | (cd <pfad> && git apply --index)`.
2. `node_modules` verlinken (root, `apps/server`, `apps/web`).
3. Server: `pnpm exec tsc --noEmit` und `pnpm exec vitest run` (zuletzt 788 bestanden). Web: `pnpm exec tsc -b --noEmit` und `pnpm exec vite build`.
4. E2E gegen Testserver: Docker-Daemon starten (`dockerd`), `docker start nexus-pg nexus-lk` (Postgres nexus/nexus:5432, LiveKit ws://localhost:7880 devkey/secret). Server: `DATABASE_URL=postgres://nexus:nexus@localhost:5432/<db> DATA_DIR=<dir> PORT=<p> NEXUS_REGISTER_LIMIT=2000 pnpm exec tsx src/index.ts`; Web: `API_URL=http://localhost:<p> pnpm exec vite --bypass-lock --port <v> --strictPort`; dann `node e2e/<name>.mjs http://localhost:<v> <shots>`.
5. Commit-Text endet mit den Attributionszeilen aus der Sitzung; push nur auf den Arbeitsbranch; danach CI per `gh api repos/kenjiicefn/spiel/actions/runs?head_sha=<sha>` prüfen.

## Plan danach (Reihenfolge)
1. **Welle 2 fertigstellen und pushen** (siehe oben).
2. **Welle 3 Wachstum:** Mobile/PWA richtig (Push, Offline-Lesen), mehrere Workspaces und Umzug lokal→Server (Backup/Export existiert), Veröffentlichen im Social-Planer soweit APIs es zulassen.
3. **Welle 4 Politur:** Englisch vollständig (Konnektor-Katalog, einige Einstellungsseiten, Server-Fehlertexte), Leistung bei großen Daten, Sicherheits-Review, neue Screenshots, Landingpage und Release-Plan.
4. **Beta-Test:** ~100 Tester über Video-Kommentare („TESTEN"); dafür Tester-Liste + Feedback-Formular (Formular-Modul und Kundenportal existieren) bauen; Installer-Link `https://github.com/kenjiicefn/spiel/releases/tag/nexus-latest`.

## Was nur der Nutzer testen kann (nichts davon wurde mit echten Diensten geprüft)
Echtes Claude-Abo (alle Claude-Funktionen liefen nur gegen eine Attrappe), „Sitzung übernehmen", Code-Kanal mit echtem GitHub-Token, echte Mail-Konten (OAuth-only wie Microsoft 365/neues Gmail wird nicht unterstützt), Spracherkennung (nur Chrome/Edge), Windows-Installer auf echtem Rechner, Electron-Ordnerdialog.

## Bekannte offene Punkte
`findTask` ILIKE ohne Escaping von `%`/`_` (Work-Modul); öffentliche Formular-/Freigabe-Tokens unverschlüsselt; Suche liefert Ersatz-Kanal für Tabellen ohne eigenen Kanal; Deep-Link auf DB-Zeile nur wenn Zeile geladen; Gedächtnis eines Agenten gilt für alle Nutzer gemeinsam; Assist-Jobs/Rate-Limit nur im Speicher.

## Arbeitsregeln (vom Nutzer)
- Deutsch antworten, ehrlich berichten (auch was nicht getestet ist).
- Keine Geheimnisse/Tokens im Chat oder Repo; jede Claude-Aktion läuft nur mit dem Abo der auslösenden Person; Außenwirkung nur nach Freigabe.
- Keine fremden Marken-Logos (Discord/Roblox nur als gesprochenes Wort); keine Reichtums-Versprechen; „Nexus kommt" (noch nicht veröffentlicht).
- Marketing-Videos: per Code gerendert (HTML-Canvas + Playwright + ffmpeg), Stimme „Timon" (ElevenLabs), vor Sprachgenerierung erst den Text zeigen und bestätigen lassen.
