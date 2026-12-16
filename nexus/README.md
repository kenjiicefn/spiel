# Nexus

Selbst gehostete Firmenzentrale für kleine Teams: Chat, Voice/Video, Business-Module (Aufgaben, Kunden, Rechnungen, Kalender, Social-Planer, Team-Stand), 197 Konnektoren und Claude als Teammitglied. Aufbau und Bedienung sind vertraut wie bei Discord, das Design ist ruhig und hell oder dunkel nutzbar. Alle Premium-Funktionen sind für alle Nutzer freigeschaltet. Nexus läuft im Browser, als Desktop-App (Windows, macOS, Linux, mit Auto-Update), als installierbare Web-App (PWA) und auf dem Handy. Die Oberfläche gibt es auf Deutsch und Englisch.

![Chat im dunklen Design](docs/screenshots/chat-dunkel.webp)

**Auf einen Server bringen:** [deploy/README.md](deploy/README.md) · **Lokal auf dem Windows-PC testen:** [LOKAL-TESTEN.md](LOKAL-TESTEN.md)

## Screenshots

Alle Bilder zeigen ausschließlich erfundene Testdaten (Beispielfirma „Atelier Nordlicht“), keine echten Personen oder Kunden. Jede Seite gibt es in Hell und Dunkel.

| Hell | Dunkel |
|---|---|
| ![Heute hell](docs/screenshots/heute-hell.webp) | ![Heute dunkel](docs/screenshots/heute-dunkel.webp) |
| ![Chat hell](docs/screenshots/chat-hell.webp) | ![Chat dunkel](docs/screenshots/chat-dunkel.webp) |
| ![Aufgaben hell](docs/screenshots/aufgaben-hell.webp) | ![Aufgaben dunkel](docs/screenshots/aufgaben-dunkel.webp) |
| ![Kunden und Deals hell](docs/screenshots/kunden-hell.webp) | ![Kunden und Deals dunkel](docs/screenshots/kunden-dunkel.webp) |
| ![Rechnungen hell](docs/screenshots/rechnungen-hell.webp) | ![Rechnungen dunkel](docs/screenshots/rechnungen-dunkel.webp) |
| ![Team-Stand hell](docs/screenshots/team-stand-hell.webp) | ![Team-Stand dunkel](docs/screenshots/team-stand-dunkel.webp) |
| ![Kalender hell](docs/screenshots/kalender-hell.webp) | ![Kalender dunkel](docs/screenshots/kalender-dunkel.webp) |
| ![Social-Planer hell](docs/screenshots/social-hell.webp) | ![Social-Planer dunkel](docs/screenshots/social-dunkel.webp) |
| ![Konnektoren hell](docs/screenshots/konnektoren-hell.webp) | ![Konnektoren dunkel](docs/screenshots/konnektoren-dunkel.webp) |
| ![Globale Suche hell](docs/screenshots/suche-hell.webp) | ![Globale Suche dunkel](docs/screenshots/suche-dunkel.webp) |
| ![Benachrichtigungen hell](docs/screenshots/benachrichtigungen-hell.webp) | ![Benachrichtigungen dunkel](docs/screenshots/benachrichtigungen-dunkel.webp) |
| ![Claude-Kanal hell](docs/screenshots/claude-kanal-hell.webp) | ![Claude-Kanal dunkel](docs/screenshots/claude-kanal-dunkel.webp) |
| ![Call mit Soundboard hell](docs/screenshots/call-soundboard-hell.webp) | ![Call mit Soundboard dunkel](docs/screenshots/call-soundboard-dunkel.webp) |
| ![Rollen hell](docs/screenshots/rollen-hell.webp) | ![Rollen dunkel](docs/screenshots/rollen-dunkel.webp) |
| ![Einstellungen Darstellung hell](docs/screenshots/einstellungen-darstellung-hell.webp) | ![Einstellungen Darstellung dunkel](docs/screenshots/einstellungen-darstellung-dunkel.webp) |
| ![Einstellungen Profil hell](docs/screenshots/einstellungen-profil-hell.webp) | ![Einstellungen Profil dunkel](docs/screenshots/einstellungen-profil-dunkel.webp) |

Englische Oberfläche (Einstellungen → Darstellung → Sprache):

| Heute (hell) | Rechnungen (dunkel) |
|---|---|
| ![Today, English](docs/screenshots/heute-englisch-hell.webp) | ![Invoices, English](docs/screenshots/rechnungen-englisch-dunkel.webp) |

Auf dem Handy (Chat mit Seitenleiste, Heute, Aufgaben, Kalender, Konnektoren, Einstellungen):

<p>
<img src="docs/screenshots/handy-chat-schublade-hell.webp" width="150" alt="Handy hell: Chat mit Schublade">
<img src="docs/screenshots/handy-heute-hell.webp" width="150" alt="Handy hell: Heute">
<img src="docs/screenshots/handy-aufgaben-hell.webp" width="150" alt="Handy hell: Aufgaben">
<img src="docs/screenshots/handy-kalender-hell.webp" width="150" alt="Handy hell: Kalender">
<img src="docs/screenshots/handy-konnektoren-hell.webp" width="150" alt="Handy hell: Konnektoren">
<img src="docs/screenshots/handy-einstellungen-hell.webp" width="150" alt="Handy hell: Einstellungen">
</p>
<p>
<img src="docs/screenshots/handy-chat-schublade-dunkel.webp" width="150" alt="Handy dunkel: Chat mit Schublade">
<img src="docs/screenshots/handy-heute-dunkel.webp" width="150" alt="Handy dunkel: Heute">
<img src="docs/screenshots/handy-aufgaben-dunkel.webp" width="150" alt="Handy dunkel: Aufgaben">
<img src="docs/screenshots/handy-kalender-dunkel.webp" width="150" alt="Handy dunkel: Kalender">
<img src="docs/screenshots/handy-konnektoren-dunkel.webp" width="150" alt="Handy dunkel: Konnektoren">
<img src="docs/screenshots/handy-einstellungen-dunkel.webp" width="150" alt="Handy dunkel: Einstellungen">
</p>

## Funktionen

- **Chat plus:** Server, Kategorien, Text-, Ankündigungs- und Forumskanäle, Threads, DMs und Gruppen-DMs, Markdown mit Code-Highlighting, Antworten, Erwähnungen (auch @Rolle), Reaktionen, Umfragen mit Ablauf, Pins, Lesezeichen, Suche mit Filtern, geplantes Senden, Erinnerungen, Bearbeitungsverlauf, Weiterleiten, Sprachnachrichten, Link-Vorschau (mit SSRF-Schutz), Slash-Befehle, Benachrichtigungsstufen je Kanal, Ungelesen-Markierung, Webhooks
- **Calls plus:** Sprach- und Bühnenkanäle mit Lobby (Geräte- und Mikrofontest), Kamera, Bildschirm teilen bis 4K/60, Hand heben, Reaktionen, Layouts, Call-Chat, Moderation (Stummschalten, Rechte), Bühne mit Sprecher-Einladung, Aufnahme-Hinweis, Link kopieren, Push-to-Talk (in der Desktop-App global), Lautstärke pro Person, Video-Hintergründe, Direktanrufe mit Klingeln
- **Sticker und Soundboard:** eigene und animierte Emojis und Sticker, Soundboard im Call mit Kategorien, Favoriten und Lautstärke
- **Workspace:** Datenträger mit Ordnern, Versionen, Vorschau, Freigaben und Papierkorb (Uploads bis 50 GB, fortsetzbar); Datenbanken mit Tabellen-, Kanban-, Kalender- und Galerieansicht, Formeln, Relationen, Rollups, Formular-Link, Webhooks/API-Keys und Änderungshistorie; Wiki/Docs mit Versionen
- **Business-Module** (Seitenleiste, für Claude als Werkzeuge nutzbar):
  - **Heute:** Tagesübersicht mit Umsatz, offenen Rechnungen, Pipeline, eigenen Aufgaben und Terminen
  - **Aufgaben:** Projekte, Liste, Board und Zeitplan, Unteraufgaben, Wiederholungen, Abhängigkeiten, Labels, Zeiterfassung, Sammelbearbeitung, gespeicherte Ansichten, Regeln, Projektvorlagen, CSV-Import/-Export, Tastaturbedienung
  - **Kunden und Deals:** Firmen, Kontakte, mehrere Pipelines mit Prognose, Aktivitäten, Textvorlagen, Aufgaben, CSV-Import und -Export
  - **Angebote und Rechnungen:** Positionen mit Steuersatz und Rabatt, Produktkatalog, fortlaufende Nummern, Teilzahlungen, Stornierung und Gutschrift, wiederkehrende Rechnungen, Mahnwesen mit Vorlagen, Auswertung, XRechnung-Export, USt-/DATEV-Export, Druck/PDF, Kleinunternehmer-Modus
  - **Team-Stand:** wer arbeitet woran (Aufgabe, Branch, letzter Commit, Claude läuft, Konfliktwarnung); nur Metadaten
  - **Kalender:** Termine mit Serien (auch „nur dieser“), Zusagen, Ressourcen mit Doppelbuchungsschutz, Arbeitszeiten und öffentliche Buchungsseite, Zeiterfassung mit Stundenzettel und Auswertung, ICS-Import, Kalender-Feed
  - **Social-Planer:** Beiträge für sieben und mehr Plattformen planen, Kalender-, Board- und Listenansicht, Freigabe, Kampagnen, Medienbibliothek, Hashtag-Sets, Auswertung, Veröffentlichen-Panel für Bluesky, Telegram, Discord, WordPress u. a. (siehe Grenzen)
- **Globale Suche:** ⌘K / Strg+K durchsucht Nachrichten, Firmen, Kontakte, Deals, Rechnungen, Aufgaben, Termine, Wiki, Dateien und Datenbankzeilen (nur, was du sehen darfst); Treffer öffnen direkt die konkrete Entität. Präfixe wie `>`, `#`, `@` für Befehle, Kanäle und Personen.
- **Benachrichtigungen und PWA:** Benachrichtigungszentrale (Glocke) mit Filtern, Ruhezeiten und Digest, Web-Push (VAPID, ohne Zusatzdienst), Klick springt zum Ziel; Nexus lässt sich als App installieren (Manifest, Offline-Seite, keine zwischengespeicherten API-Antworten)
- **Code-Kanal:** Claude Code arbeitet mit deinem GitHub-Repo, nur für den Server-Besitzer und nur im lokalen Betrieb. Freigabe-Karten, Diff- und Commit-Ansicht, Push nur auf Arbeits-Branches (nie main/master, kein Force-Push), das GitHub-Token bekommt Claude nie zu sehen
- **197 Konnektoren:** Katalog nach Kategorien und Verbindungsart (OAuth, API-Schlüssel, Webhook) mit Einrichtungsanleitung, Signaturprüfung und Ereignis-Vorschau; eingehende Ereignisse landen im Kanal, Zahlungen können Rechnungen als bezahlt markieren. Secrets werden verschlüsselt gespeichert.
- **Claude als Teammitglied:** @Claude im Chat, eigener `#claude`-Kanal oder Direktnachricht. Wahlweise mit Anthropic-API-Key oder über dein eigenes Claude-Abo (Pro/Max) ([deploy/README.md, Schritt 9](deploy/README.md#9-claude-über-dein-abo-claude-brücke)); laufende Claude-Code-Sitzungen deines Rechners lassen sich im Claude-Kanal übernehmen. Werkzeuge für Nachrichten, Tabellen, Dateien, Docs und alle Business-Module, Freigabe-Buttons für kritische Aktionen, Gedächtnis und Anweisungen, Automationen und geplante Aufgaben, beliebige MCP-Server
- **Community und Admin:** Rollen mit Rechten und Kanal-Overrides, Einladungen mit Limit und Ablauf, Vanity-URL, Moderationsregeln, Audit-Log (filterbar, CSV), Kick, Bann, Timeout, Freunde, Status; Konto-Sicherheit mit Benutzername ändern, 2FA und Wiederherstellungscodes, Tokens mit eingeschränkten Rechten
- **Englisch und Barrierefreiheit:** Oberfläche auf Deutsch und Englisch (automatisch oder manuell, Datums-, Zahlen- und Währungsformate folgen), Landmarks und Skip-Link, benannte Bedienelemente, sichtbarer Fokus, Fokusfalle in Dialogen, Live-Regionen, `prefers-reduced-motion`, geprüfter Textkontrast in Hell und Dunkel, Touch-Ziele ab 44 px auf dem Handy
- **Personalisierung:** Hell, Dunkel und Farbverlauf-Themes, Akzentfarbe, eigenes Theme, App-Icons, eigene Töne, Profil-Stile, kompakter Modus, Schriftgröße
- **Statistiken:** Server-Dashboard mit Aktivität, Heatmap, Top-Kanälen, Claude-Nutzung mit Kostenschätzung, CSV-Export; persönliche Statistiken
- **Handy:** Seitenleiste als Schublade, Tab-Leiste, Bottom-Sheets. Im WLAN erreichst du deine lokale Nexus-Instanz mit Mikrofon und Kamera (siehe unten).
- **Von außen:** REST-API mit persönlichen Tokens und ein Remote-MCP-Server unter `/mcp` für Claude Code

## Installation

### Windows-Installer (ohne Docker)

1. Auf GitHub im Repo `kenjiicefn/spiel` unter **Releases** das Release **`nexus-latest`** („Nexus – neueste Testversion (Windows)“) öffnen.
2. `Nexus-Setup-….exe` herunterladen und starten. Die Datei ist nicht signiert: Bei der Meldung „Der Computer wurde durch Windows geschützt“ auf **Weitere Informationen → Trotzdem ausführen** klicken. Ab dieser Version aktualisiert sich die Desktop-App selbst: Sie prüft das Release `nexus-latest`, lädt neue Versionen im Hintergrund und installiert sie beim nächsten Beenden (Tray-Menü → „nach Updates suchen“ für sofort). Neu installieren ist nicht mehr nötig. Die Version stammt pro Build aus dem Release; ohne Signatur kann Windows beim ersten Start warnen.
3. In der App **„Lokal auf diesem PC“** wählen und den ersten Account registrieren. Der erste Account ist Besitzer.

Datenbank, Sprach-/Videoserver und Nexus laufen dann auf deinem PC, Daten liegen in `%APPDATA%\Nexus\local`. Mehr Details und Fehlersuche: [LOKAL-TESTEN.md](LOKAL-TESTEN.md).

### Handy im WLAN

Im Tray-Menü bzw. im Einstellungsfenster der Desktop-App **„Im WLAN freigeben (Handy)“** einschalten. Nexus zeigt dann einen QR-Code mit der Adresse (HTTPS auf Port 3718). Handy im selben WLAN scannen, die Zertifikatswarnung einmal bestätigen (selbst signiertes Zertifikat, nötig für Mikrofon und Kamera) und anmelden.

### Eigener Server

Für den Betrieb mit Kollegen über das Internet (Domain, HTTPS, LiveKit): [deploy/README.md](deploy/README.md). Mit Docker lokal: `docker compose -f docker-compose.local.yml up -d --build` oder `start-local.bat`.

## Sicherheit

- **Secrets:** Konnektor-Zugänge, Abo-Token, GitHub-Token und der Push-Schlüssel liegen verschlüsselt in der Datenbank (AES-256-GCM, abgeleitet aus `SECRET_KEY`) und werden nie im Klartext ausgeliefert oder geloggt. Im Serverbetrieb verweigert Nexus den Start mit einem zu kurzen oder Standard-`SECRET_KEY`. Wer `SECRET_KEY` ändert, verliert den Zugriff auf gespeicherte Secrets.
- **Zugriff:** Rechte-Prüfung auf dem Server bei jeder Anfrage; Suche, Benachrichtigungen und Unread-Zähler zeigen nur, was du sehen darfst. Rate-Limits gegen Missbrauch (u. a. Registrierung), 2FA mit Wiederherstellungscodes, Tokens mit eingeschränkten Rechten, Audit-Log.
- **Web:** Content-Security-Policy für die App, `sandbox`-Header für Uploads, Formel-Schutz im CSV-Export (Excel), SSRF-Schutz bei Link-Vorschau und ausgehenden Webhooks/Veröffentlichungen.
- **Claude:** Über die Brücke hat Claude keine Shell und keinen Dateizugriff auf den Server, nur Nexus-Werkzeuge mit deinen Rechten; kritische Aktionen brauchen deine Freigabe. Der Code-Kanal (Shell und Repo) ist nur für den Server-Besitzer im lokalen Betrieb gedacht, nicht für den Mehrnutzer-Server.
- **Selbst betrieben:** Nexus ist kein Audit-geprüftes Produkt. Für den Betrieb im Internet: HTTPS, starkes `SECRET_KEY`, regelmäßige Backups und Updates ([deploy/README.md](deploy/README.md)).

## Ehrliche Grenzen

- **Nicht gegen echte Dienste getestet:** Alle automatischen Tests laufen mit Simulationen. Mit einem **echten Claude-Abo** (Brücke, Abo-Token, Sitzungen übernehmen), mit **echtem GitHub** (Code-Kanal, Team-Stand), mit **echten Plattformen** (Bluesky, Telegram, Discord, WordPress, X, LinkedIn, Mastodon, Pinterest, Stripe usw.) und **echten Push-Diensten** wurde Nexus nicht getestet. Hier kann es Abweichungen geben, die erst im Betrieb auffallen.
- **Social-Planer:** Das Veröffentlichen läuft gegen simulierte Gegenstellen; Instagram, TikTok, YouTube und Facebook werden nicht automatisch bespielt, dort bleibt es bei Planen, Freigeben und Erinnern.
- **Konnektoren:** Der Katalog enthält 197 Dienste mit Anleitung und Webhook-Empfang. Wie weit eine Verbindung geht, hängt vom Dienst ab (OAuth braucht deine eigene Entwickler-App beim Anbieter). Nicht jede Integration wurde gegen den echten Dienst getestet.
- **Code-Kanal und Team-Stand:** nur für den Besitzer im lokalen Betrieb; echte Abschottung mehrerer Rechner im Serverbetrieb ist nicht getestet. Der Team-Stand der Mitglieder kommt über eine Melde-Schnittstelle, nicht von deren Rechnern.
- **Rechnungen:** Hinweise zu Pflichtangaben ersetzen keine Steuerberatung. XRechnung- und DATEV-/USt-Export sind enthalten, aber nicht mit Steuerberater-Software oder Behörden-Portalen geprüft; ZUGFeRD und ELSTER-Übermittlung fehlen.
- **Englisch:** einzelne Restbegriffe (z. B. „überfällig“ auf „Heute“, „Heute/Morgen“ in Aufgaben) erscheinen noch auf Deutsch; Server-Fehlermeldungen folgen dem Browser, Beispielinhalte der Vorlagen bleiben deutsch.
- **Barrierefreiheit:** geprüft per Skript (Landmarks, Namen, Fokus, Kontrast, Touch-Ziele), nicht mit Screenreadern oder einem externen Audit; kein Anspruch auf WCAG-Konformität.
- **Windows-Installer:** nicht signiert und eine Vorabversion; Windows warnt beim Start. macOS- und Linux-Installer entstehen über den Workflow „Desktop-App“, sind aber weniger getestet. Auto-Update wurde nicht über mehrere echte Releases hinweg erprobt.
- **Lokaler Betrieb** läuft nur, solange der PC an ist. Anrufe mit Kollegen über das Internet brauchen einen Server mit Domain und HTTPS ([deploy/README.md](deploy/README.md)).
- **Handy im WLAN:** nur im selben Netz, mit Zertifikatswarnung. Eine native Handy-App gibt es nicht; Web-Push auf dem iPhone setzt die installierte Web-App voraus.
- **Claude über das Abo** setzt die Claude-Brücke voraus; lokal nur, solange dein PC an ist. Nutzungsgrenzen deines Abos gelten weiter. Ohne Brücke oder API-Key antwortet Claude nicht.
- **Calls:** Qualität und Teilnehmerzahl hängen vom LiveKit-Server und der Bandbreite ab; Aufnahme ist ein Hinweis-Feature, keine serverseitige Aufzeichnung.
- Die Screenshots zeigen Testdaten.

## Aufbau

```
apps/server    Fastify + Socket.IO + PostgreSQL (TypeScript, läuft mit tsx)
apps/web       React + Vite + Tailwind
apps/desktop   Electron-Hülle (Server-Auswahl, globales PTT, Tray, Bildschirm-Auswahl)
deploy/        Caddy, LiveKit und die Server-Anleitung
e2e/           End-to-End-Tests (Playwright)
```

Dateien liegen auf der Festplatte (`DATA_DIR`). Voice und Video laufen über einen eigenen LiveKit-Server.

## Lokal ausprobieren (Windows, ein Doppelklick)

Docker Desktop installieren, dann `start-local.bat` doppelklicken. Nexus läuft danach unter http://localhost:3000. Schritt für Schritt: [LOKAL-TESTEN.md](LOKAL-TESTEN.md). Unter macOS oder Linux: `docker compose -f docker-compose.local.yml up -d --build`.

## Lokal entwickeln

Voraussetzungen: Node 22, pnpm 10, Docker.

```bash
pnpm install
docker run -d --name nexus-pg -e POSTGRES_USER=nexus -e POSTGRES_PASSWORD=nexus -e POSTGRES_DB=nexus -p 5432:5432 postgres:16-alpine
docker run -d --name nexus-lk -p 7880:7880 -p 7881:7881 -p 7882:7882/udp livekit/livekit-server --dev --bind 0.0.0.0
pnpm dev
```

Danach läuft die Web-App unter http://localhost:5173. Die API läuft auf Port 3000, Vite leitet `/api`, `/mcp` und `/socket.io` dorthin weiter.

Die Desktop-App gegen den lokalen Server starten:

```bash
pnpm desktop
```

Als Server-Adresse dann `http://localhost:3000` eingeben. Vorher `pnpm build` ausführen, damit der Server die Web-App ausliefert.

## Tests

```bash
pnpm test
```

Das führt die Unit-Tests des Servers aus. Daneben gibt es in `e2e/` Playwright-Suiten, die jeweils mit `node e2e/<name>.mjs <baseUrl> <screenshotOrdner>` laufen (Server und Vite müssen laufen, `pnpm exec playwright install chromium` einmalig):

- `e2e.mjs` (Haupttest mit zwei Nutzern: Einladung, Chat, Claude-Erwähnung, Datenbank, Wiki, Voice, Theme, API-Token), `chat`, `chat-plus`, `nav`, `search`, `notifications`, `deeplinks`, `settings`, `profile-roles`, `sounds-stickers`
- Business: `tasks`, `tasks-plus`, `crm`, `crm-plus`, `calendar`, `calendar-plus`, `connectors`, `social-plus`, `admin-plus`, `workspace`, `workspace-plus`, `calls-plus`
- Querschnitt: `i18n`, `a11y`, `mobile`, `stress` (einfacher Lasttest, 429 = Rate-Limit greift)
- Mit Spezial-Umgebung (Details im Kopf der Dateien): `social-plus` (Server mit `NEXUS_ALLOW_PRIVATE_HOSTS` und `NEXUS_ENDPOINT_OVERRIDES`, Mock auf Port 4499), `claude-abo`, `claude-sessions`, `code-channel`, `team-work` (Server mit `NEXUS_LOCAL=1` und `CLAUDE_BIN` = simuliertes claude; weitere Variablen laut Kopf). Beim Testen viele Konten: `NEXUS_REGISTER_LIMIT` erhöhen und zwischen Läufen kurz warten (Rate-Limit).

Es werden nie echte Dienste angesprochen.
