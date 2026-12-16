# Nexus lokal auf deinem Windows-PC testen

## Am einfachsten: Windows-Installer (ohne Docker)

1. Auf GitHub das Repo `kenjiicefn/spiel` öffnen, rechts auf **Releases** klicken und **„Nexus – neueste Testversion (Windows)“** öffnen.
   (Alternativ: **Actions → Nexus Windows-Installer →** letzter Lauf **→ Artifacts → Nexus-Windows-Installer**.)
2. **`Nexus-Setup-….exe`** herunterladen und starten.
   Windows zeigt eventuell **„Der Computer wurde durch Windows geschützt“**, weil die Datei nicht signiert ist: auf **Weitere Informationen → Trotzdem ausführen** klicken.
3. Nexus öffnet sich. **„Lokal auf diesem PC“** wählen. Beim ersten Start richtet Nexus seine Datenbank ein (ein paar Sekunden).
4. **Registrieren**: der erste Account wird Besitzer. Fertig.

Alles läuft auf deinem Rechner: Datenbank, Sprach-/Videoserver und Nexus selbst. Kein Docker, kein Internet nötig (nur für Updates und für Dienste, die du selbst anbindest).

- **Updates:** Die Desktop-App aktualisiert sich selbst. Sie prüft das Release `nexus-latest` auf GitHub, lädt eine neue Version im Hintergrund und installiert sie beim nächsten Beenden. Sofort prüfen: Tray-Menü → „nach Updates suchen“. Deine Daten bleiben erhalten. Neu herunterladen musst du nur, wenn das Auto-Update fehlschlägt (Protokoll: `nexus.log`, Zeilen mit `[update]`).

- **Daten:** `%APPDATA%\Nexus\local` (im Tray-Menü: **Lokale Daten öffnen**). Protokoll: `nexus.log` im selben Ordner.
- **Beenden:** Schließen legt Nexus in den Tray (unten rechts). Ganz beenden: Rechtsklick aufs Tray-Symbol → **Beenden**.
- **Zurücksetzen:** Nexus beenden und den Ordner `%APPDATA%\Nexus\local` löschen.
- Fragt die Windows-Firewall beim ersten Start nach Zugriff: **Abbrechen** reicht, Nexus lauscht nur auf diesem PC (127.0.0.1).
- Anrufe funktionieren lokal zwischen Fenstern/Konten auf diesem PC. Für Gespräche mit deinem Kollegen über das Internet braucht ihr einen Server (`deploy/README.md`).

---

## Alternative: mit Docker

So läuft Nexus auf deinem eigenen Rechner unter http://localhost:3000, ohne Domain und ohne Server. Gut zum Ausprobieren. Für den echten Betrieb mit deinem Kollegen ist `deploy/README.md` gedacht.

## 1. Docker Desktop installieren (einmalig)

1. **Virtualisierung einschalten:** Startmenü → „PowerShell“ eintippen → Rechtsklick → **Als Administrator ausführen**. Dort ausführen:
   ```powershell
   wsl --install
   ```
   Das schaltet „Plattform für virtuelle Computer“ und WSL ein. Danach den **PC neu starten**. Fragt nach dem Neustart ein Ubuntu-Fenster nach Benutzername und Passwort: beliebige Werte eingeben oder das Fenster schließen. Nexus braucht Ubuntu nicht.
2. https://www.docker.com/products/docker-desktop/ öffnen und **Download for Windows** wählen.
3. Den Installer ausführen. Fragt er, für wen installiert werden soll, **All-users installation** wählen. Die Option **WSL 2** angehakt lassen.
4. **Docker Desktop** öffnen. Die Anmeldung kannst du überspringen.
5. Warten, bis unten links **Engine running** steht.

## 2. Code herunterladen

**Ohne Git (einfach):**
1. Auf GitHub das Repo `kenjiicefn/spiel` öffnen.
2. Oben links den Branch auf `claude/sharp-knuth-04g5y3` umstellen.
3. Auf **Code → Download ZIP** klicken.
4. Das ZIP entpacken, z. B. nach `C:\Nexus`.

**Mit Git:**
```bash
git clone https://github.com/kenjiicefn/spiel.git
```
```bash
cd spiel
```
```bash
git checkout claude/sharp-knuth-04g5y3
```

## 3. Starten

Im Ordner `nexus` die Datei **`start-local.bat`** doppelklicken.

- Beim ersten Mal baut Docker die App. Das dauert 5 bis 10 Minuten.
- Danach öffnet sich der Browser auf http://localhost:3000.
- Der erste Account, den du registrierst, ist Admin.

Beenden: **`stop-local.bat`** doppelklicken. Deine Daten (Nachrichten, Dateien, Datenbanken) bleiben erhalten und sind beim nächsten Start wieder da.

## 4. Was du ausprobieren kannst

- **Zweiter Nutzer:** ein Inkognito-Fenster öffnen (Strg+Umschalt+N), dort einen zweiten Account registrieren und per Einladungslink beitreten. Dann kannst du dir selbst schreiben.
- **Chat:** Suche mit Filtern, Umfrage, Pins und Lesezeichen, Nachricht für später planen, Sprachnachricht, Slash-Befehle (`/` tippen).
- **Calls:** Sprachkanal öffnen: Lobby mit Geräte- und Mikrofontest, Hand heben, Reaktionen, Call-Chat, Soundboard. Kamera und Mikrofon erlauben, wenn der Browser fragt. Mit zwei Fenstern im selben Kanal siehst du beide Seiten.
- **Aufgaben, Kunden, Rechnungen, Kalender:** in der Seitenleiste unter „Business“. Lege eine Firma, einen Deal und daraus ein Angebot und eine Rechnung an; „Heute“ fasst alles zusammen. Alle Eingaben sind Testdaten, nichts verlässt deinen PC.
- **Social-Planer, Team-Stand, Konnektoren:** der Planer plant und gibt frei; veröffentlicht wird nur, wenn du einen Dienst verbunden hast. Der Team-Stand zeigt, wer woran arbeitet.
- **Globale Suche:** Strg+K (Mac: ⌘K) und lostippen. Treffer öffnen die konkrete Aufgabe, Rechnung, Nachricht usw.
- **Benachrichtigungen:** Glocke links unten. Unter Einstellungen → Zentrale & Push stellst du Ruhezeiten und Push ein. Nexus lässt sich im Browser als App installieren.
- **Englisch:** Einstellungen → Darstellung → Sprache.
- **Datenbanken, Wiki, Datenträger:** neuen Kanal anlegen und den Typ wählen.
- **Statistiken:** Servername oben links → „Server-Statistiken“; Einstellungen (Zahnrad) → „Meine Statistiken“.

Tastatur: `?` zeigt die Kürzel. Die Bedienung funktioniert komplett ohne Maus (Skip-Link, sichtbarer Fokus); auf dem Handy sind die Touch-Ziele groß genug.

## 5. Claude aktivieren (optional)

Dafür brauchst du einen Anthropic-API-Key (console.anthropic.com, nutzungsbasiert bezahlt). Es gibt zwei Wege:

- **In der App:** Server-Einstellungen → „Claude & Konnektoren“ → Key eintragen.
- **Für alle Server:** Die Datei `.env.local` im Ordner `nexus` mit dem Editor öffnen und `ANTHROPIC_API_KEY=...` eintragen. Danach `stop-local.bat` und `start-local.bat` ausführen.

Die Datei `.env.local` wird nicht ins Repo hochgeladen.

### Claude über dein Abo testen (Claude-Brücke)

Statt eines API-Keys kannst du auch lokal dein Claude-Abo (Pro/Max) ausprobieren. Ehrlich gesagt: Lokal läuft die Brücke nur, **solange dein PC an ist und Docker Desktop läuft**. Das eigentliche Ziel ist die Brücke auf dem Server, die rund um die Uhr antwortet: `deploy/README.md`, Schritt 9 „Claude über dein Abo (Claude-Brücke)“. Dort sind auch die Tokens genau erklärt.

1. Nexus mit `start-local.bat` starten und dich anmelden.
2. In PowerShell den Abo-Token erzeugen, im Browser bestätigen und den Token (`sk-ant-oat01-…`) kopieren:
   ```powershell
   claude setup-token
   ```
3. In Nexus: **Zahnrad unten links → API & Claude-Zugang**, Token-Name `Claude-Brücke`, **Token erstellen** und den Token (`nx_…`) kopieren.
4. `.env.local` im Ordner `nexus` mit dem Editor öffnen und diese Zeilen ergänzen (deine echten Tokens statt der Platzhalter), dann speichern:
   ```
   BRIDGE_NEXUS_TOKEN=nx_DEIN_NEXUS_TOKEN
   CLAUDE_CODE_OAUTH_TOKEN=sk-ant-oat01-DEIN_ABO_TOKEN
   BRIDGE_CLAUDE_MODEL=
   ```
   Lass `ANTHROPIC_API_KEY` in `.env.local` dabei **leer**. Die lokale Brücke liest dieselbe Datei, und steht dort ein API-Key, nutzt Claude Code in der Brücke diesen Key statt deines Abos. Dann entstehen doch API-Kosten.
5. In PowerShell im Ordner `nexus` die Brücke starten:
   ```powershell
   docker compose -f docker-compose.local.yml --profile bridge up -d --build
   ```
6. Prüfen: Unter **API & Claude-Zugang** steht „Claude-Brücke (dein Claude-Abo): verbunden“. Dann in einem Kanal `@Claude hallo` schreiben.

Protokoll der Brücke ansehen (muss „Claude-Brücke bereit“ zeigen):
```powershell
docker compose -f docker-compose.local.yml logs claude-bridge
```

`start-local.bat` startet die Brücke nicht mit. Führe nach dem Start bei Bedarf wieder den Befehl aus Punkt 5 aus. Die Tokens sind Geheimnisse: nicht in Chats posten, nicht ins Repo.

## 6. Mit Kollegen testen?

Kamera und Mikrofon funktionieren im Browser nur über HTTPS oder auf `localhost`. Mit dem **Windows-Installer** geht es trotzdem auch mit dem Handy: Tray-Menü bzw. Einstellungsfenster → **„Im WLAN freigeben (Handy)“** einschalten, den QR-Code mit dem Handy im selben WLAN scannen und die Zertifikatswarnung einmal bestätigen (selbst signiertes Zertifikat, HTTPS auf Port 3718). Bei der Docker-Variante erreicht dein Kollege Nexus im selben WLAN nur per `http://<deine-PC-IP>:3000` ohne Voice und Video. Für echte gemeinsame Tests über das Internet nutzt ihr den VPS: `deploy/README.md`.

## 7. Desktop-App (optional)

Die Desktop-App braucht zusätzlich Node 22 und pnpm. Im Ordner `nexus`:

```bash
pnpm install
```
```bash
pnpm desktop
```

Als Server-Adresse `http://localhost:3000` eingeben. Den fertigen Windows-Installer findest du auf GitHub unter Releases (`nexus-latest`), siehe oben.

## Sicherheit und Grenzen beim lokalen Test

- Der lokale Server lauscht nur auf diesem PC (127.0.0.1). Die WLAN-Freigabe schaltest du bewusst ein und aus; wer im selben WLAN ist, erreicht dann die Anmeldeseite.
- Tokens (Claude-Abo, GitHub, Konnektoren) werden verschlüsselt in der lokalen Datenbank abgelegt. Teile sie nie im Chat und lade `.env.local` nirgends hoch.
- Der **Code-Kanal** (Claude Code mit Shell und GitHub-Repo) läuft nur im lokalen Modus und nur für den Besitzer. Claude bekommt dein GitHub-Token nicht; gepusht wird nur auf Arbeits-Branches und nach deiner Bestätigung.
- **Ehrlich:** Getestet wurde mit Simulationen. Mit einem echten Claude-Abo, echtem GitHub und echten Plattformen (Social-Netzwerke, Zahlungsdienste) wurde Nexus nicht ausprobiert. Der Windows-Installer ist unsigniert, das Auto-Update wurde nicht über viele echte Releases hinweg geprüft. Weitere bekannte Grenzen: [README.md](README.md#ehrliche-grenzen).
- Für Entwickler: die automatischen Tests (`e2e/`) laufen gegen einen Entwicklungsserver, nicht gegen die Installer-Version; siehe „Tests“ in der README.

## Probleme

| Problem | Lösung |
|---|---|
| Installer: „Virtual Machine Platform … is not enabled“ | PowerShell als Administrator: `wsl --install`, PC neu starten, Installer erneut starten und „All-users installation“ wählen |
| Docker: „Virtualisierung deaktiviert“ / „Virtualization support not detected“ | Im BIOS/UEFI Intel VT-x bzw. AMD SVM einschalten. Prüfen im Task-Manager → Leistung → CPU: „Virtualisierung: Aktiviert“ |
| „Docker wurde nicht gefunden“ | Docker Desktop installieren, PC neu starten |
| „Docker läuft noch nicht“ | Docker Desktop öffnen und auf „Engine running“ warten |
| Port 3000, 7880 oder 5432 ist belegt | Das andere Programm beenden, das den Port nutzt |
| Voice verbindet nicht | Windows-Firewall: Docker Desktop erlauben. Danach `stop-local.bat` und `start-local.bat` ausführen |
| Etwas anderes geht schief | In PowerShell im Ordner `nexus` ausführen: `docker compose -f docker-compose.local.yml logs nexus` |
| Alles zurücksetzen (**löscht alle lokalen Daten**) | `docker compose -f docker-compose.local.yml down -v` |
| Neue Version holen | Code neu herunterladen bzw. `git pull`, dann `start-local.bat` (baut automatisch neu) |
