# Nexus

Selbst gehostete Firmenzentrale mit Chat, Voice/Video, Datenträger, Datenbanken, Wiki und Claude als Mitarbeiter. Aufbau und Bedienung sind wie bei Discord. Alle Premium-Funktionen sind für alle Nutzer freigeschaltet. Nexus läuft im Browser und als Desktop-App für Windows, macOS und Linux.

**Auf einen Server bringen:** [deploy/README.md](deploy/README.md)

## Funktionen

- **Chat:** Server, Kategorien, Text-, Ankündigungs- und Forumskanäle, Threads, DMs und Gruppen-DMs, Markdown mit Code-Highlighting, Antworten, Erwähnungen, Reaktionen und Super-Reaktionen, Umfragen, Pins, Suche, Tipp-Anzeige, Ungelesen-Markierung, Webhooks
- **Voice/Video:** Sprach- und Bühnenkanäle, Kamera, Bildschirm teilen bis 4K/60, Push-to-Talk (in der Desktop-App global), Lautstärke pro Person, Soundboard
- **Community:** Rollen mit Rechten (Bitmaske wie bei Discord) und Kanal-Overrides, Einladungen und Vanity-URL, Kick, Bann, Timeout, Audit-Log, Freunde, Status
- **Premium für alle:** Uploads bis 50 GB (fortsetzbar), 4 000 Zeichen pro Nachricht, eigene und animierte Emojis und Sticker überall, Super-Reaktionen, Profil-Themes, animierte Avatare und Banner, Pronomen, Status-Emoji
- **Profil-Stile:** Anzeigenamen mit Schriftart und Effekt (Farbverlauf, Neon, Comic, Pop, Glitch), Profileffekte, Namensschilder, animierte Avatar-Deko, Server-Tags, Server-Profile mit eigenem Namen, Avatar, Banner und Bio
- **Server-Boost-Vorteile immer aktiv:** Banner, Einladungs-Hintergrund, Vanity-URL, Audio bis 512 kbps, Rollen mit Farbverlauf, holografischem Stil und Icons
- **Personalisierung:** Farbverlauf-Themes und eigenes Theme, App-Icons (auch in der Desktop-App), eigene Benachrichtigungstöne, Eintrittssound, Video-Hintergründe (Weichzeichnen oder eigenes Bild), kompakter Modus, Schriftgröße
- **Statistiken:** Server-Dashboard mit Aktivität, Engagement, Heatmap nach Wochentag und Uhrzeit, Top-Kanälen und -Mitgliedern, Sprachkanal-Zeit, Claude-Nutzung mit Token- und Kostenschätzung sowie Effektivität je Datenbank (offene, überfällige und erledigte Einträge, Abschluss- und Gewinnquote, Durchlaufzeit, Wochenverlauf); CSV-Export und Tabellenansicht. Dazu persönliche Statistiken mit Aktiv-Serie
- **Workspace:**
  - Datenträger mit Ordnern, Versionen und Vorschau
  - Datenbanken mit eigenen Feldern und Ansichten (Tabelle, Kanban, Kalender) samt Änderungshistorie
  - Wiki/Docs
- **Claude:**
  - im Chat per `@Claude`, eigener `#claude`-Kanal oder Direktnachricht
  - wahlweise über einen Anthropic-API-Key oder über dein eigenes Claude-Abo (Pro/Max) mit der Claude-Brücke, einem Zusatzdienst neben Nexus ohne API-Kosten: [deploy/README.md, Schritt 9 „Claude über dein Abo (Claude-Brücke)“](deploy/README.md#9-claude-über-dein-abo-claude-brücke)
  - Werkzeuge für Nachrichten, Tabellen, Dateien und Docs
  - Freigabe-Buttons für kritische Aktionen
  - Automationen per Zeitplan, Nachricht oder Webhook
  - beliebige MCP-Server als Konnektoren
- **Von außen:** REST-API mit persönlichen Tokens und ein Remote-MCP-Server unter `/mcp` für Claude Code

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
