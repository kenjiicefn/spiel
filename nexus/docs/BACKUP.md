# Sicherung, Wiederherstellung und Umzug

Einstellungen eines Servers (Gilde) > **Sicherung** (nur Besitzer). Befehlspalette: „Backup jetzt erstellen“, „Server aus Sicherung importieren“.

## Was wird gesichert?
Alle Daten der Gilde (Kanäle, Nachrichten, Aufgaben, CRM, Belege, Kalender, Wiki, Datenbanken, Rollen, Einstellungen) und alle Dateien. Die Tabellen werden zur Laufzeit aus dem Datenbankschema ermittelt, neue Module werden automatisch mitgenommen.

Format `.nexus` = ZIP mit `manifest.json` (Formatversion, App-Version, Migrationsstand, Tabellen/Zeilen, Datei-Liste mit SHA-256, Gesamtprüfsumme), `tables/*.ndjson` und `files/<id>`.

**Nie enthalten:** Passwort-Hashes, Sitzungen, API-Tokens, 2FA/TOTP, Push-Abos, Einladungen, Konnektor-/Integrations-Zugangsdaten, Feed-/API-Schlüssel. Nach dem Import müssen Konnektoren und Integrationen **neu verbunden** werden.

## Automatische Sicherung
Täglich oder wöchentlich zur vollen Stunde (Serverzeit), Aufbewahrung der letzten N *automatischen* Sicherungen (manuelle bleiben). Standardordner: `DATA_DIR/backups/<gilden-id>`. Eigener Ordner nur in der Desktop-App (`NEXUS_LOCAL=1`) oder mit `BACKUP_ALLOW_CUSTOM_DIR=1`.

## Import
Immer in einen **neuen** Server, nie Überschreiben. Ablauf: hochladen und prüfen (Prüfsummen, Versionscheck) → Vorschau → Probelauf (kompletter Import in einer Transaktion, wird zurückgerollt) → Import. Alle IDs werden neu vergeben, Verweise bleiben konsistent. Mitglieder werden per Benutzername zugeordnet; für unbekannte entstehen Platzhalter-Konten ohne Login. Automationen, Webhooks, geplante Claude-Aufgaben und Auto-Veröffentlichung sind nach dem Import **ausgeschaltet**.

## Umzug lokal → Server
1. Lokal: Einstellungen > Sicherung > Exportieren.
2. Auf dem Zielserver mit denselben Benutzernamen registrieren.
3. Serverleiste > „Server aus Sicherung importieren“, Datei wählen.
4. Vorschau und Probelauf prüfen, importieren.
5. Konnektoren neu verbinden, Automationen aktivieren.
Besitz lässt sich vor dem Verlassen übertragen (Server verlassen > „Besitz übertragen“).

## Umgebungsvariablen
`IMPORT_MAX_BYTES` (Standard 10 GiB), `IMPORT_MAX_UNCOMPRESSED` (40 GiB), `IMPORT_MAX_ROWS` (20 Mio.), `BACKUP_ALLOW_CUSTOM_DIR`, `BACKUP_TICK_MS` (Scheduler-Takt, Standard 60 s).
