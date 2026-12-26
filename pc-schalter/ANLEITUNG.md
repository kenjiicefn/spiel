# PC-Schalter: PC vom Handy ein- und ausschalten

- **An:** Die Fritzbox weckt den PC über das LAN-Kabel.
- **Aus:** Eine kleine Seite auf dem PC, geschützt mit deiner PIN.
- **Von unterwegs:** Dein Handy ist per WireGuard-VPN im Heimnetz. Der PC steht nicht offen im Internet.

## 1. PC einrichten

1. ZIP komplett entpacken, nicht direkt aus dem ZIP starten.
2. `einrichten.bat` doppelklicken und die Windows-Abfrage mit Ja bestätigen. Warnt Windows vor einer unbekannten Datei: „Weitere Informationen“, dann „Trotzdem ausführen“.
3. PIN ausdenken (6 bis 12 Ziffern) und die angezeigte Adresse aufschreiben, zum Beispiel `http://192.168.178.20:8765`.
4. PC neu starten und ins BIOS gehen (beim Start meist Entf oder F2). Die Namen sind je nach Hersteller anders:
   - „Wake on LAN“, „Power On By PCI-E“ oder „Resume by LAN“: **einschalten**
   - „ErP“ oder „Deep Sleep“: **ausschalten**, sonst ist die Netzwerkkarte ohne Strom

Das Skript schaltet den Windows-Schnellstart aus und verhindert, dass der PC im Netzbetrieb von selbst einschläft. Er läuft also, bis du ihn ausschaltest.

## 2. Fritzbox einrichten

Öffne `http://fritz.box` am PC.

1. **Heimnetz > Netzwerk:** beim PC auf den Stift. „Diesem Netzwerkgerät immer die gleiche IPv4-Adresse zuweisen“ einschalten.
2. Dort gibt es auch den Knopf **„Computer starten“**. Den brauchst du später zum Einschalten.
3. Die Option „Diesen Computer automatisch starten, sobald aus dem Internet darauf zugegriffen wird“ **auslassen**. Sonst kann schon die offene Handy-Seite den PC wieder wecken.
4. **Internet > MyFRITZ!-Konto:** anmelden, damit die Fritzbox von unterwegs auffindbar ist.
5. **Internet > Freigaben > VPN (WireGuard):** Verbindung hinzufügen, für ein einzelnes Gerät. WireGuard-App aufs Handy laden und den QR-Code scannen. Den Code niemandem zeigen.

WireGuard braucht FRITZ!OS 7.50 oder neuer. Die 6490 Cable und die 6590 Cable können es nicht.

## 3. Fernzugriff zum Programmieren

Auf dem PC `https://remotedesktop.google.com/access` in Chrome öffnen, Fernzugriff einrichten und eine eigene PIN setzen. Auf dem Gerät, mit dem du programmierst, dieselbe Seite oder die App öffnen.

## 4. Test vor der Abreise

Am Handy **WLAN aus**, mobile Daten an, WireGuard an:

1. Adresse aus Schritt 1 öffnen und als Lesezeichen oder auf den Startbildschirm legen.
2. **Herunterfahren** tippen und 60 Sekunden warten, bis der PC wirklich aus ist.
3. Fünf Minuten warten, dann `http://fritz.box` öffnen: Heimnetz > Netzwerk > Stift beim PC > **Computer starten**.
4. Nach ein bis zwei Minuten zeigt die Seite „PC ist an“.
5. Per Chrome Remote Desktop verbinden und an Windows anmelden.
6. Alles noch einmal wiederholen.

## Wenn etwas nicht klappt

- **PC geht aus, aber nicht wieder an:** BIOS-Punkte prüfen. Bei manchen PCs hilft auch ein neuer Netzwerktreiber vom Hersteller. Geht es gar nicht, nimm eine WLAN-Steckdose und stell im BIOS „Restore on AC Power Loss“ auf „Power On“. Den Strom erst trennen, wenn der PC heruntergefahren ist.
- **Seite lädt nicht:** Der PC ist aus oder WireGuard ist nicht verbunden. Lädt `fritz.box`, steht das VPN.
- **VPN geht daheim im WLAN, aber nicht unterwegs:** Dein Anschluss hat vielleicht keine eigene IPv4-Adresse, oder das fremde WLAN blockiert VPN. Probier mobile Daten.
- **VPN verbunden, aber fremdes WLAN stört:** Nutzt das WLAN dort auch `192.168.178.x`, nimm mobile Daten.
- **PIN fünfmal falsch:** 15 Minuten warten.

Nicht gespeicherte Arbeit geht beim Herunterfahren und beim Neustart verloren.

Wieder entfernen: `entfernen.bat` doppelklicken.
