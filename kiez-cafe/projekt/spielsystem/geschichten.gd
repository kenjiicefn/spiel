extends RefCounted
# The twelve regulars open up with their stamps: three chapters each, every one
# with a decision that costs or brings something. Nothing is ever lost by waiting.
const Regulars=preload("res://spielsystem/stammgaeste.gd")
const ORDER=1640
# Title, words of the guest, two answers [label, price, what came of it,
# [money, experience, days with more guests, mood of the team]].
const LIST=[
	# Benno
	[
		["Der alte Laster","Ich fahre seit dreißig Jahren Brot aus. Morgen gibt mein Laster wohl endgültig auf.",
			["Werkstatt empfehlen",0,"Der Laster läuft wieder",[0,20,0,0]],
			["Reparatur vorstrecken",40,"Benno zahlt mit Trinkgeld zurück",[70,20,0,0]]],
		["Frühstück um fünf","Wir Fahrer stehen um fünf Uhr vor verschlossenen Türen. Keiner macht uns Kaffee.",
			["Kannen bereitstellen",25,"Alle Fahrer reden von dir",[0,30,3,0]],
			["Freundlich ablehnen",0,"Benno versteht das",[0,10,0,0]]],
		["Letzte Tour","Am Freitag fahre ich zum letzten Mal. Danach habe ich endlich Zeit zum Sitzenbleiben.",
			["Abschied im Café feiern",60,"Vierzig Kollegen kommen mit",[160,60,2,10]],
			["Stammplatz reservieren",0,"Der Platz am Fenster gehört Benno",[0,60,0,5]]]],
	# Frida
	[
		["Skizzen auf Servietten","Ich zeichne alle, die hier sitzen. Stört dich das?",
			["Papier schenken",8,"Die Bilder hängen jetzt an der Wand",[0,30,1,0]],
			["Mach nur weiter",0,"Frida zeichnet auch dich",[0,20,0,0]]],
		["Die kleine Ausstellung","Eine Galerie will zwanzig Bilder. Ich habe aber keinen Raum für die Eröffnung.",
			["Hier eröffnen",35,"Der Abend ist voll besucht",[95,30,2,0]],
			["Raum beim Kino vermitteln",0,"Das Kino Nova sagt zu",[0,30,0,0]]],
		["Ein Bild für dich","Das Bild vom Tresen wollte jemand für viel Geld kaufen. Eigentlich ist es für dich.",
			["Behalten",0,"Gäste kommen extra wegen des Bildes",[0,70,3,5]],
			["Frida soll verkaufen",0,"Frida teilt den Erlös mit dir",[180,40,0,0]]]],
	# Cem
	[
		["Klausur in zwei Tagen","Ich lerne seit acht Stunden mit einem Espresso. Ich hoffe, das ist in Ordnung.",
			["Nachschub spendieren",5,"Cem lernt bis zum Schluss",[0,30,0,0]],
			["Klar, bleib sitzen",0,"Cem bringt am nächsten Tag Freunde mit",[15,20,0,0]]],
		["Die Lerngruppe","Wir sind inzwischen zu neunt. In der Bibliothek darf man ja nicht reden.",
			["Studierendenrabatt",30,"Der ganze Jahrgang kommt",[0,30,3,0]],
			["Nur außerhalb der Stoßzeit",0,"Nachmittags ist es jetzt voller",[45,30,0,0]]],
		["Bestanden","Bestanden, als Jahrgangsbester. Die halbe Prüfung habe ich an diesem Tisch gelernt.",
			["Runde aufs Haus",45,"Cem hält eine Rede auf dich",[0,90,2,10]],
			["Aushilfe anbieten",0,"Cem hilft deinem Team in den Ferien",[0,60,0,20]]]],
	# Yara
	[
		["Falscher Zucker","Deine Kekse sind gut. Aber in den Teig gehört brauner Zucker.",
			["Ausprobieren",10,"Die Bleche sind mittags leer",[35,20,0,0]],
			["Beim Rezept bleiben",0,"Yara nickt und bestellt noch einen",[5,10,0,0]]],
		["Omas Backbuch","Ich habe das Backbuch meiner Oma gefunden. Lesen kann ich die Schrift leider nicht.",
			["Gemeinsam entziffern",0,"Drei Rezepte sind gerettet",[0,50,0,5]],
			["Handschrift übersetzen lassen",40,"Der Kuchen spricht sich herum",[0,30,3,0]]],
		["Eigene Backstube","Ich mache mich selbstständig. Meine ersten Torten würde ich gern hier anbieten.",
			["Torten verkaufen",0,"Alle zwölf Torten sind weg",[150,50,1,0]],
			["Startgeld geben",80,"Yara nennt dich überall als Partner",[0,100,4,0]]]],
	# Hannes
	[
		["Die Zeitung fehlt","Früher lag hier eine Zeitung. Ohne die schmeckt der Kaffee nur halb so gut.",
			["Zeitung abonnieren",12,"Drei weitere Leser bleiben länger",[25,20,0,0]],
			["Erzähl du die Neuigkeiten",0,"Hannes weiß wirklich alles",[0,25,0,0]]],
		["Schachfreunde","Unser Schachklub hat den Keller verloren. Sechs alte Leute mit sechs Brettern.",
			["Dienstags hier spielen",0,"Dienstags wird jetzt nachgedacht",[40,30,0,0]],
			["Turnier ausrichten",50,"Der Kiez schaut zu",[60,40,3,0]]],
		["Ein alter Brief","Meine Frau und ich haben uns genau hier kennengelernt. Heute wären es fünfzig Jahre.",
			["Zwei Tassen hinstellen",0,"Hannes bleibt bis zum Abend",[0,100,0,10]],
			["Foto an die Wand hängen",15,"Viele fragen nach der Geschichte",[0,80,2,5]]]],
	# Malin
	[
		["Zu laut zum Arbeiten","Ich programmiere hier jeden Tag. Die Mühle macht mich langsam verrückt.",
			["Platz hinten anbieten",0,"Malin arbeitet zwei Stunden länger",[10,20,0,0]],
			["Kopfhörer verleihen",15,"Das spricht sich im Büro herum",[0,20,1,0]]],
		["Eine App für dich","Ich könnte dir eine Bestell-App bauen. Als Dank für zweihundert Tassen.",
			["Gern, mit Honorar",60,"Die App bringt Vorbestellungen",[120,40,2,0]],
			["Lieber eine Webseite",0,"Man findet dich jetzt im Netz",[0,30,2,0]]],
		["Umzug nach Lissabon","Ich habe eine Stelle in Lissabon. Eigentlich will ich aber gar nicht weg.",
			["Zum Bleiben raten",0,"Malin arbeitet jetzt von hier aus",[60,60,0,5]],
			["Mut zusprechen",0,"Eine Karte aus Lissabon hängt am Tresen",[0,120,0,5]]]],
	# Ravi
	[
		["Der verlorene Schlüssel","Ich suche seit gestern meinen Fahrradschlüssel. Vielleicht liegt er bei dir.",
			["Alles absuchen",0,"Er steckte unter dem Kissen",[0,25,0,0]],
			["Schloss knacken lassen",18,"Ravi kommt pünktlich zur Arbeit",[35,15,0,0]]],
		["Kurierdienst","Ich fahre jetzt Pakete mit dem Rad. Kaffee könnte ich auch ausliefern.",
			["Probewoche",30,"Die Büros bestellen täglich",[110,30,0,0]],
			["Aufkleber aufs Rad",10,"Dein Logo fährt durch die Stadt",[0,30,3,0]]],
		["Das große Rennen","Am Sonntag ist das Kurierrennen. Mir fehlt noch jemand, der an mich glaubt.",
			["Startgeld übernehmen",50,"Ravi gewinnt in deinem Trikot",[130,70,3,5]],
			["Am Ziel anfeuern",0,"Dritter Platz und heisere Stimmen",[0,80,0,10]]]],
	# Ida
	[
		["Kakao mit Sahne","Meine Enkelin sagt, dein Kakao sei der beste. Sie ist sehr streng.",
			["Extra Sahne",3,"Ihre halbe Klasse will auch",[20,20,0,0]],
			["Urkunde aushändigen",0,"Die Urkunde hängt am Kühlschrank",[0,30,0,0]]],
		["Der Kuchenbasar","Die Schule sammelt für neue Schaukeln. Uns fehlen noch Kuchen.",
			["Zehn Stück spenden",35,"Alle Eltern kennen jetzt dein Café",[0,40,3,0]],
			["Sammeldose aufstellen",0,"Die Dose ist nach zwei Tagen voll",[0,40,0,5]]],
		["Geburtstag mit achtzig","Ich werde achtzig und möchte keine Feier. Meine Familie sieht das anders.",
			["Kleiner Kreis im Café",40,"Es werden doch sechzig Leute",[190,60,0,0]],
			["Heimlich ein Lied üben",0,"Ida singt am lautesten",[0,90,1,15]]]],
	# Theo
	[
		["Nur schwarz","Schwarz, ohne alles. Ich röste selbst und bin schwer zu überzeugen.",
			["Über Bohnen reden",0,"Theo bleibt eine Stunde",[8,25,0,0]],
			["Blindprobe anbieten",10,"Theo erkennt deine Bohne nicht",[0,40,1,0]]],
		["Die Testkolumne","Ich schreibe über Cafés. Nächste Woche bist du dran, ich sage aber nicht wann.",
			["Nichts verändern",0,"Ehrlich und gut, schreibt Theo",[0,40,2,0]],
			["Team schulen",45,"Vier Seiten Lob",[0,40,4,5]]],
		["Ein eigener Röstplan","Ich höre auf zu schreiben. Meine Aufzeichnungen über Röstungen will ich dir geben.",
			["Annehmen",0,"Dein Team liest jeden Abend darin",[0,130,0,10]],
			["Als Buch drucken",70,"Die Auflage ist sofort verkauft",[210,60,1,0]]]],
	# Esra
	[
		["Nachtschicht","Ich komme gerade aus der Klinik. Zwölf Stunden, und jetzt bitte keine Fragen.",
			["Den ruhigsten Platz",0,"Esra schläft kurz ein",[0,30,0,0]],
			["Frühstück spendieren",9,"Die ganze Station bestellt bei dir",[40,20,0,0]]],
		["Kaffee für Station vier","Unsere Maschine auf Station vier ist kaputt. Ersatz dauert Wochen.",
			["Thermoskannen schicken",25,"Station vier schickt ein Foto",[0,50,2,5]],
			["Zum halben Preis liefern",0,"Drei Wochen feste Bestellungen",[90,30,0,0]]],
		["Endlich Oberärztin","Ich habe die Stelle. Und niemand ist wach, dem ich es erzählen kann.",
			["Anstoßen",12,"Die Spätschicht feiert mit",[0,100,0,15]],
			["Aushang an der Tafel",0,"Den ganzen Tag gratulieren Gäste",[0,90,2,0]]]],
	# Anton
	[
		["Das leise Klavier","Hier fehlt Musik. Ich hätte noch ein altes Klavier im Hof.",
			["Einmal vorspielen",0,"Das Café wird ganz still",[20,25,0,0]],
			["Klavier stimmen lassen",30,"Abends bleiben mehr Leute sitzen",[45,20,1,0]]],
		["Lampenfieber","Nach vierzig Jahren soll ich wieder auftreten. Mir zittern die Hände.",
			["Hier proben lassen",0,"Jeden Abend ein kleines Konzert",[50,30,1,0]],
			["Karten verkaufen",20,"Ausverkauft in einer Stunde",[85,30,0,0]]],
		["Kiezwalzer","Ich habe ein Stück geschrieben. Es klingt nach deiner Kaffeemaschine.",
			["Aufnahme bezahlen",75,"Das Radio spielt den Walzer",[0,90,4,5]],
			["Uraufführung im Café",0,"Zugabe bis Mitternacht",[140,70,0,5]]]],
	# Vera
	[
		["Fundstück","Ich verkaufe Altes auf dem Markt. Diese Dose hier stammt aus deinem Laden.",
			["Dose zurückkaufen",20,"Darin liegt ein altes Rezept",[0,50,0,0]],
			["Geschichte anhören",0,"Hier war schon 1926 ein Café",[0,30,0,0]]],
		["Der Streit am Stand","Der Kollege neben mir rückt jede Woche näher. Bald stehe ich auf der Straße.",
			["Beide zum Kaffee einladen",8,"Am Ende lachen beide",[0,50,1,0]],
			["Markt anrufen",0,"Die Linien sind neu gezogen",[0,30,0,0]]],
		["Hundert Jahre Café","Ich habe Fotos vom ersten Tag deines Cafés gefunden. Das muss man doch feiern.",
			["Jubiläum feiern",90,"Der ganze Kiez steht vor der Tür",[260,70,3,10]],
			["Fotos ausstellen",0,"Ältere Gäste erkennen sich wieder",[0,110,2,0]]]]]

static func init(s): s.merge({"stories":{}})

# Chapters told so far and the day of the last answer.
static func told(s,guest): return s.get("stories",{}).get(guest,[0,-1,""])

# The chapter waiting for an answer, or -1. A new one never follows on the same day.
static func open(s,guest):
	var past=told(s,guest)
	if past[0]>=3 or past[1]>=s.day: return -1
	return past[0] if Regulars.card(s,guest)[1]>=Regulars.LEVELS[past[0]] else -1

static func waiting(s): return range(LIST.size()).filter(func(guest): return open(s,guest)>=0)

static func price(g,s,option): return g.biz.M.Events.money(s,option[1])

static func action(g,s,i):
	var guest=int((i-ORDER)/2)
	var chapter=open(s,guest)
	if chapter<0: return "Gerade gibt es nichts zu entscheiden"
	var option=LIST[guest][chapter][2+(i-ORDER)%2]
	var cost=price(g,s,option)
	if s.money<cost: return "Noch %d € nötig"%(cost-s.money)
	s.stories[guest]=[chapter+1,s.day,option[2]]
	return Regulars.NAMES[guest]+"   ·   "+settle(g,s,option)

# Pays for an answer and hands out what it brings.
static func settle(g,s,option):
	var cost=price(g,s,option)
	if cost: g.biz.charge(s,cost)
	var gain=option[3]
	if gain[0]: g.biz.M.Events.earn(s,g.biz.M.Events.money(s,gain[0]))
	s.xp_credit+=gain[1]
	if gain[2]: s.buzz=[maxi(s.day+gain[2]-1,s.buzz[0]),minf(.88,s.buzz[1]) if s.buzz[0]>=s.day else .88]
	if gain[3]: for k in s.morale.size(): s.morale[k]=mini(100,s.morale[k]+gain[3])
	return option[2]+result(g,s,gain)

static func result(g,s,gain):
	var parts=[]
	if gain[0]: parts.append("+%d €"%g.biz.M.Events.money(s,gain[0]))
	if gain[1]: parts.append("+%d XP"%gain[1])
	return "   ·   "+"   ".join(parts) if parts else ""
