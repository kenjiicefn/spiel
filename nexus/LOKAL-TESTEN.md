# Nexus lokal auf deinem Windows-PC testen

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
- **Voice/Video/Bildschirm teilen:** beide Fenster im selben Sprachkanal. Kamera und Mikrofon erlauben, wenn der Browser fragt.
- **Statistiken:** Servername oben links → „Server-Statistiken“. Unter Einstellungen (Zahnrad) → „Meine Statistiken“.
- **Premium-Funktionen:** Einstellungen → Mein Profil, Darstellung, Benachrichtigungen, Sprache & Video.
- **Datenbanken, Wiki, Datenträger:** neuen Kanal anlegen und den Typ wählen.

## 5. Claude aktivieren (optional)

Dafür brauchst du einen Anthropic-API-Key (console.anthropic.com, nutzungsbasiert bezahlt). Es gibt zwei Wege:

- **In der App:** Server-Einstellungen → „Claude & Konnektoren“ → Key eintragen.
- **Für alle Server:** Die Datei `.env.local` im Ordner `nexus` mit dem Editor öffnen und `ANTHROPIC_API_KEY=...` eintragen. Danach `stop-local.bat` und `start-local.bat` ausführen.

Die Datei `.env.local` wird nicht ins Repo hochgeladen.

## 6. Mit Kollegen testen?

Kamera und Mikrofon funktionieren im Browser nur über HTTPS oder auf `localhost`. Im selben WLAN könnte dein Kollege zwar über `http://<deine-PC-IP>:3000` chatten, aber ohne Voice und Video. Für echte gemeinsame Tests nutzt ihr den VPS: `deploy/README.md`.

## 7. Desktop-App (optional)

Die Desktop-App braucht zusätzlich Node 22 und pnpm. Im Ordner `nexus`:

```bash
pnpm install
```
```bash
pnpm desktop
```

Als Server-Adresse `http://localhost:3000` eingeben. Fertige Installer gibt es später über GitHub Releases.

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
