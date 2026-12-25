# Claude Zentrale: Claude mit dem Echo verbinden

| Du sagst | Alexa macht |
|---|---|
| „Alexa, öffne Claude Zentrale“ | liest Neues vor und fragt dich die offenen Fragen ab |
| „Wie läuft es?“ | Stand aller Chats der letzten zwei Tage |
| „Was macht Kiezkaffee?“ | Stand dieses Chats |
| „Wer braucht mich?“ | geht die offenen Fragen einzeln durch, du antwortest frei |
| „Nachricht an Kiezkaffee“ | fragt nach dem Text und schickt ihn dorthin |
| „Neuer Auftrag: schreib mir einen Wochenplan“ | startet eine neue Claude-Sitzung (braucht den Boten) |

In einem Satz geht es auch: „Alexa, frag Claude Zentrale, wie es läuft“.
Freie Antworten liest Alexa vor dem Abschicken noch einmal vor. Ein einfaches Ja oder Nein geht direkt raus.

## Wie es funktioniert

    Claude-Chats  <-- Connector "Alexa" -->  Server (Cloudflare)  <-- Skill -->  Echo Dot
         ^                                        |
         +------ Alexa-Bote weckt den Chat <------+

- Die Chats melden Stand und Fragen über den Connector.
- Von selbst meldet sich der Echo auf zwei Wegen:
  - **Gelbes Licht und Ton** (immer dabei): Du fragst „Alexa, was sind meine Benachrichtigungen?“ und hörst,
    welcher Chat etwas hat. Den Satz gibt Amazon vor, freier Text ist dort nicht erlaubt.
  - **Laute Durchsage** (freiwillig, über den Dienst Voice Monkey): „Kiezkaffee braucht dich: Soll ich …?“
- Nach einer Durchsage hört der Echo nicht von allein zu. Zum Antworten sagst du „Alexa, öffne Claude Zentrale“.

## Einrichten (am PC)

Du brauchst [Node.js](https://nodejs.org), ein kostenloses Cloudflare-Konto und dein Amazon-Konto vom Echo. Melde dich damit
einmal in der [Alexa Developer Console](https://developer.amazon.com/alexa/console/ask) an und registriere dich (kostenlos).

1. **`EINRICHTEN.bat` doppelklicken** (Mac: `npm install && npm run einrichten`). Zweimal öffnet sich der Browser zum
   Anmelden: Cloudflare, dann Amazon. Kommt die Frage nach einem AWS-Konto: `n`.
2. **Alexa-App:** Mehr > Skills und Spiele > Ihre Skills > Entwickler > Claude Zentrale. Skill aktivieren und
   Benachrichtigungen erlauben.
3. **claude.ai:** Einstellungen > Connectors > eigenen Connector hinzufügen. Name `Alexa`, Adresse steht am Ende von Schritt 1.
   Stell die drei Werkzeuge auf „immer erlauben“, sonst wartet jeder Chat auf deine Freigabe.
4. **Regel für alle Chats:** Den Text aus [`REGEL.md`](REGEL.md) in deine globale `CLAUDE.md` kopieren.
   Ohne sie melden sich die Chats nicht von selbst.
5. **Alexa-Bote** (empfohlen, bringt Antworten sofort in den Chat): Auf [claude.ai/code/routines](https://claude.ai/code/routines)
   eine Aufgabe „Alexa-Bote“ anlegen, Text aus [`BOTE.md`](BOTE.md), Auslöser **API**, Connector „Alexa“ angehakt lassen,
   alle anderen entfernen. Token erzeugen, dann `EINRICHTEN.bat bote` ausführen und URL und Token einfügen.
6. **Laute Durchsagen** (freiwillig): Konto bei [voicemonkey.io](https://voicemonkey.io), Skill aktivieren, den Echo Dot als
   Gerät anlegen, dann `EINRICHTEN.bat stimme`.

Ruhezeit (22 bis 8 Uhr, keine lauten Durchsagen) steht in `wrangler.jsonc`. Nach einer Änderung Schritt 1 wiederholen.

## Gut zu wissen

- **Jeder im Raum kann antworten.** Darum sagt `REGEL.md`: Geld, Löschen und Veröffentlichen nur mit einem Ja im Chat.
- Die Connector-Adresse ist wie ein Passwort. Neu machen: `.geheim.json` löschen, Schritt 1 wiederholen, Connector neu anlegen.
- Jeder Weckruf des Boten ist eine eigene Claude-Sitzung und zählt auf dein Kontingent (höchstens 30 pro Stunde).
- Meldungen liegen auf deinem Cloudflare-Konto. Mit Durchsagen geht der Text zusätzlich an Voice Monkey.
- Ein privater Skill bleibt dauerhaft in der Stufe „Entwicklung“ und ist nur mit deinem Amazon-Konto nutzbar.

## Entwickeln

`npm test` startet den Server lokal und spielt ganze Gespräche durch, mit echten Signaturen und nachgestellten Diensten.
