# Nexus auf einem eigenen Server (Hetzner) einrichten

Diese Anleitung bringt Nexus in etwa 30 Minuten online. Am Ende hast du:

- **https://nexus.deine-firma.de** mit Chat, Voice/Video/Screen-Share, Datenträger, Datenbanken, Wiki und Claude
- Uploads bis 50 GB
- tägliche Datenbank-Backups
- Zugang für die Claude-Sessions von dir und deinem Kollegen

## 1. Was du brauchst

| Was | Empfehlung | Kosten (ca.) |
|---|---|---|
| Server | Hetzner Cloud **CX32** (4 vCPU, 8 GB RAM), Ubuntu 24.04 | 7 €/Monat |
| Speicher für Dateien | Hetzner **Volume** (z. B. 500 GB) oder **Storage Box** (1–10 TB) | ab 2 €/Monat |
| Domain | eine beliebige Domain, bei der du DNS-Einträge setzen kannst | – |
| Für Claude im Workspace | **Anthropic-API-Key** von console.anthropic.com | nutzungsabhängig |

> Ein Claude-Abo (Pro/Max/Team) enthält **keinen** API-Zugang. Für Claude *in* Nexus brauchst du einen API-Key aus der Anthropic Console, der nach Nutzung abgerechnet wird. Die Verbindung von Claude Code zu Nexus (Schritt 8) funktioniert ohne API-Key.

## 2. Domain einrichten

Lege bei deinem Domain-Anbieter zwei **A-Records** an. Beide zeigen auf die IP-Adresse deines Servers:

```
nexus.deine-firma.de   A   <Server-IP>
rtc.deine-firma.de     A   <Server-IP>
```

`rtc.…` ist für Voice und Video da (LiveKit).

## 3. Firewall öffnen

In der Hetzner Cloud Console unter **Firewalls** eingehend erlauben:

| Port | Protokoll | Wofür |
|---|---|---|
| 22 | TCP | SSH |
| 80, 443 | TCP | Web (HTTPS) |
| 443 | UDP | HTTP/3 |
| 7881 | TCP | Voice/Video (Fallback) |
| 50000–50100 | UDP | Voice/Video |

## 4. Docker installieren

Per SSH auf den Server (`ssh root@<Server-IP>`):

```bash
curl -fsSL https://get.docker.com | sh
```

## 5. Nexus herunterladen und konfigurieren

```bash
git clone https://github.com/<dein-name>/nexus.git
cd nexus
cp .env.example .env
```

Zufällige Passwörter erzeugen und eintragen:

```bash
for k in POSTGRES_PASSWORD SECRET_KEY LIVEKIT_API_SECRET; do sed -i "s|^$k=.*|$k=$(openssl rand -hex 32)|" .env; done
```

Dann `.env` öffnen (`nano .env`) und anpassen:

- `DOMAIN` und `LIVEKIT_DOMAIN`: deine beiden Domains aus Schritt 2
- `REGISTRATION=closed`: Nur der erste Account darf sich frei registrieren. Danach geht das nur noch mit einem Einladungslink. Das ist für ein Business-Setup empfohlen.
- optional `ANTHROPIC_API_KEY` (alternativ später pro Server in den Einstellungen)

### Großer Speicher für Dateien (optional, empfohlen)

Hetzner-Volume anhängen. Es erscheint z. B. unter `/mnt/HC_Volume_12345`. Dann in `.env` eintragen:

```
NEXUS_DATA=/mnt/HC_Volume_12345/nexus
```

```bash
mkdir -p /mnt/HC_Volume_12345/nexus && chown 1000:1000 /mnt/HC_Volume_12345/nexus
```

Eine Storage Box kann per SMB/CIFS eingebunden werden (Anleitung von Hetzner: „Storage Box – SMB/CIFS“). Für viele große Dateien ist ein Volume schneller.

## 6. Starten

```bash
docker compose up -d --build
```

Der erste Start dauert ein paar Minuten. HTTPS-Zertifikate holt Caddy automatisch.

Den Status siehst du mit `docker compose ps`. Logs zeigt `docker compose logs -f nexus`.

## 7. Erster Login und Team einladen

1. Öffne **https://nexus.deine-firma.de**. Der **erste registrierte Account** ist dein Admin-Account.
2. Klicke links auf **+**, wähle **Business** als Vorlage und lege deinen Server an. Er bekommt Kanäle für Ankündigungen, Claude, Datenträger, Wiki, Aufgaben und Kunden.
3. Klicke auf den Server-Namen und dann auf **Leute einladen**. Den Link schickst du deinem Kollegen. Mit diesem Link kann er sich registrieren, auch wenn die Registrierung geschlossen ist.

## 8. Claude anbinden

### a) Claude *in* Nexus (Bot im Workspace)

Gehe zu **Server-Einstellungen → Claude & Konnektoren** und trage den Anthropic-API-Key ein.

Danach antwortet Claude:
- auf `@Claude` in jedem Kanal
- auf jede Nachricht im Kanal `#claude`
- in Direktnachrichten

Claude kann Tabellen, Dateien und Wiki-Seiten lesen und ändern. Löschen braucht deine Freigabe per Button.

Unter **Automationen** legst du fest, dass Claude regelmäßig oder bei Ereignissen arbeitet. Beispiele: „jeden Morgen 8 Uhr offene Aufgaben zusammenfassen“, „bei neuer Nachricht in #support antworten“.

Im selben Bereich bindest du unter **Konnektoren** beliebige **MCP-Server** per URL ein, z. B. Notion, Shopify, Stripe oder eigene. Claude kann sie dann in Nexus benutzen.

### b) Claude Code von dir und deinem Kollegen (gemeinsames Gedächtnis)

Jeder macht das mit seinem eigenen Account:

1. In Nexus: **Benutzereinstellungen (Zahnrad unten links) → API & Claude-Zugang → Token erstellen**
2. Den angezeigten Befehl im Terminal ausführen:

```bash
claude mcp add --transport http nexus https://nexus.deine-firma.de/mcp --header "Authorization: Bearer nx_…"
```

Ab dann können eure Claude-Code-Sessions direkt in Nexus arbeiten:
- Nachrichten lesen und posten
- Tabellen abfragen und pflegen
- Dateien lesen und schreiben
- Wiki-Seiten bearbeiten

Claude Code hat dabei immer die Rechte des jeweiligen Accounts.

> Hinweis: Eigene Konnektoren in claude.ai (Web/App) verlangen eine OAuth-Anmeldung. Die bietet Nexus noch nicht an, dort funktioniert die Token-Methode also nicht. Mit Claude Code (Terminal, Desktop, IDE) funktioniert sie.

## 9. Desktop-App verteilen

Die Installer für Windows, macOS und Linux baut GitHub Actions (Workflow **Desktop-App**):

- **Manuell:** Im Repo auf GitHub zu **Actions → Desktop-App → Run workflow**. Die fertigen Dateien liegen dann als Artefakte am Lauf.
- **Als Release:** `git tag v0.1.0 && git push --tags`. Die Installer landen dann unter **Releases**.

Damit Nutzer die Installer direkt in Nexus finden (Download-Symbol links), gibt es zwei Wege:

- Die Dateien in den Ordner `downloads` im Datenverzeichnis legen (Standard `./data/downloads`).
- **Oder** in `.env` `DESKTOP_RELEASE_URL=https://github.com/<dein-name>/nexus/releases/latest` setzen.

Beim ersten Start fragt die App nach der Server-Adresse (`nexus.deine-firma.de`).

Vorteile gegenüber dem Browser:
- Push-to-Talk auch im Hintergrund
- Tray-Icon und Autostart
- Fenster-Auswahl beim Bildschirm teilen

macOS-Builds sind nicht signiert. Beim ersten Öffnen: Rechtsklick → **Öffnen**.

## 10. Updates, Backups, Wartung

**Update:**
```bash
cd nexus && git pull && docker compose up -d --build
```

**Backups:** Jede Nacht landet ein Datenbank-Dump in `./backups` und wird 14 Tage aufbewahrt. Die Dateien liegen in `NEXUS_DATA`. Sichere beide Ordner zusätzlich extern, z. B. mit Hetzner-Snapshots oder `restic` auf eine Storage Box.

**Backup wiederherstellen:**
```bash
gunzip -c backups/nexus-2026-12-11.sql.gz | docker compose exec -T postgres psql -U nexus nexus
```

## Probleme lösen

| Problem | Lösung |
|---|---|
| Seite lädt nicht / kein HTTPS | Zeigen die DNS-Einträge auf die richtige IP? Sind Port 80/443 offen? Prüfe `docker compose logs caddy`. |
| Voice verbindet nicht | Prüfe die UDP-Ports 50000–50100 und TCP 7881 in der Firewall. Zeigt `rtc.…` auf den Server? Prüfe `docker compose logs livekit`. |
| „SECRET_KEY fehlt“ | In `.env` muss `SECRET_KEY` mindestens 32 Zeichen lang sein (Schritt 5). |
| Upload bricht ab | Uploads werden automatisch fortgesetzt. Prüfe den freien Speicher mit `df -h`. Die Anzeige im Datenträger-Kanal zeigt die Belegung. |
| Claude antwortet „nicht eingerichtet“ | API-Key in den Server-Einstellungen eintragen (Schritt 8a). |
