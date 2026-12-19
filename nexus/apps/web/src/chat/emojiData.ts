// Emoji-Daten für den Picker: Kategorien mit deutschen Suchbegriffen.
// Format je Zeile: "<emoji> <suchwörter …>" – kompakt, keine externe Bibliothek nötig.

export type EmojiCat = { id: string; label: string; icon: string; items: { e: string; k: string }[] };

const raw: [string, string, string, string][] = [
  ["smileys", "Smileys", "😀", `
😀 grinsen lachen freude glücklich
😃 grinsen lachen freude
😄 lachen freude augen
😁 strahlen grinsen zähne
😆 lachen lol zugekniffen
😅 schweiß erleichtert puh
🤣 rofl lachen boden
😂 tränen lachen lol haha
🙂 lächeln
🙃 kopfüber ironie
😉 zwinkern
😊 erröten lächeln freundlich
😇 engel heiligenschein unschuldig
🥰 verliebt herzen
😍 herzaugen verliebt toll
🤩 sternaugen wow begeistert
😘 kuss
😋 lecker zunge
😛 zunge
😜 zwinkern zunge verrückt
🤪 verrückt crazy
🤑 geld dollar reich
🤗 umarmung hug
🤭 kichern hand mund ups
🤫 psst leise geheim
🤔 nachdenken hmm überlegen
🤐 reißverschluss schweigen
🤨 skeptisch augenbraue
😐 neutral
😑 ausdruckslos
😶 sprachlos stumm
😏 grinsen süffisant
😒 genervt
🙄 augenrollen
😬 grimasse peinlich
😌 erleichtert zufrieden
😔 nachdenklich traurig
😪 müde schläfrig
🤤 sabbern
😴 schlafen zzz müde
😷 maske krank
🤒 fieber krank
🤢 übel
🤮 kotzen
🥵 heiß schwitzen
🥶 kalt frieren
🥴 benommen beschwipst
😵 schwindelig
🤯 explodierender kopf umgehauen mindblown
🤠 cowboy
🥳 party feiern geburtstag
😎 cool sonnenbrille
🤓 nerd brille
🧐 monokel prüfen
😕 verwirrt
😟 besorgt
🙁 leicht traurig
😮 staunen überrascht oh
😯 verblüfft
😲 erstaunt schock
😳 erröten verlegen
🥺 bitte flehen hundeblick
😦 entsetzt
😨 ängstlich
😰 angstschweiß
😥 enttäuscht erleichtert
😢 weinen traurig träne
😭 heulen schluchzen
😱 schrei angst horror
😖 verwirrt gequält
😣 durchhalten
😞 enttäuscht
😓 schweiß niedergeschlagen
😩 erschöpft
😫 müde fertig
🥱 gähnen langweilig
😤 schnauben triumph
😡 wütend sauer
😠 verärgert
🤬 fluchen
😈 teufel frech
💀 totenkopf tot lol
💩 kacke haufen
🤡 clown
👻 geist gespenst
👽 alien
🤖 roboter bot ki`],
  ["people", "Gesten", "👋", `
👋 winken hallo tschüss
🤚 hand erhoben
✋ hand stopp
🖖 vulkanier
👌 ok perfekt
🤌 italienisch finger
🤏 bisschen klein
✌️ victory frieden
🤞 daumen drücken glück
🤟 love you
🤘 rock metal
🤙 ruf an shaka
👈 links zeigen
👉 rechts zeigen
👆 oben zeigen
👇 unten zeigen
☝️ zeigefinger achtung
👍 daumen hoch gut ja like
👎 daumen runter schlecht nein
✊ faust
👊 faustschlag
🤛 faust links
🤜 faust rechts
👏 klatschen applaus bravo
🙌 hurra hände hoch
👐 offene hände
🤲 handflächen
🤝 handschlag deal einigung
🙏 bitte danke beten
✍️ schreiben
💪 stark muskel bizeps
🧠 gehirn klug
👀 augen schauen gucken
👁️ auge
👄 mund
🫶 herzhände liebe
👶 baby
🧑 person
👩 frau
👨 mann
🧑‍💻 entwickler programmierer laptop
🧑‍💼 büro manager
🧑‍🎨 künstler designer
🧑‍🚀 astronaut
🦸 superheld
🧙 zauberer
🙋 melden hand hoch
🤷 schulterzucken egal keine ahnung
🤦 facepalm
🙇 verbeugen entschuldigung
💃 tanzen
🕺 tanzen disco
🏃 rennen laufen
🚶 gehen`],
  ["hearts", "Symbole", "❤️", `
❤️ herz liebe rot
🧡 herz orange
💛 herz gelb
💚 herz grün
💙 herz blau
💜 herz lila
🖤 herz schwarz
🤍 herz weiß
🤎 herz braun
💔 gebrochenes herz
❤️‍🔥 herz feuer
💕 zwei herzen
💞 kreisende herzen
💓 schlagendes herz
💗 wachsendes herz
💖 funkelndes herz
💘 herz pfeil amor
💝 herz geschenk
💯 hundert perfekt
💢 wut
💥 boom knall
💫 schwindelig stern
💦 tropfen schweiß
💨 wind schnell weg
💬 sprechblase kommentar
💭 gedanke
💤 schlafen zzz
✅ erledigt haken ja fertig
☑️ abgehakt
✔️ haken
❌ kreuz nein falsch
❎ kreuz
➕ plus
➖ minus
❓ frage
❗ ausrufezeichen wichtig
‼️ doppelt ausrufezeichen
⚠️ warnung achtung
🚫 verboten
⛔ stopp
🔴 rot kreis
🟠 orange kreis
🟡 gelb kreis
🟢 grün kreis
🔵 blau kreis
🟣 lila kreis
⚫ schwarz kreis
⚪ weiß kreis
⭐ stern
🌟 leuchtender stern
✨ funkeln glitzer neu
⚡ blitz schnell energie
🔥 feuer heiß hot
🆕 neu
🆗 ok
🆒 cool
🔝 top
♻️ recycling
™️ marke
©️ copyright`],
  ["nature", "Natur", "🌿", `
🐶 hund
🐱 katze
🐭 maus
🐹 hamster
🐰 hase
🦊 fuchs
🐻 bär
🐼 panda
🐨 koala
🐯 tiger
🦁 löwe
🐮 kuh
🐷 schwein
🐸 frosch
🐵 affe
🙈 nichts sehen affe
🙉 nichts hören affe
🙊 nichts sagen affe
🐔 huhn
🐧 pinguin
🐦 vogel
🦅 adler
🦉 eule
🦄 einhorn
🐝 biene
🦋 schmetterling
🐌 schnecke langsam
🐢 schildkröte langsam
🐍 schlange
🐙 oktopus
🐬 delfin
🐳 wal
🦈 hai
🌵 kaktus
🎄 weihnachtsbaum
🌲 tanne
🌳 baum
🌴 palme
🌱 keimling wachstum
🌿 kraut
🍀 kleeblatt glück
🍁 ahorn herbst
🍂 laub
🌷 tulpe
🌹 rose
🌻 sonnenblume
🌸 kirschblüte
💐 blumenstrauß
🌞 sonne
☀️ sonne sonnig
🌤️ heiter
⛅ bewölkt
🌧️ regen
⛈️ gewitter
❄️ schnee kalt
☃️ schneemann
🌈 regenbogen
🌊 welle meer
🌍 erde welt
🌙 mond nacht`],
  ["food", "Essen", "🍕", `
🍏 apfel grün
🍎 apfel rot
🍐 birne
🍊 orange
🍋 zitrone
🍌 banane
🍉 melone
🍇 trauben
🍓 erdbeere
🍒 kirschen
🍑 pfirsich
🥭 mango
🍍 ananas
🥥 kokosnuss
🥑 avocado
🍅 tomate
🥕 karotte
🌽 mais
🌶️ chili scharf
🥦 brokkoli
🥐 croissant
🥨 brezel
🥖 baguette
🧀 käse
🥚 ei
🍳 spiegelei kochen
🥓 speck
🥩 steak fleisch
🍗 hähnchen
🌭 hotdog
🍔 burger
🍟 pommes
🍕 pizza
🥪 sandwich
🌮 taco
🌯 burrito
🥗 salat
🍝 nudeln pasta
🍜 ramen suppe
🍣 sushi
🍱 bento
🍦 eis
🍩 donut
🍪 keks
🎂 torte geburtstag
🍰 kuchen
🧁 cupcake
🍫 schokolade
🍿 popcorn
☕ kaffee
🍵 tee
🧃 saft
🥤 becher
🍺 bier prost
🍻 bier anstoßen prost
🥂 sekt anstoßen
🍷 wein
🍸 cocktail
🍾 champagner feiern`],
  ["activity", "Aktivität", "⚽", `
⚽ fußball
🏀 basketball
🏈 football
⚾ baseball
🎾 tennis
🏐 volleyball
🏓 tischtennis
🏸 badminton
🥊 boxen
🥋 kampfsport
⛳ golf
🎯 ziel treffer volltreffer
🎳 bowling
🏋️ gewichtheben training
🚴 fahrrad radfahren
🏊 schwimmen
🧘 yoga entspannen
🏆 pokal sieger gewinnen
🥇 gold erster
🥈 silber zweiter
🥉 bronze dritter
🏅 medaille
🎖️ orden
🎮 gaming spielen controller
🕹️ joystick
🎲 würfel
🧩 puzzle
♟️ schach
🎨 kunst malen
🎬 film klappe
🎤 mikrofon singen
🎧 kopfhörer musik
🎵 musik note
🎶 musik noten
🎸 gitarre
🎹 klavier
🥁 schlagzeug
🎉 party konfetti feiern
🎊 konfetti
🎁 geschenk
🎈 ballon
🎀 schleife
🎟️ ticket
🎭 theater`],
  ["travel", "Reisen", "🚀", `
🚗 auto
🚕 taxi
🚌 bus
🚑 krankenwagen
🚒 feuerwehr
🚓 polizei
🏎️ rennwagen schnell
🚲 fahrrad
🛴 roller
🏍️ motorrad
🚆 zug bahn
🚇 ubahn
✈️ flugzeug reise
🛫 abflug
🛬 landung
🚀 rakete launch start
🛸 ufo
🚁 hubschrauber
⛵ segelboot
🚢 schiff
⚓ anker
🗺️ karte
🧭 kompass
🏔️ berg
🏖️ strand urlaub
🏝️ insel
🏠 haus zuhause
🏡 haus garten
🏢 büro gebäude
🏭 fabrik
🏰 schloss
🗼 turm
🗽 freiheitsstatue
⛪ kirche
🌆 stadt abend
🌃 nacht stadt
🎡 riesenrad
🎢 achterbahn
⛺ zelt camping
🚦 ampel
🚧 baustelle`],
  ["objects", "Objekte", "💡", `
⌚ uhr
📱 handy smartphone
💻 laptop computer
⌨️ tastatur
🖥️ monitor bildschirm
🖨️ drucker
🖱️ maus
💾 diskette speichern
💿 cd
📷 kamera foto
🎥 videokamera
📺 fernseher
📞 telefon anruf
☎️ telefon
🔋 batterie akku
🔌 stecker
💡 idee glühbirne
🔦 taschenlampe
🕯️ kerze
💸 geld weg ausgaben
💵 geldschein dollar
💶 euro geld
💰 geldsack reich
💳 kreditkarte zahlung
🧾 rechnung beleg quittung
💎 diamant edelstein
⚖️ waage recht
🧰 werkzeugkasten
🔧 schraubenschlüssel
🔨 hammer
🛠️ werkzeug
⚙️ zahnrad einstellungen
🔗 link verknüpfung
📎 büroklammer anhang
✂️ schere
🔒 schloss gesperrt
🔓 entsperrt
🔑 schlüssel
🗝️ alter schlüssel
🚪 tür
🛒 einkaufswagen shop
📦 paket versand
📫 briefkasten
✉️ brief mail
📧 email
📨 eingehende mail
📝 notiz memo schreiben
✏️ bleistift
🖊️ stift
📌 pinnwand pin
📍 ort standort
📅 kalender datum
📆 kalender
🗓️ terminkalender
📈 wachstum chart steigend
📉 sinkend chart fallend
📊 balkendiagramm statistik
📋 klemmbrett liste
📁 ordner
📂 offener ordner
🗂️ register
🗃️ karteikasten
🗑️ papierkorb müll löschen
📚 bücher lernen
📖 buch lesen
🔖 lesezeichen
🏷️ etikett tag
🔍 lupe suchen
🔎 lupe suche
🧪 reagenzglas test experiment
🔬 mikroskop
🔭 teleskop
📡 satellit antenne
💊 tablette
🩹 pflaster
⏰ wecker
⏳ sanduhr warten
⌛ sanduhr zeit
🔔 glocke benachrichtigung
🔕 stumm
📣 megafon ankündigung
📢 lautsprecher durchsage
🏁 ziel flagge
🚩 rote flagge
🏳️ weiße flagge`],
];

export const EMOJI_CATS: EmojiCat[] = raw.map(([id, label, icon, body]) => ({
  id, label, icon,
  items: body.trim().split("\n").map((line) => {
    const i = line.indexOf(" ");
    return { e: line.slice(0, i), k: line.slice(i + 1) };
  }),
}));

export const ALL_EMOJIS = EMOJI_CATS.flatMap((c) => c.items);

// ---------------------------------------------------------------- Zuletzt benutzt
const RECENT_KEY = "nexus.emoji.recent";
export function getRecentEmojis(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]"); } catch { return []; }
}
export function pushRecentEmoji(e: string) {
  const next = [e, ...getRecentEmojis().filter((x) => x !== e)].slice(0, 24);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* privat-Modus */ }
}

/** Kurzschreibweisen für :name: im Composer (Autovervollständigung) */
export function searchEmojis(q: string, limit = 8) {
  const s = q.toLowerCase();
  if (!s) return [];
  const starts = ALL_EMOJIS.filter((x) => x.k.split(" ").some((w) => w.startsWith(s)));
  const rest = ALL_EMOJIS.filter((x) => !starts.includes(x) && x.k.includes(s));
  return [...starts, ...rest].slice(0, limit);
}
