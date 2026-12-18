# Nexus verkaufen: Checkliste & Geschäftsmodell

Dieses Dokument ist eine nüchterne Arbeitsgrundlage, keine Rechts- oder Steuerberatung. Lass Verträge, AGB und Datenschutz von Fachleuten prüfen, bevor du Geld von Kunden nimmst.

## 1. Was du verkaufst

Nexus ist eine **Business-Zentrale für kleine Teams (2–15 Personen)**, alles in einer App:

- Chat, Calls und Bildschirmfreigabe
- Aufgaben und Projekte
- Kunden und Deals (CRM)
- Angebote und Rechnungen
- Kalender und Zeiterfassung
- Wiki, Dateien und Datenbanken
- Social-Media-Planer und Konnektoren
- **Claude als Teammitglied**, das all diese Bereiche bedienen kann

**Positionierung (Vorschlag):** „Das Betriebssystem für Agenturen und Selbstständige. Statt Slack, Asana, Pipedrive, sevDesk und Notion getrennt zu bezahlen, eine App mit eingebauter KI. Auf Wunsch auf deinem eigenen Server (DSGVO).“

Zielgruppen, mit denen du anfangen solltest, weil du sie selbst kennst:

- Social-Media- und Marketing-Agenturen
- Freelancer-Kollektive
- kleine E-Commerce-Teams (Shopify-Webhook, Bestellungen im Chat)
- Handwerk und Dienstleistung mit Büro: Angebote, Rechnungen, Termine

## 2. Geschäftsmodelle

| Modell | So funktioniert es | Vorteil | Aufwand |
|---|---|---|---|
| **Gehostetes Abo (SaaS)** | Du betreibst die Server, Kunden zahlen pro Team und Monat | Wiederkehrender Umsatz | Betrieb, Backups, Support, Mandantentrennung |
| **Selbst-gehostete Lizenz** | Kunde installiert per Docker, zahlt eine Jahreslizenz | Wenig Betrieb, DSGVO-Argument | Updates, Lizenzschlüssel |
| **Einrichtung + Betreuung** | Du richtest Nexus beim Kunden ein, mit Datenimport, Schulung und Wartungsvertrag | Schnell Umsatz, ohne große Reichweite | Zeit pro Kunde |

**Rechenbeispiel für 100.000 € im Jahr.** Das ist ein Ziel, keine Prognose:

- 120 Teams × 59 €/Monat ≈ 85.000 €
- 10 Einrichtungen × 1.500 € = 15.000 €
- oder: 40 Selbsthost-Lizenzen × 990 €/Jahr = 40.000 €, plus 30 Betreuungsverträge × 2.000 €/Jahr = 60.000 €

Realistisch ist: erst 3–5 zahlende Pilotkunden, die eng begleitet werden. Danach Preise und Funktionen schärfen, dann skalieren.

**Preisideen:**
- Starter 29 €/Monat (bis 3 Personen)
- Team 59 €/Monat (bis 10 Personen)
- Business 129 €/Monat (bis 25 Personen, Priorität-Support)

Claude läuft über den API-Key des Kunden oder über die Claude-Brücke mit dem eigenen Abo. Du verkaufst also keine KI-Tokens und trägst kein Kostenrisiko.

## 3. Bevor der erste zahlende Kunde kommt

**Recht und Formalitäten**
- [ ] Gewerbe anmelden, Steuerfragen klären (Kleinunternehmer oder Regelbesteuerung)
- [ ] Impressum, Datenschutzerklärung, AGB bzw. Nutzungsbedingungen (für SaaS: AVV)
- [ ] **Auftragsverarbeitungsvertrag (AVV, Art. 28 DSGVO)** als Vorlage für gehostete Kunden
- [ ] Unterauftragsverarbeiter auflisten:
  - Hosting
  - E-Mail
  - Anthropic, wenn Claude genutzt wird (Datenfluss transparent machen; Claude bekommt nur, was im Auftrag nötig ist)
- [ ] Lizenzen der verwendeten Open-Source-Pakete prüfen; die meisten sind MIT oder Apache. Notices beilegen: `pnpm licenses list`
- [ ] Markenname prüfen (DPMA/EUIPO): Der Name „Nexus“ ist sehr verbreitet, ein eigener Produktname ist eher schützbar. Keine fremden Logos in der App.

**Technik**
- [ ] Mandantenfähigkeit für SaaS: jede Firma als eigener Nexus-Server (Docker-Stack pro Kunde) oder eine Instanz mit strikter Trennung. Am einfachsten und sichersten zum Start: **eine Instanz pro Kunde** mit eigener Datenbank
- [ ] Backups automatisiert (Datenbank + Datenträger) und Wiederherstellung getestet, siehe `deploy/README.md`
- [ ] HTTPS, Monitoring und Updates (Docker-Images versionieren)
- [ ] E-Mail-Versand für Einladungen und Passwort-Reset (SMTP-Konnektor)
- [ ] Zahlungsabwicklung für deine Abos: Stripe Billing oder Paddle (Paddle übernimmt als Händler die USt-Themen)

**Produkt**
- [ ] Onboarding mit Vorlage „Agentur / Selbstständig“ und Beispieldaten
- [ ] Hilfe-Seiten bzw. kurze Videos (Loom) für die 10 wichtigsten Abläufe
- [ ] Feedback-Kanal im eigenen Nexus für Pilotkunden

## 4. Vertrieb (pragmatisch)

1. **Selbst nutzen** und täglich verbessern: Du bist Kunde Nr. 1.
2. **3–5 Pilotkunden** aus deinem Umfeld: gratis oder vergünstigt gegen ehrliches Feedback und Testimonial.
3. Inhalte zeigen statt beschreiben:
   - kurze Bildschirmvideos (TikTok, Reels, LinkedIn) zum Thema „So läuft unsere Agentur in einer App“
   - „Claude legt mir per Chat eine Rechnung an“
4. Landingpage mit Warteliste, Preisen und Demo-Termin-Buchung (Kalender-Feed / Calendly).
5. Partner: Steuerberater, Webdesigner und Agentur-Netzwerke empfehlen gegen Provision.

## 5. Kennzahlen, die du beobachten solltest

- Aktivierung: Anteil der neuen Teams, die in Woche 1 ≥ 1 Rechnung, ≥ 5 Aufgaben und ≥ 1 Call nutzen
- Bindung: aktive Teams nach 30, 60 und 90 Tagen
- Monatlicher wiederkehrender Umsatz (MRR) und Kündigungen pro Monat
- Support-Anfragen pro Kunde: Sie zeigen, wo das Produkt noch unklar ist

Die Statistiken in Nexus (Server-Einstellungen → Statistiken, Modul „Heute“) helfen dir, das bei dir selbst zu messen.
