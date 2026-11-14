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

// ---------- Neue Sätze (1.7): hängen hinten an, damit die alten Nummern gleich bleiben ----------
// Regeln: Zahlen ausschreiben, keine Zuschauer-Namen, nichts über Geschenke außer reinem Dank (Kategorie "geschenk-dank").
const NEU = {
  'geschenk-dank': [
    'Danke dir! Das ist lieb von dir.',
    'Vielen Dank! Heinzistan winkt zurück.',
    'Oh, danke! Ich werd ganz rot.',
    'Dankeschön! Schön, dass du da bist.',
    'Danke, danke, danke! Frau Zahl hat es gesehen.',
    'Das ist nett von dir. Danke!',
    'Ein herzliches Dankeschön aus dem ganzen Dorf!',
    'Danke! Bauer Heinz zieht seinen Hut. Also die Mütze.',
  ],
  'haus-stil': [
    'Umbau genehmigt! Das Haus sieht gleich ganz anders aus.',
    'Maxima, neuer Anstrich! Der Wunsch kam direkt aus dem Chat.',
    'Das Bauamt stempelt: Stilwechsel erlaubt.',
    'Ein Hoch auf die Architektur! Sieht richtig gut aus.',
    'Frau Zahl hat die Pläne schon gezeichnet. Und zweimal nachgerechnet.',
  ],
  'haus-stil-militaer': [
    'Achtung! Ein Militärhaus in Heinzistan. Stillgestanden, alle Hühner!',
    'Die Kaserne steht. Frühstück ist um sechs, Döner um sieben.',
  ],
  'haus-stil-bauernhof': [
    'Ein Bauernhof! Bauer Heinz ist begeistert und gibt sofort Tipps.',
    'Muh! Der neue Bauernhof hat schon Besuch von einer Kuh.',
  ],
  'haus-stil-doener': [
    'Ein neuer Dönerladen! Juri bekommt endlich Konkurrenz.',
    'Döner im Dorf, die Zweite. Der Spieß dreht sich schon.',
  ],
  'haus-stil-burg': [
    'Eine Ritterburg! Fehlt nur noch der Drache.',
    'Zugbrücke hoch! Die Burg ist bezugsfertig.',
  ],
  'haus-stil-pirat': [
    'Ahoi! Ein Piratenhaus mitten im Dorf. Wo ist das Meer?',
    'Yo ho ho! Die Piraten haben angelegt. Ohne Schiff.',
  ],
  'haus-stil-eis': [
    'Ein Iglu in Heinzistan! Brr, da brauche ich eine Mütze.',
    'Das Iglu steht. Zum Glück schmilzt es nicht.',
  ],
  'haus-suche': [
    'Dein Haus? Moment, ich schau mal auf den Stadtplan.',
    'Wo dein Haus steht? Folge dem Pfeil! Also der Kamera.',
    'Kein Problem, ich zeig es dir. Einmal quer durchs Dorf.',
    'Hier ist es! Da wohnst du.',
  ],
  'haus-keins': [
    'Noch kein Haus gefunden? Wer folgt, bekommt eins. Maxima baut sofort.',
    'Da steht noch nichts. Folge, und es wird gebaut.',
  ],
  'begruessung': [
    'Willkommen zurück in Heinzistan! Das Dorf ist wach.',
    'Guten Tag, ihr Lieben! Heute gibt es viel zu entscheiden.',
  ],
  'beitritt': [
    'Ein neuer Gast! Setz dich, es gibt Döner.',
    'Willkommen am Dorfplatz! Schau dir in Ruhe alles an.',
    'Hallo und herzlich willkommen! Heinzistan freut sich.',
  ],
  'follow': [
    'Ein neuer Bürger! Dein Haus steht schon, der Schlüssel liegt unter der Matte.',
    'Willkommen in der Nachbarschaft! Maxima bringt gleich Kuchen.',
    'Ein Haus mehr, ein Freund mehr. Schön, dass du folgst.',
    'Danke fürs Folgen! Such dir ruhig einen Stil für dein Haus aus.',
  ],
  'teilen': [
    'Danke fürs Teilen! Heinzistan wird immer bekannter.',
    'Geteilt! Da kommen bestimmt neue Nachbarn.',
  ],
  'upgrade': [
    'Dein Haus wächst! Frau Zahl hat die Bauzeichnung schon unterschrieben.',
    'Noch ein Stockwerk! Maxima trägt die Ziegel.',
    'Ausbau fertig! Sieht richtig gut aus.',
  ],
  'schloss': ['Ein Schloss mit Fahne! Heinzistan hat jetzt royalen Besuch.'],
  'likes-meilenstein': [
    'Das Like-Ziel ist geknackt! Das Dorf tanzt.',
    'Wow, so viele Likes! Frau Zahl kommt kaum mit dem Zählen hinterher.',
  ],
  'ziel-erreicht': [
    'Ein neues Gebäude steht! Schnell, das Band zerschneiden!',
    'Geschafft! Das Dorf wird immer größer.',
  ],
  'abstimmung-start': [
    'Los geht\'s! Schreibt A oder B, ich zähle jede Nachricht.',
    'Abstimmung offen! Ein A oder ein B, mehr braucht es nicht.',
    'Das Dorf hört zu. A oder B, eure Stimme zählt!',
  ],
  'abstimmung-halbzeit': [
    'Noch halb so viel Zeit! A oder B, jetzt oder nie.',
    'Die Uhr tickt. Wer hat noch nicht? A oder B!',
    'Es wird spannend! Jede Stimme kann noch kippen.',
  ],
  'abstimmung-ende': [
    'Die Urne ist zu! Frau Zahl zählt alles nach.',
    'Zeit abgelaufen! Gleich wissen wir, was ihr gewählt habt.',
  ],
  'ergebnis-gut': [
    'Das war genau richtig! Heinzistan klatscht.',
    'Die Mehrheit hatte recht! Weiter so.',
    'Perfekt gelaufen! Don Sero ärgert sich.',
  ],
  'ergebnis-schlecht': [
    'Aua. Das hat wehgetan.',
    'Naja. Beim nächsten Mal klappt es bestimmt.',
    'Das ging daneben. Frau Zahl seufzt.',
  ],
  'game-over': ['Game Over! Aber Heinzistan gibt nie auf. Morgen geht es weiter.'],
  'neue-runde': [
    'Ein frischer Tag! Don Sero schläft noch. Nutzen wir das.',
    'Sonnenaufgang über Heinzistan! Auf in einen neuen Tag.',
  ],
  'don-sero': [
    'Don Sero hat einen neuen Hut. Es ist derselbe, aber andersrum.',
    'Don Sero fragt nach dem Weg. Zum Dönerladen. Natürlich.',
    'Don Sero flüstert: Heinzistan gehört bald mir. Frau Zahl lacht.',
  ],
  'verraeter': [
    'Wer hat das Tor offen gelassen? Hund Rocky schaut verdächtig unschuldig.',
    'Ein Brief ohne Absender! Fabian ermittelt.',
    'Gustav sagt, er war\'s nicht. Er sagt das immer.',
  ],
  'idle': [
    'Wusstet ihr, dass die Kasse nur aus Spielgeld besteht? Trotzdem zählt Frau Zahl jeden Cent.',
    'Maxima misst gerade das Dach vom Rathaus. Zum dritten Mal.',
    'Gustav schläft. Wie immer. Pssst.',
    'Hund Rocky hat heute schon zwei Briefe gestohlen. Er ist unschuldig.',
    'Im Dönerladen gibt es heute Sonderangebot. Es ist derselbe Döner.',
    'Die Mauer an der Grenze wächst. Stein für Stein. Und Navid gibt Tipps.',
    'Der Flughafen ist noch nicht gebaut, aber die Landebahn ist schon gemalt.',
    'Wer sein Haus nicht findet, schreibt einfach: Wo ist mein Haus?',
    'Wer ein besonderes Haus möchte, schreibt zum Beispiel: Ich will ein Piratenhaus.',
    'Fabi von der Feuerwache sucht eine Katze. Schon wieder. Ist es dieselbe?',
    'Sascha backt Brötchen für alle. Die Schlange reicht bis zur Grenze.',
    'Hier ist alles Spielgeld. Aber das Dorf ist echt gemütlich.',
  ],
  'stichwort-doener': [
    'Döner, Döner, Döner! Juri hat schon die Schürze an.',
    'Hat jemand Döner gesagt? Dann bin ich dabei.',
  ],
  'stichwort-don': ['Don Sero? Der steht bestimmt wieder hinter mir.'],
  'stichwort-flughafen': ['Flughafen? Wir haben schon einen Plan. Er liegt auf dem Papierflieger.'],
  'stichwort-heinz': ['Bauer Heinz winkt vom Traktor. Er hört euch bis auf die Wiese.'],
  'stichwort-hallo': ['Hallo, hallo! Schön, dass du schreibst.', 'Moin moin, willkommen im Chat!'],
  'stichwort-verraeter': ['Verräter? Da fragen wir am besten Fabian.', 'Psst, sagt das nicht so laut. Die Wände haben Ohren.'],
};
for (const [k, v] of Object.entries(NEU)) (SAETZE[k] ||= []).push(...v);

/** Ansage-Satz für eine Entscheidung */
export function ansageText(d) {
  const [a, b] = d.optionen;
  return `${d.frage.replace(/\s*–\s*(\S)/g, (m, c) => '. ' + c.toUpperCase())} A: ${a.label}. Oder B: ${b.label}.`;
}
