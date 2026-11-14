// Alle Sätze des Präsidenten (Stimme: DiMario – Energetic and Fun).
// Zahlen immer ausschreiben. Namen von Zuschauern werden NICHT gesprochen,
// sondern im Overlay als Text gezeigt.
export const SPRECHER = 'praesident';

// Abgeschaltete Sätze (TikTok-Regeln): Sie versprechen etwas für ein Geschenk, nennen Geldbeträge
// oder fordern zu etwas auf. Die MP3-Dateien bleiben liegen, werden aber nie gespielt.
export const AUS = new Set([
  'begruessung-03', 'beitritt-03', 'follow-03', 'teilen-02', 'idle-05',
  'geschenk-klein-01', 'geschenk-klein-02', 'geschenk-klein-04',
  'geschenk-gross-01', 'geschenk-gross-02', 'geschenk-gross-03',
  'geschenk-riesig-01', 'geschenk-riesig-03',
  'top-spender-01', 'top-spender-02',
]);
// Reine Dankes-Sätze (ohne Gegenleistung) laufen unter der Kategorie "geschenk-dank".
export const KATEGORIE = { 'geschenk-klein-03': 'geschenk-dank', 'geschenk-riesig-02': 'geschenk-dank' };

export const SAETZE = {
  'begruessung': [
    'Willkommen in Heinzistan! Schön, dass ihr da seid. Heute bauen wir zusammen weiter.',
    'Heinzistan ist live! Jeder, der folgt, bekommt sofort ein eigenes Haus im Dorf.',
    'Hallo Heinzistan! Die Kasse ist offen, das Dorf wartet. Los geht\'s!',
  ],
  'beitritt': [
    'Da kommt jemand rein! Willkommen in Heinzistan.',
    'Neuer Besuch an der Grenze. Luca, mach die Schranke auf!',
    'Willkommen! Schau dich ruhig um. Wenn du folgst, bekommst du ein Haus.',
    'Hallo! Schön, dass du vorbeischaust.',
  ],
  'follow': [
    'Neuer Einwohner! Das Haus steht schon.',
    'Willkommen, neuer Bürger! Maxima hat dein Haus schon gebaut.',
    'Einreisegebühr bezahlt! Fünf Euro für die Staatskasse.',
    'Noch ein Einwohner! Heinzistan wächst und wächst.',
    'Herzlich willkommen! Dein Schild hängt schon an der Tür.',
    'Ein neues Haus im Dorf! Danke fürs Folgen.',
  ],
  'geschenk-klein': [
    'Danke für das Geschenk! Die Kasse klingelt.',
    'Eine Rose für Heinzistan! Dein Haus wird größer.',
    'Danke! Frau Zahl zählt schon nach.',
    'Geschenk angekommen! Dein Haus bekommt ein Upgrade.',
  ],
  'geschenk-gross': [
    'Wow, was für ein Geschenk! Das Haus wächst!',
    'Ein großes Geschenk! Maxima, hol die große Leiter!',
    'Unglaublich! Das gibt ein richtig schickes Haus.',
  ],
  'geschenk-riesig': [
    'Waaas? Ein riesiges Geschenk! Das gibt ein Feuerwerk über Heinzistan!',
    'Stoppt alles! Wir haben einen Ehrenbürger! Danke, danke, danke!',
    'Ich bin sprachlos. Das bekommt einen Platz auf dem Hügel!',
  ],
  'upgrade': [
    'Upgrade! Das Haus wird immer größer.',
    'Das Haus wächst! Bald braucht es einen eigenen Briefkasten.',
    'Ausbau genehmigt! Das Bauamt stempelt schon.',
  ],
  'schloss': [
    'Ein Schloss! Ab heute wohnt hier echter Adel auf dem Hügel.',
    'Das größte Haus im Land! Ein echtes Schloss für Heinzistan.',
  ],
  'top-spender': [
    'Wir haben einen neuen Top-Spender! Die Krone wechselt den Besitzer.',
    'Neuer Spitzenreiter! Applaus für unseren größten Unterstützer.',
  ],
  'teilen': [
    'Danke fürs Teilen! Jetzt erfährt die ganze Welt von Heinzistan.',
    'Geteilt! Zehn Euro für die Kasse und neue Touristen an der Grenze.',
  ],
  'likes-meilenstein': [
    'Like-Ziel geschafft! Heinzistan hat Glück!',
    'Ihr habt das Like-Ziel geknackt! Überraschung!',
  ],
  'ziel-erreicht': [
    'Ziel erreicht! Wir bauen! Maxima, Helm auf!',
    'Geschafft! Die Kasse ist voll genug. Heinzistan bekommt ein neues Gebäude.',
    'Ihr habt es geschafft! Das wird heute noch eingeweiht.',
  ],
  'ansage': [
    'Zeit für eine Entscheidung! Was macht Heinzistan jetzt?',
  ],
  'abstimmung-start': [
    'Abstimmung läuft! Schreib A oder B in den Chat.',
    'Jetzt seid ihr dran! A oder B? Die Mehrheit entscheidet.',
    'Ab in den Chat! Ein Buchstabe reicht: A oder B.',
  ],
  'abstimmung-halbzeit': [
    'Halbzeit! Es ist knapp. Schreib A oder B!',
    'Die Hälfte ist um. Wer noch nicht abgestimmt hat: jetzt!',
  ],
  'abstimmung-ende': [
    'Die Abstimmung ist vorbei! Mal sehen, was passiert.',
    'Stimmen sind gezählt! Frau Zahl hat zweimal nachgerechnet.',
    'Schluss, aus, vorbei! Das Volk hat entschieden.',
  ],
  'ergebnis-gut': [
    'Hat geklappt! Heinzistan jubelt!',
    'Volltreffer! Das war die richtige Entscheidung.',
    'Läuft bei uns! Die Kasse freut sich.',
    'Ein Hoch auf Heinzistan!',
  ],
  'ergebnis-schlecht': [
    'Oh nein. Das ging schief.',
    'Tja. Das war wohl nichts.',
    'Autsch. Das kostet uns was.',
    'Na super. Frau Zahl weint leise in die Kasse.',
  ],
  'game-over': [
    'Game Over! Don Sero übernimmt für einen Tag. Aber wir kommen wieder!',
    'Das war\'s für heute! Heinzistan braucht eine Pause. Neuer Tag, neues Glück.',
  ],
  'neue-runde': [
    'Ein neuer Tag in Heinzistan! Alles auf Anfang. Fast alles.',
    'Guten Morgen, Heinzistan! Wir bauen weiter.',
  ],
  'don-sero': [
    'Don Sero schaut wieder über die Grenze. Mit Hut.',
    'Don Sero sagt: „Schöne Kasse habt ihr da.“ Frau Zahl hält sie ganz fest.',
    'Don Sero arbeitet ja jetzt im Dönerladen. Er trägt keine Schürze. Er trägt eine Schürze.',
    'Ich hab gehört, Don Sero übt heimlich Döner schneiden.',
  ],
  'verraeter': [
    'Es gibt einen Verräter in Heinzistan. Fabian ermittelt.',
    'Gustav, Frau Zahl oder Hund Rocky? Einer von ihnen weiß mehr.',
    '„Der Schlüssel zur Kasse ist in Sicherheit.“ Wer hat das gesagt?',
  ],
  'idle': [
    'Wusstet ihr, dass Heinzistan mal nur eine Wiese war? Hundert Quadratmeter.',
    'Bauer Heinz bekommt immer noch zwanzig Euro im Monat. Pünktlich.',
    'Juri sagt: Der Döner ist heute besonders gut. Das sagt er jeden Tag.',
    'Emmas Huhn bewacht die Stadt. Bisher ohne Zwischenfälle. Fast.',
    'Wer folgt, bekommt ein Haus. Wer schenkt, bekommt ein größeres Haus. So einfach ist das.',
    'Jeder Like ist ein Euro für die Kasse. Also, Spielgeld. Aber trotzdem!',
    'Der Flughafen? Kommt. Irgendwann. Vielleicht. Wenn wir Milliarden haben.',
    'Batheinz, Spiderheinz und Super-Heinz passen auf euch auf.',
    'Navid hat schon wieder ein Gesetz erfunden. Paragraph neunzehn: Immer lächeln.',
    'Sascha hat frische Brötchen gebacken. Riecht man das bis zu euch?',
    'Im Schwimmbad ist das Wasser kalt. Aber es ist nass.',
    'Die Staatsbank hat geöffnet. Markus zählt Geld. Viel Geld. Spielgeld.',
    'Maik dreht seine Runde. Heinzistan ist sicher.',
    'Fabi von der Feuerwache hat heute schon drei Katzen gerettet.',
  ],
  'stichwort-doener': [
    'Döner? Hat da jemand Döner gesagt? Juri, einen Döner bitte!',
    'Ihr denkt auch nur an Döner, oder? Ich auch.',
  ],
  'stichwort-don': [
    'Wer hat Don Sero gerufen? Psst, nicht so laut!',
  ],
  'stichwort-flughafen': [
    'Flughafen! Immer dieser Flughafen. Wir sparen schon. Seit gestern.',
  ],
  'stichwort-heinz': [
    'Bauer Heinz lässt grüßen! Er sitzt gerade auf dem Traktor.',
  ],
  'stichwort-hallo': [
    'Hallo zurück! Schön, dass du da bist.',
    'Moin! Willkommen in Heinzistan.',
  ],
  'abschied': [
    'Das war\'s für heute! Danke an alle Bürger. Folgt für den nächsten Teil!',
    'Heinzistan geht schlafen. Eure Häuser bleiben stehen. Bis zum nächsten Mal!',
  ],
};

/** Ansage-Satz für eine Entscheidung */
export function ansageText(d) {
  const [a, b] = d.optionen;
  return `${d.frage.replace(/\s*–\s*(\S)/g, (m, c) => '. ' + c.toUpperCase())} A: ${a.label}. Oder B: ${b.label}.`;
}
