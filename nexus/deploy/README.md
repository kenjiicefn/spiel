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
| Für Claude im Workspace | **Anthropic-API-Key** von console.anthropic.com **oder** dein Claude-Abo (Pro/Max) über die Claude-Brücke | API: nutzungsabhängig, Abo: schon bezahlt |

> Ein Claude-Abo (Pro/Max/Team) enthält **keinen** API-Zugang. Für Claude *in* Nexus gibt es deshalb zwei Wege: einen API-Key aus der Anthropic Console, der nach Nutzung abgerechnet wird (Schritt 8a), oder die **Claude-Brücke**, die dein Abo nutzt (Schritt 9). Die Verbindung von Claude Code zu Nexus (Schritt 8b) funktioniert ohne API-Key.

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

## 9. Claude über dein Abo (Claude-Brücke)

Mit der **Claude-Brücke** antwortet `@Claude` in Nexus über **dein eigenes Claude-Abo** (Pro oder Max), nicht über einen kostenpflichtigen API-Key. Die Brücke ist ein kleiner Zusatzdienst, der auf deinem Server neben Nexus läuft.

So funktioniert sie:

- Die Brücke meldet sich mit einem Nexus-Token **deines** Accounts bei Nexus an.
- Schreibst **du** `@Claude`, eine Nachricht in einen Claude-Kanal oder eine Direktnachricht an Claude, bearbeitet die Brücke den Auftrag mit Claude Code und deinem Abo.
- Die Antwort erscheint in Nexus wie gewohnt als Claude.

### Brücke oder API-Key?

| | Claude-Brücke (dein Abo) | API-Key (Schritt 8a) |
|---|---|---|
| Kosten | keine Zusatzkosten, dein Abo ist schon bezahlt | wird pro Nutzung abgerechnet |
| Limits | die Nutzungslimits deines Abos (geteilt mit claude.ai und Claude Code) | nur dein Guthaben bzw. Ausgabelimit in der Console |
| Läuft rund um die Uhr | ja, auf dem Server (auch wenn dein PC aus ist) | ja |
| Dein Kollege | nur Aufträge **von dir** laufen über dein Abo. Dein Kollege braucht eine eigene Brücke mit seinem eigenen Abo (siehe unten) oder den API-Key | gilt für alle Mitglieder des Servers |

Beides geht auch gleichzeitig. Dann gilt: Hat die Person, die Claude anspricht, eine verbundene Brücke, läuft ihr Auftrag über ihr Abo. Sonst springt der API-Key ein.

> Ein Abo gehört einer Person. Teile dein Abo nicht mit anderen, auch nicht über die Brücke. Jede Person, die Claude über ein Abo nutzen will, braucht ihr eigenes.

### Schritt 1: Abo-Token auf deinem Windows-PC erzeugen

Dafür brauchst du Claude Code auf deinem PC (hast du schon) und ein Pro- oder Max-Abo.

1. Startmenü öffnen, „PowerShell“ eintippen und **Windows PowerShell** öffnen.
2. Diesen Befehl eingeben und Enter drücken:

```powershell
claude setup-token
```

3. Es öffnet sich der Browser. Melde dich mit deinem Claude-Account an und bestätige den Zugriff.
4. Zurück in PowerShell steht jetzt ein langer Token, der mit `sk-ant-oat01-` beginnt. Markiere ihn komplett mit der Maus und kopiere ihn mit **Strg+C**. Speichere ihn kurz in einer Notiz auf deinem PC, bis Schritt 3 erledigt ist. Danach löschst du die Notiz.

> **Dieser Token ist ein Geheimnis.** Wer ihn hat, kann dein Claude-Abo benutzen. Poste ihn nicht in Chats (auch nicht in Nexus), schicke ihn nicht per Mail und schreibe ihn nie in Dateien, die ins Repo hochgeladen werden. Er gehört nur in die Datei `.env` auf dem Server, und die wird nicht hochgeladen.

### Schritt 2: Nexus-Token für die Brücke erstellen

1. Öffne Nexus im Browser und melde dich mit **deinem** Account an.
2. Klicke unten links auf das **Zahnrad** (Benutzereinstellungen) und wähle **API & Claude-Zugang**.
3. Trage bei **Token-Name** `Claude-Brücke` ein.
4. Klicke auf **Token erstellen**.
5. Der Token (beginnt mit `nx_`) wird **nur einmal** angezeigt. Kopiere ihn mit dem Kopier-Symbol daneben und lege ihn ebenfalls kurz in deiner Notiz ab.

Auch dieser Token ist ein Geheimnis: Mit ihm kann man in Nexus alles tun, was dein Account darf.

### Schritt 3: Tokens auf dem Server eintragen

1. Verbinde dich per SSH mit dem Server (in PowerShell):

```powershell
ssh root@<Server-IP>
```

2. Wechsle in den Nexus-Ordner:

```bash
cd nexus
```

3. Öffne die Datei `.env` im Editor nano:

```bash
nano .env
```

4. Gehe mit den **Pfeiltasten** ganz nach unten zum Block „Claude-Brücke“. Setze den Cursor jeweils hinter das `=` und füge den passenden Token ein. Einfügen geht im SSH-Fenster mit einem **Rechtsklick** (oder Strg+Umschalt+V). So soll es danach aussehen (mit deinen echten Werten statt der Platzhalter):

```
BRIDGE_NEXUS_TOKEN=nx_DEIN_NEXUS_TOKEN
CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-DEIN_ABO_TOKEN
BRIDGE_CLAUDE_MODEL=
```

   - `BRIDGE_NEXUS_TOKEN`: der Nexus-Token aus Schritt 2
   - `CLAUDE_CODE_OAUTH_TOKEN`: der Abo-Token aus Schritt 1
   - `BRIDGE_CLAUDE_MODEL` (optional): `sonnet` oder `opus`. Leer lassen heißt: die Voreinstellung deines Abos.

   Achte darauf, dass keine Leerzeichen oder Anführungszeichen um die Tokens stehen und jeder Token in einer Zeile steht.

5. Speichern und schließen:
   - **Strg+O** drücken (speichern), dann **Enter** (Dateiname bestätigen)
   - **Strg+X** drücken (nano schließen)

Jetzt kannst du die Notiz mit den Tokens auf deinem PC löschen.

### Schritt 4: Brücke starten

Noch im Ordner `nexus` auf dem Server:

```bash
docker compose --profile bridge up -d --build
```

Beim ersten Mal dauert das ein paar Minuten, weil Claude Code in den Container installiert wird. Nexus selbst läuft dabei einfach weiter.

> Wichtig für später: Die Brücke gehört zum Profil `bridge`. Bei Updates (Schritt 11) und nach Änderungen an `.env` startest du deshalb immer mit `docker compose --profile bridge up -d --build`. Ohne `--profile bridge` wird die Brücke nicht neu gebaut.

### Schritt 5: Prüfen, ob alles läuft

1. Schau in das Protokoll der Brücke:

```bash
docker compose logs -f claude-bridge
```

   Dort muss nach kurzer Zeit stehen:

```
Mit Nexus verbunden: http://nexus:3000
Claude-Brücke bereit. Schreib in Nexus @Claude …
```

   Mit **Strg+C** beendest du die Anzeige. Die Brücke läuft weiter.

2. In Nexus: **Zahnrad → API & Claude-Zugang**. Oben steht jetzt in Grün **„Claude-Brücke (dein Claude-Abo): verbunden“**.
3. Schreib in einen beliebigen Kanal:

```
@Claude hallo
```

   Claude antwortet nach ein paar Sekunden. Im Protokoll der Brücke erscheint dazu „Auftrag … erledigt in … s“.

### Zweite Person (dein Kollege) mit eigenem Abo

Die Brücke aus Schritt 4 beantwortet **nur deine** Nachrichten. Erwähnt dein Kollege `@Claude`, läuft das nicht über dein Abo. Er bekommt entweder Antworten über den API-Key (falls eingetragen) oder eine **eigene zweite Brücke** mit **seinem eigenen Abo**. Für die zweite Brücke:

1. Dein Kollege erzeugt auf **seinem** PC seinen Abo-Token (Schritt 1) und in Nexus mit **seinem** Account einen Nexus-Token `Claude-Brücke` (Schritt 2).
2. Öffne auf dem Server `docker-compose.yml`:

```bash
nano docker-compose.yml
```

3. Suche den Block `claude-bridge:`. Füge **direkt darunter** (vor der Zeile `# Voice, Video, Screen-Share`) diesen zweiten Block ein. Die Einrückung muss genau stimmen: `claude-bridge-2:` steht mit **2 Leerzeichen** am Anfang, genau wie `claude-bridge:`.

```yaml
  claude-bridge-2:
    profiles: ["bridge"]
    build: ./apps/bridge
    image: nexus-bridge:latest
    restart: unless-stopped
    environment:
      NEXUS_URL: http://nexus:3000
      NEXUS_TOKEN: ${BRIDGE2_NEXUS_TOKEN}
      CLAUDE_CODE_OAUTH_TOKEN: ${BRIDGE2_CLAUDE_CODE_OAUTH_TOKEN}
      CLAUDE_MODEL: ${BRIDGE2_CLAUDE_MODEL:-}
    depends_on: [nexus]
```

   Speichern mit **Strg+O**, **Enter**, **Strg+X**.

4. Öffne `.env`:

```bash
nano .env
```

   Füge ganz unten drei neue Zeilen mit den Tokens **deines Kollegen** an:

```
BRIDGE2_NEXUS_TOKEN=nx_NEXUS_TOKEN_DES_KOLLEGEN
BRIDGE2_CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-ABO_TOKEN_DES_KOLLEGEN
BRIDGE2_CLAUDE_MODEL=
```

   Speichern mit **Strg+O**, **Enter**, **Strg+X**.

5. Starten:

```bash
docker compose --profile bridge up -d --build
```

6. Prüfen (muss wieder „Claude-Brücke bereit“ zeigen):

```bash
docker compose logs -f claude-bridge-2
```

Am sichersten fügt dein Kollege seine Tokens selbst auf dem Server ein, zum Beispiel wenn ihr zusammensitzt. Schickt euch die Tokens nicht per Chat oder Mail. Für eine dritte Person wiederholst du das mit `claude-bridge-3` und `BRIDGE3_…`.

> Hinweis zu Updates: Weil du `docker-compose.yml` geändert hast, kann `git pull` abbrechen mit „Your local changes … would be overwritten“. Dann nacheinander `git stash`, `git pull` und `git stash pop` ausführen. Damit wird deine Änderung beiseitegelegt, das Update geholt und deine Änderung wieder eingespielt.

### Wenn etwas nicht klappt

| Was du siehst | Was du tust |
|---|---|
| Im Protokoll: „Verbindung fehlgeschlagen: NEXUS_TOKEN ungültig“ | Der Nexus-Token ist falsch, unvollständig kopiert oder wurde in Nexus gelöscht. Neuen Token erstellen (Schritt 2), in `.env` bei `BRIDGE_NEXUS_TOKEN` ersetzen und `docker compose --profile bridge up -d` ausführen. |
| Im Protokoll: „NEXUS_URL und NEXUS_TOKEN müssen gesetzt sein“ | `BRIDGE_NEXUS_TOKEN` in `.env` ist leer. Schritt 3 wiederholen. |
| Claude antwortet „Claude Code ist nicht angemeldet …“ | Der Abo-Token fehlt, ist falsch kopiert oder abgelaufen (er gilt etwa ein Jahr). Auf dem PC erneut `claude setup-token` ausführen, den neuen Token in `.env` bei `CLAUDE_CODE_OAUTH_TOKEN` eintragen und `docker compose --profile bridge up -d` ausführen. |
| Claude antwortet „Dein Claude-Abo hat gerade sein Nutzungslimit erreicht“ | Das Limit deines Abos ist für den Moment aufgebraucht (es zählt zusammen mit claude.ai und Claude Code). Warten, bis es sich zurücksetzt, oder ein größeres Abo nutzen. Ist ein API-Key hinterlegt, kannst du die Brücke so lange stoppen: `docker compose stop claude-bridge`. Dann antwortet Claude über den API-Key. |
| In Nexus steht „nicht verbunden“ / im Protokoll „Getrennt“ | Läuft die Brücke? `docker compose --profile bridge ps` zeigen lassen. Sonst mit `docker compose --profile bridge up -d` starten. Nach einem Nexus-Update oder Neustart verbindet sie sich von selbst neu (bis zu 10 Sekunden). |
| Claude antwortet „Die Claude-Brücke wurde während des Auftrags getrennt“ | Die Brücke wurde mitten im Auftrag neu gestartet. Einfach die Nachricht noch einmal schicken. |
| Antwort dauert lange | Die Brücke arbeitet Aufträge **nacheinander** ab, damit dein Abo-Limit geschont wird. Größere Aufgaben mit vielen Tabellen oder Dateien brauchen auch mal ein paar Minuten. Nach 10 Minuten bricht Nexus ab und meldet „Die Claude-Brücke hat nach 10 Minuten nicht geantwortet“. Dann die Aufgabe kleiner formulieren. |
| Mein Kollege bekommt keine Antwort über die Brücke | Richtig so: Deine Brücke beantwortet nur deine Nachrichten. Er braucht eine eigene Brücke (siehe oben) oder den API-Key. |
| Es läuft trotz Brücke über den API-Key | Ist die Brücke wirklich „verbunden“? Und hat **die Person, die Claude angesprochen hat**, selbst eine Brücke? Es zählt die Brücke der Person, die schreibt. |

### Sicherheit

- Claude hat über die Brücke **keine Shell und keinen Zugriff auf Dateien des Servers**. Es bekommt ausschließlich die Nexus-Werkzeuge (Nachrichten, Tabellen, Dateien im Datenträger, Wiki).
- Claude arbeitet dabei mit **deinen Rechten** in Nexus: Es sieht und ändert nur, was dein Account auch darf. Löschen braucht wie gewohnt deine Freigabe per Button.
- Die Tokens stehen nur in `.env` auf dem Server. Diese Datei wird nicht ins Repo hochgeladen.
- Brauchst du die Brücke nicht mehr, stoppe sie mit `docker compose stop claude-bridge` und lösche in Nexus unter **API & Claude-Zugang** den Token „Claude-Brücke“ (Papierkorb-Symbol). Damit ist sie sofort ausgesperrt.

## 10. Desktop-App verteilen

Den **Windows-Installer** (mit eingebautem lokalem Modus, ohne Docker) baut GitHub Actions automatisch bei jedem Push (Workflow **Nexus Windows-Installer**, Datei `.github/workflows/nexus-windows.yml` im Repo-Hauptordner). Er liegt danach unter **Releases → „Nexus – neueste Testversion (Windows)“**.

Ältere Variante für alle Systeme (Workflow-Datei `nexus/.github/workflows/desktop.yml`; GitHub führt sie nur aus, wenn sie in den Repo-Hauptordner `.github/workflows/` verschoben wird):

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

## 11. Updates, Backups, Wartung

**Update:**
```bash
cd nexus && git pull && docker compose up -d --build
```

Nutzt du die Claude-Brücke (Schritt 9), hängst du `--profile bridge` an, damit sie mit aktualisiert wird:

```bash
cd nexus && git pull && docker compose --profile bridge up -d --build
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
| Claude antwortet „nicht eingerichtet“ | API-Key in den Server-Einstellungen eintragen (Schritt 8a) oder die Claude-Brücke einrichten (Schritt 9). |
| Probleme mit der Claude-Brücke | Siehe Schritt 9, „Wenn etwas nicht klappt“. |
