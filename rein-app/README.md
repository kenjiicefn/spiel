# Rein – iPhone-Sperre gegen Pornos & KI-Chatbots

Sperrt beim Aktivieren **dauerhaft**:
- alle Porno-Seiten (Apples eingebauter Erwachsenen-Filter + Extraliste)
- KI-Chatbots / KI-Freundinnen (Character AI, JanitorAI, Candy, Replika, Chub, Talkie, …)
- privates Surfen in Safari
- das Löschen von Apps (sonst wäre die Sperre mit einem Tipp weg)
- alle Apps/Seiten, die du zusätzlich auswählst

**Erlaubt bleiben:** Claude, ChatGPT, Gemini.

Nach dem Aktivieren hat die App keinen Aus-Knopf, nur noch einen Tage-Zähler.

---

## Variante A – ohne App, ohne Mac (geht sofort, 5 Minuten)

Die App nutzt dieselbe Technik wie die Bildschirmzeit von iOS. Das geht auch von Hand,
und es ist mit einem **fremden Code** sogar schwerer auszuhebeln:

1. **Einstellungen → Bildschirmzeit → Inhalt & Datenschutz** einschalten
2. **App Store & Medien → Web-Inhalte → „Websites für Erwachsene beschränken“**
3. Darunter bei **„Nie erlauben“** die KI-Seiten eintragen (Liste: `Rein/Sperrliste.swift`)
4. Bei **„Immer erlauben“**: `claude.ai`, `chatgpt.com`, `gemini.google.com`
5. **App Store-Käufe → Apps löschen → Nicht erlauben**
6. **Bildschirmzeit-Code festlegen**: einen Freund/Bruder einen Code eintippen lassen, den
   **du nicht kennst**. Damit kommst du nicht mehr an die Einstellungen ran.
7. KI-Chat-Apps (Character AI, Talkie, Chai …) löschen bevor du Schritt 5 machst.

## Variante B – diese App bauen

Du brauchst: einen **Mac mit Xcode** und einen **Apple-Developer-Account (99 €/Jahr)**,
weil Apple die Bildschirmzeit-Schnittstelle („Family Controls“) nur damit freigibt.

```bash
brew install xcodegen
cd rein-app
xcodegen generate
open Rein.xcodeproj
```

In Xcode:
1. Target **Rein → Signing & Capabilities** → dein Team wählen, Bundle-ID ändern
   (z. B. `de.deinname.rein`). Die Capability **Family Controls** ist schon drin.
2. iPhone per Kabel anschließen, oben als Ziel wählen, **▶ Run**.
3. Am iPhone: **Einstellungen → Allgemein → VPN & Geräteverwaltung** → Entwickler vertrauen.
4. App öffnen → Apps auswählen → Satz tippen → **Für immer aktivieren**.

## Ehrlich: wie „für immer“ ist das?

Kein Handy-Blocker ist 100 % unknackbar. Wer will, kann in den Einstellungen die
Bildschirmzeit-Berechtigung der App wieder entziehen (Face ID/Code nötig).
Deshalb am besten **A + B kombinieren**: Bildschirmzeit-Code von einer anderen Person
setzen lassen – dann kannst du weder die App noch die Sperre entfernen.

Rein technisch: die Sperre gilt für Safari und alle Browser auf dem iPhone (alle nutzen WebKit).
Apples Filter erlaubt höchstens 50 zusätzliche Domains, darum ist die Liste begrenzt –
weitere Seiten/Apps über „Apps & Seiten auswählen“ hinzufügen.
