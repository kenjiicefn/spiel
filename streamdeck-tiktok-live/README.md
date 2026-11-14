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
| **Stumm (Soundquelle)** | „TON AN“ oder „STUMM“ mit Countdown bis zum nächsten kurzen Entstummen | schaltet den Ton für TikTok Live Studio stumm/an |

Ein kleiner Punkt oben rechts zeigt den Status: grün = verbunden, gelb = verbindet / nicht live, rot = Fehler.
Ist die Verbindung nicht grün, verbindet ein Tastendruck sofort neu.

## Installieren

1. Voraussetzung: **Stream Deck Software 7.1 oder neuer**.
2. `com.kilian.tiktok-live.streamDeckPlugin` doppelklicken, Stream Deck installiert es.
3. Aktionen aus der Kategorie **TikTok Live Stats** auf Tasten ziehen.
4. In den Einstellungen einer Taste den **Standard-Namen** eintragen (ohne @). Er gilt für alle Tasten.
5. **Mehrere Accounts:** Trage bei einer Taste unter **Account dieser Taste** einen anderen Namen ein, dann zeigt genau diese Taste die Zahlen dieses Accounts (kleiner „@name“ am unteren Rand). Pro Account läuft eine eigene Verbindung mit eigenen Zählern, und der „Live-Dauer“-Reset gilt nur für den Account seiner Taste.

Sobald du live gehst, verbindet sich das Plugin automatisch (es versucht es alle ~20 Sekunden erneut).

## Stumm-Taste und „bin noch da“

Die Taste **Stumm (Soundquelle)** steuert das Programm [`soundquelle`](../soundquelle) auf deinem PC, dessen Ausgabe du in TikTok Live Studio als Audioquelle gewählt hast. Stumm heißt: nichts geht mehr an TikTok. Du hörst deine Programme weiter. Solange es stumm ist, wird alle 20 Minuten für 3 Sekunden entstummt, damit der Live nicht wegen Inaktivität endet (Abstand, Dauer und ein optionales leises Signal stellst du in der Soundquelle ein). Die Soundquelle muss laufen; der Port steht standardmäßig auf 3010 (Feld „Soundquelle-Port“, nur ändern wenn nötig). Ein zusätzlich in TikTok Live Studio gewähltes Mikrofon wird nicht stumm geschaltet, wähle dort nur „CABLE Output“.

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

Aufbau: `src/stats.ts` (Zähler), `src/tiktok.ts` (Verbindung), `src/actions.ts` (Tasten), `src/render.ts` (Tastenbild als SVG), `ui/settings.html` (Einstellungen).
