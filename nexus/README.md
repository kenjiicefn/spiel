# Nexus

Selbst gehostete Firmenzentrale für kleine Teams: Chat, Voice/Video, Business-Module (Aufgaben, Kunden, Rechnungen, Kalender, Social-Planer), 196 Konnektoren und Claude als Teammitglied. Aufbau und Bedienung sind vertraut wie bei Discord, das Design ist ruhig und hell oder dunkel nutzbar. Alle Premium-Funktionen sind für alle Nutzer freigeschaltet. Nexus läuft im Browser, als Desktop-App (Windows, macOS, Linux) und auf dem Handy.

![Chat im dunklen Design](docs/screenshots/chat-dunkel.webp)

**Auf einen Server bringen:** [deploy/README.md](deploy/README.md) · **Lokal auf dem Windows-PC testen:** [LOKAL-TESTEN.md](LOKAL-TESTEN.md)

## Screenshots

Beispieldaten, kein echter Kunde. Jede Seite gibt es in Hell und Dunkel.

| Hell | Dunkel |
|---|---|
| ![Heute hell](docs/screenshots/heute-hell.webp) | ![Heute dunkel](docs/screenshots/heute-dunkel.webp) |
| ![Aufgaben hell](docs/screenshots/aufgaben-hell.webp) | ![Aufgaben dunkel](docs/screenshots/aufgaben-dunkel.webp) |
| ![Kunden und Deals hell](docs/screenshots/kunden-hell.webp) | ![Kunden und Deals dunkel](docs/screenshots/kunden-dunkel.webp) |
| ![Rechnungen hell](docs/screenshots/rechnungen-hell.webp) | ![Rechnungen dunkel](docs/screenshots/rechnungen-dunkel.webp) |
| ![Kalender hell](docs/screenshots/kalender-hell.webp) | ![Kalender dunkel](docs/screenshots/kalender-dunkel.webp) |
| ![Social-Planer hell](docs/screenshots/social-hell.webp) | ![Social-Planer dunkel](docs/screenshots/social-dunkel.webp) |
| ![Konnektoren hell](docs/screenshots/konnektoren-hell.webp) | ![Konnektoren dunkel](docs/screenshots/konnektoren-dunkel.webp) |
| ![Claude-Kanal hell](docs/screenshots/claude-kanal-hell.webp) | ![Claude-Kanal dunkel](docs/screenshots/claude-kanal-dunkel.webp) |
| ![Call mit Soundboard hell](docs/screenshots/call-soundboard-hell.webp) | ![Call mit Soundboard dunkel](docs/screenshots/call-soundboard-dunkel.webp) |
| ![Rollen hell](docs/screenshots/rollen-hell.webp) | ![Rollen dunkel](docs/screenshots/rollen-dunkel.webp) |
| ![Einstellungen Darstellung hell](docs/screenshots/einstellungen-darstellung-hell.webp) | ![Einstellungen Darstellung dunkel](docs/screenshots/einstellungen-darstellung-dunkel.webp) |
| ![Einstellungen Profil hell](docs/screenshots/einstellungen-profil-hell.webp) | ![Einstellungen Profil dunkel](docs/screenshots/einstellungen-profil-dunkel.webp) |

Auf dem Handy (Chat mit Seitenleiste, Heute, Konnektoren, Einstellungen):

<p>
<img src="docs/screenshots/handy-chat-schublade-hell.webp" width="190" alt="Handy: Chat mit Schublade">
<img src="docs/screenshots/handy-heute-hell.webp" width="190" alt="Handy: Heute">
<img src="docs/screenshots/handy-konnektoren-hell.webp" width="190" alt="Handy: Konnektoren">
<img src="docs/screenshots/handy-einstellungen-hell.webp" width="190" alt="Handy: Einstellungen">
</p>
<p>
<img src="docs/screenshots/handy-chat-schublade-dunkel.webp" width="190" alt="Handy dunkel: Chat mit Schublade">
<img src="docs/screenshots/handy-heute-dunkel.webp" width="190" alt="Handy dunkel: Heute">
<img src="docs/screenshots/handy-konnektoren-dunkel.webp" width="190" alt="Handy dunkel: Konnektoren">
<img src="docs/screenshots/handy-einstellungen-dunkel.webp" width="190" alt="Handy dunkel: Einstellungen">
</p>

## Funktionen

- **Chat:** Server, Kategorien, Text-, Ankündigungs- und Forumskanäle, Threads, DMs und Gruppen-DMs, Markdown mit Code-Highlighting, Antworten, Erwähnungen, Reaktionen und Super-Reaktionen, Umfragen, Pins, Suche, Tipp-Anzeige, Ungelesen-Markierung, Webhooks
- **Calls:** Sprach- und Bühnenkanäle, Kamera, Bildschirm teilen bis 4K/60, Push-to-Talk (in der Desktop-App global), Lautstärke pro Person, Video-Hintergründe (Weichzeichnen oder eigenes Bild)
- **Sticker und Soundboard:** eigene und animierte Emojis und Sticker überall nutzbar, Soundboard im Call mit Kategorien, Favoriten und Lautstärke, eigene Sounds pro Server
- **Workspace:** Datenträger mit Ordnern, Versionen und Vorschau (Uploads bis 50 GB, fortsetzbar), Datenbanken mit Tabellen-, Kanban- und Kalenderansicht samt Änderungshistorie, Wiki/Docs
- **Business-Module:** alle erreichbar über die Seitenleiste und für Claude als Werkzeuge nutzbar
  - **Heute:** Tagesübersicht mit Umsatz, offenen Rechnungen, Pipeline, eigenen Aufgaben und Terminen
  - **Aufgaben:** Projekte, Liste und Board, Prioritäten, Labels, Unteraufgaben, Fälligkeiten, Erinnerungen
  - **Kunden und Deals:** Firmen, Kontakte, Deal-Pipeline mit Phasen, Aktivitäten, CSV-Import und -Export
  - **Angebote und Rechnungen:** Positionen mit Steuersatz und Rabatt, fortlaufende Nummern, Teilzahlungen, Stornierung, Vorschau und Druck/PDF, Kleinunternehmer-Modus
  - **Kalender:** Termine mit Wiederholung und Erinnerung, Tag/Woche/Monat/Liste, Zeiterfassung, ICS-Import, Kalender-Feed
  - **Social-Planer:** Beiträge für sieben Plattformen planen, Kalender-, Board- und Listenansicht, Freigabe durch Teammitglieder (Veröffentlichen läuft manuell)
- **196 Konnektoren:** Katalog nach Kategorien und Verbindungsart (OAuth, API-Schlüssel, Webhook) mit Einrichtungsanleitung, Signaturprüfung und Ereignis-Vorschau; eingehende Ereignisse landen im Kanal, Zahlungen können Rechnungen als bezahlt markieren. Secrets werden verschlüsselt gespeichert.
- **Claude über das eigene Abo:** @Claude im Chat, eigener `#claude`-Kanal oder Direktnachricht. Wahlweise mit Anthropic-API-Key oder über dein eigenes Claude-Abo (Pro/Max) mit der Claude-Brücke ohne API-Kosten ([deploy/README.md, Schritt 9](deploy/README.md#9-claude-über-dein-abo-claude-brücke)). Werkzeuge für Nachrichten, Tabellen, Dateien, Docs und alle Business-Module, Freigabe-Buttons für kritische Aktionen, Automationen per Zeitplan, Nachricht oder Webhook, beliebige MCP-Server
- **Premium für alle:** Uploads bis 50 GB, 4 000 Zeichen pro Nachricht, animierte Avatare und Banner, Server-Boost-Vorteile (Banner, Vanity-URL, Audio bis 512 kbps) sind immer aktiv
- **Community:** Rollen mit Rechten und Kanal-Overrides, Einladungen und Vanity-URL, Kick, Bann, Timeout, Audit-Log, Freunde, Status
- **Personalisierung:** Hell, Dunkel und Farbverlauf-Themes, Akzentfarbe, eigenes Theme, App-Icons, eigene Töne, Profil-Stile (Schriftarten, Effekte, Deko, Server-Tags), kompakter Modus, Schriftgröße
- **Statistiken:** Server-Dashboard mit Aktivität, Heatmap, Top-Kanälen, Claude-Nutzung mit Kostenschätzung und Effektivität je Datenbank, CSV-Export; persönliche Statistiken
- **Handy:** die Oberfläche passt sich dem Handy an (Seitenleiste als Schublade, Tab-Leiste, Bottom-Sheets). Im WLAN erreichst du deine lokale Nexus-Instanz mit Mikrofon und Kamera (siehe unten).
- **Von außen:** REST-API mit persönlichen Tokens und ein Remote-MCP-Server unter `/mcp` für Claude Code

## Installation

### Windows-Installer (ohne Docker)

1. Auf GitHub im Repo `kenjiicefn/spiel` unter **Releases** das Release **`nexus-latest`** („Nexus – neueste Testversion (Windows)“) öffnen.
2. `Nexus-Setup-….exe` herunterladen und starten. Die Datei ist nicht signiert: Bei der Meldung „Der Computer wurde durch Windows geschützt“ auf **Weitere Informationen → Trotzdem ausführen** klicken. Ab dieser Version aktualisiert sich die App selbst (Tray-Menü → „nach Updates suchen“), neu installieren ist nicht mehr nötig.
3. In der App **„Lokal auf diesem PC“** wählen und den ersten Account registrieren. Der erste Account ist Besitzer.

Datenbank, Sprach-/Videoserver und Nexus laufen dann auf deinem PC, Daten liegen in `%APPDATA%\Nexus\local`. Mehr Details und Fehlersuche: [LOKAL-TESTEN.md](LOKAL-TESTEN.md).

### Handy im WLAN

Im Tray-Menü bzw. im Einstellungsfenster der Desktop-App **„Im WLAN freigeben (Handy)“** einschalten. Nexus zeigt dann einen QR-Code mit der Adresse (HTTPS auf Port 3718). Handy im selben WLAN scannen, die Zertifikatswarnung einmal bestätigen (selbst signiertes Zertifikat, nötig für Mikrofon und Kamera) und anmelden.

### Eigener Server

Für den Betrieb mit Kollegen über das Internet (Domain, HTTPS, LiveKit): [deploy/README.md](deploy/README.md). Mit Docker lokal: `docker compose -f docker-compose.local.yml up -d --build` oder `start-local.bat`.

## Ehrliche Grenzen

- Der Windows-Installer ist **nicht signiert** und eine Vorabversion (Pre-Release); Windows warnt beim Start. macOS- und Linux-Installer entstehen über den Workflow „Desktop-App“, sind aber weniger getestet.
- **Lokaler Betrieb** läuft nur, solange der PC an ist. Anrufe mit Kollegen über das Internet brauchen einen Server mit Domain und HTTPS ([deploy/README.md](deploy/README.md)).
- **Handy im WLAN:** nur im selben Netz, mit Zertifikatswarnung. Eine native Handy-App gibt es nicht, Nexus läuft dort im Browser.
- **Claude über das Abo** setzt die Claude-Brücke voraus. Lokal läuft sie nur, solange dein PC an ist; rund um die Uhr nur auf einem Server. Nutzungsgrenzen deines Abos gelten weiter. Ohne Brücke oder API-Key antwortet Claude nicht.
- **Konnektoren:** Der Katalog enthält 196 Dienste mit Anleitung und Webhook-Empfang. Wie weit eine Verbindung geht, hängt vom Dienst ab (OAuth-Zugänge brauchen deine eigene Entwickler-App beim Anbieter). Nicht jede Integration wurde gegen den echten Dienst getestet.
- **Social-Planer:** plant, gibt frei und erinnert. Beiträge werden nicht automatisch auf den Plattformen veröffentlicht.
- **Rechnungen:** Hinweise zu Pflichtangaben ersetzen keine Steuerberatung. Ein eingebauter Export für ELSTER oder DATEV und die E-Rechnung (XRechnung/ZUGFeRD) fehlen; Buchhaltungsdienste lassen sich über Konnektoren anbinden.
- **Calls:** Qualität und Teilnehmerzahl hängen vom LiveKit-Server und der Bandbreite ab.
- Die Screenshots zeigen Beispieldaten.

## Aufbau

```
apps/server    Fastify + Socket.IO + PostgreSQL (TypeScript, läuft mit tsx)
apps/web       React + Vite + Tailwind
apps/desktop   Electron-Hülle (Server-Auswahl, globales PTT, Tray, Bildschirm-Auswahl)
deploy/        Caddy, LiveKit und die Server-Anleitung
e2e/           End-to-End-Test mit zwei Nutzern (Playwright)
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

Das führt die Unit-Tests aus (Rechte-Berechnung, Werkzeug-Eingaben).

Für den End-to-End-Test erst `pnpm build` ausführen und den Server starten, dann:

```bash
pnpm e2e http://localhost:3000 ./shots
```

Der E2E-Test simuliert zwei Nutzer und prüft:
- Einladung, Echtzeit-Chat, Reaktionen und Anhänge
- Claude-Erwähnung
- Datenbank, Datenträger und Wiki
- Voice und Video zwischen beiden
- Theme und API-Token
