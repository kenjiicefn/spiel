# PC-Schalter: PC vom Handy ein- und ausschalten

Funktioniert ohne Zugang zur Fritzbox.

- **An:** Dein Echo zu Hause schickt dem PC das Wecksignal. Du löst es in der Alexa-App aus.
- **Aus:** Eine kleine Seite auf dem PC, geschützt mit deiner PIN.
- **Von unterwegs:** Tailscale verbindet Handy und PC privat miteinander. Der PC steht nicht offen im Internet.

**Voraussetzung:** Der Echo bleibt zu Hause eingesteckt und ist im selben Netz wie der PC, nicht im Gast-WLAN.

## 1. Tailscale

1. Am PC von `https://tailscale.com/download` installieren und anmelden, zum Beispiel mit Google.
2. Am Handy die App **Tailscale** installieren, mit **demselben Konto** anmelden und einschalten.

## 2. PC-Schalter

1. ZIP komplett entpacken und `einrichten.bat` doppelklicken, Abfrage mit Ja bestätigen.
2. PIN ausdenken (6 bis 12 Ziffern).
3. Aufschreiben: „Adresse fürs Handy unterwegs“ und „MAC-Adresse für Alexa“.

Das Skript schaltet den Windows-Schnellstart aus und verhindert, dass der PC im Netzbetrieb von selbst einschläft. Er läuft also, bis du ihn ausschaltest.

## 3. Alexa

1. In der Alexa-App den Skill **Wake on LAN** von Oscar Penelo suchen und aktivieren. Er kommt nicht von Amazon. Ein Gerät ist laut Nutzerberichten kostenlos.
2. Auf der Seite, die der Skill nennt, mit demselben Amazon-Konto anmelden. Ein Gerät anlegen: Name `Computer`, dazu die MAC-Adresse.
3. In der Alexa-App nach neuen Geräten suchen. Danach lässt sich „Computer“ dort einschalten.

## 4. BIOS

Beim Start meist Entf oder F2 drücken. Die Namen sind je nach Hersteller anders:

- „Wake on LAN“, „Power On By PCI-E“ oder „Resume by LAN“: **einschalten**
- „ErP“ oder „Deep Sleep“: **ausschalten**

Als Reserve, falls vorhanden: „RTC Alarm“ oder „Power On By RTC“ schaltet den PC täglich zu einer festen Uhrzeit ein. Brauchst du ihn dann nicht, schaltest du ihn mit der Handy-Seite wieder aus.

## 5. Fernzugriff zum Programmieren

Am PC `https://remotedesktop.google.com/access` in Chrome öffnen, Fernzugriff einrichten und eine eigene PIN setzen.

## 6. Test vor der Abreise

Am Handy **WLAN aus**, mobile Daten an, Tailscale an:

1. Tailscale-Adresse öffnen und auf den Startbildschirm legen.
2. **Herunterfahren** tippen und warten, bis der PC wirklich aus ist. Dann noch fünf Minuten warten.
3. In der Alexa-App „Computer“ einschalten.
4. Nach ein bis zwei Minuten zeigt die Seite „PC ist an“, **ohne dass du dich am PC anmeldest**.
5. Per Chrome Remote Desktop verbinden und an Windows anmelden.
6. Alles noch einmal wiederholen.

## Wenn etwas nicht klappt

- **PC geht nicht an:** MAC-Adresse und BIOS-Punkte prüfen. Reserve: Eine WLAN-Steckdose nehmen und im BIOS „Restore on AC Power Loss“ auf „Power On“ stellen. Den Strom erst trennen, wenn der PC heruntergefahren ist.
- **PC ist an, aber die Seite kommt erst nach der Anmeldung:** Am PC in Tailscale neben der Uhr unter Preferences „Run unattended“ einschalten.
- **PIN fünfmal falsch:** 15 Minuten warten.

Nicht gespeicherte Arbeit geht beim Herunterfahren und beim Neustart verloren.

Wieder entfernen: `entfernen.bat` doppelklicken. Tailscale deinstallierst du getrennt davon.
