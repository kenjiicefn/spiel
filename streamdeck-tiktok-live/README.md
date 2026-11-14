# TikTok Live Stats – Stream Deck Plugin

Zeigt deine TikTok-Live-Zahlen live auf den Tasten deines Stream Decks.

| Taste | Anzeige | Tastendruck |
|---|---|---|
| **Zuschauer** | aktuelle Zuschauer, darunter die Spitze | wechselt zu „Spitze“ |
| **Einnahmen** | geschätzte Einnahmen aus Geschenken | wechselt zu Diamanten |
| **Likes** | Likes (und Shares) im Live | – |
| **Neue Follower** | Follower seit Session-Start | – |
| **Geschenke** | Anzahl Geschenke, Diamanten | wechselt zu Top-Geschenk |
| **Live-Dauer / Reset** | Dauer der Session | 1 s halten = alle Zähler zurücksetzen |
| **Satz aufnehmen** | „REC“, Zeit während der Aufnahme | Start/Stopp, speichert als `.wav` |
| **Sätze abspielen** | „AN“/„AUS“ mit Countdown bis zum nächsten Satz | Sätze automatisch abspielen an/aus |
| **Mikrofon stumm** | „AN“ oder „STUMM“ mit Countdown bis zum nächsten kurzen Entstummen | schaltet dein Windows-Mikrofon stumm/an |

Ein kleiner Punkt oben rechts zeigt den Status: grün = verbunden, gelb = verbindet / nicht live, rot = Fehler.
Ist die Verbindung nicht grün, verbindet ein Tastendruck sofort neu.

## Installieren

1. Voraussetzung: **Stream Deck Software 7.1 oder neuer**.
2. `com.kilian.tiktok-live.streamDeckPlugin` doppelklicken, Stream Deck installiert es.
3. Aktionen aus der Kategorie **TikTok Live Stats** auf Tasten ziehen.
4. In den Einstellungen einer Taste den **Standard-Namen** eintragen (ohne @). Er gilt für alle Tasten.
5. **Mehrere Accounts:** Trage bei einer Taste unter **Account dieser Taste** einen anderen Namen ein, dann zeigt genau diese Taste die Zahlen dieses Accounts (kleiner „@name“ am unteren Rand). Pro Account läuft eine eigene Verbindung mit eigenen Zählern, und der „Live-Dauer“-Reset gilt nur für den Account seiner Taste.

Sobald du live gehst, verbindet sich das Plugin automatisch (es versucht es alle ~20 Sekunden erneut).

## Mikrofon-Taste und „bin noch da“

Die Taste **Mikrofon stumm** schaltet das ausgewählte **Windows-Mikrofon** stumm und wieder an (wie der Stumm-Schalter in den Windows-Soundeinstellungen). Das wirkt auf jedes Programm, das dieses Mikrofon benutzt, also auch auf TikTok Live Studio. Solange es stumm ist, wird alle 20 Minuten für 3 Sekunden entstummt und danach wieder stumm geschaltet, damit der Live nicht wegen Inaktivität endet. Drückst du die Taste während dieses kurzen Entstummens, bleibt das Mikrofon an.

Einstellungen (in den Tasten-Einstellungen): **Mikrofon** (Auswahlliste, Standard = Windows-Standardmikrofon; wähle das Mikrofon, das in TikTok Live Studio eingestellt ist), **Kurz entstummen** an/aus, **Alle (Minuten)** und **Dauer (Sekunden)**.

Nur unter Windows. Das Plugin startet dafür im Hintergrund ein verstecktes PowerShell-Fenster, das nichts installiert und nichts ins Internet sendet.

## Sätze: deine aufgenommenen Sätze, als würdest du sprechen

Alle paar Minuten (Standard: zufällig 3 bis 4) wird einer deiner aufgenommenen Sätze abgespielt, nie zweimal derselbe hintereinander. Ein echtes Mikrofon kann kein Programm direkt „besprechen“, deshalb braucht es einmal das kostenlose virtuelle Kabel **VB-CABLE**. TikTok Live Studio hört dann das Kabel als Mikrofon, und dort laufen **dein echtes Mikrofon und die Sätze zusammen**.

**Einmalige Einrichtung (3 Schritte):**
1. [VB-CABLE](https://vb-audio.com/Cable/) herunterladen, als Administrator installieren, PC neu starten.
2. Windows: Rechtsklick auf das Lautsprecher-Symbol → Soundeinstellungen → **Weitere Soundeinstellungen** → Reiter **Aufnahme** → dein echtes Mikrofon doppelklicken → Reiter **Abhören** → Haken bei **„Dieses Gerät wiedergeben“** → bei „Wiedergabe über dieses Gerät“ **CABLE Input** wählen → OK.
3. TikTok Live Studio: als Mikrofon **CABLE Output** wählen.

Das Plugin erkennt das Kabel selbst (Einstellung „Sätze laufen über“ = Automatisch); die Taste zeigt dann „· Kabel“. Weil dein echtes Mikrofon durchs Kabel läuft, schaltet die Taste **Mikrofon stumm** auch deine Stimme für TikTok stumm, während die Sätze weiterlaufen.

**Benutzen:**
- **Aufnehmen:** Taste **Satz aufnehmen** drücken, sprechen, nochmal drücken (max. 30 Sekunden, vom Windows-Standardmikrofon, es darf nicht stumm sein). Gespeichert wird in `Dokumente\TikTok Live Stats\Saetze` (Knopf „Ordner mit Sätzen öffnen“ in den Einstellungen). Eigene Dateien kannst du dort hineinlegen: **WAV (unkomprimiert) oder MP3**. Andere Formate (z. B. M4A) werden nicht erkannt, bitte vorher in MP3 umwandeln.
- **Abspielen:** Taste **Sätze abspielen** drücken (AN). Standardmäßig spielt das nur, solange dein Mikrofon **stumm** ist, also wenn du weg bist (abschaltbar in den Einstellungen). Nach einem Neustart von Stream Deck ist es wieder aus.

**Ohne Kabel:** Dann kommen die Sätze aus deinen Lautsprechern, und dein Mikrofon nimmt sie über den Raum auf (Taste zeigt „· Boxen“). Dafür wird das Mikrofon für die Dauer des Satzes kurz entstummt. Mit Kopfhörern geht das nicht, und die Qualität hängt vom Raum ab.

Nur unter Windows (nutzt winmm; MP3 wird mit der kleinen freien Bibliothek NLayer gelesen, siehe `THIRD-PARTY-NOTICES.md`).

## Einnahmen

Die Zahl ist eine **Schätzung**: `Diamanten × Wert pro Diamant`. TikTok gibt keine Echtzeit-Einnahmen heraus, und die echte Auszahlung hängt von Land, Abzügen und Kurs ab. Der Standardwert ist 0,005 pro Diamant (≈ 1 Diamant = 0,5 Cent). Passe **Wert / Diamant** und **Währung** an deine echte Abrechnung an.

## Wie kommen die Daten zustande?

Es gibt keine offizielle Live-Schnittstelle für diese Zahlen. Das Plugin nutzt wie das Max-Live-Overlay in diesem Repo das inoffizielle Paket [`tiktok-live-connector`](https://github.com/zerodytrash/TikTok-Live-Connector) und liest den öffentlichen Live-Datenstrom deines Kontos. Deshalb:

- kann TikTok etwas ändern und das Plugin vorübergehend stören,
- ist der optionale **Euler API-Key** (Einstellungen) hilfreich, wenn die Verbindung oft scheitert.
- Likes, Follower und Geschenke werden **ab Verbindungsstart** gezählt, nicht rückwirkend.

## Entwickeln

```bash
npm install
npm run build   # baut com.kilian.tiktok-live.sdPlugin/bin/plugin.js
npm test        # Unit-Tests + Test mit simuliertem Stream Deck
npm run pack    # erzeugt die .streamDeckPlugin-Datei
node tools/make-icons.cjs   # Icons neu erzeugen (Playwright)
```

Zum Testen am echten Stream Deck: `npx streamdeck link com.kilian.tiktok-live.sdPlugin`, dann `npm run watch`.

Aufbau: `src/scripts.ts` (PowerShell/C#-Hilfsprogramme für Mikrofon und Sätze), `src/stats.ts` (Zähler), `src/tiktok.ts` (Verbindung), `src/actions.ts` (Tasten), `src/render.ts` (Tastenbild als SVG), `ui/settings.html` (Einstellungen).
