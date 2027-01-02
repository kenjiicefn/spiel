extends RefCounted
# Every shop has something of its own going on each day. Whoever stands in front
# of the manager can settle it, see interface/besuch.gd.
const ORDER=1584
# Figures that go with the names of the managers and the franchise partners.
const LEADS=[1,10,3,4,5,6,11,0]
const PARTNERS=[20,22,17,16,12,21]
# What is said, two answers [label, price, what came of it, reputation, takings].
const LIST=[
	[
		["Die Kinder haben die Wand bemalt. Ehrlich gesagt sieht es besser aus als vorher.",
			["Rahmen drum herum", 20, "Jetzt hängt ein Rahmen um das Gemälde", 3, 0],
			["Überstreichen", 0, "Die Wand ist wieder weiß, leider", 0, 15]],
		["Der Elternabend der Grundschule sucht einen Raum für dreißig Leute.",
			["Kuchen dazu schenken", 35, "Dreißig Eltern kennen jetzt den Laden", 4, 0],
			["Raum vermieten", 0, "Die Miete ist in der Kasse", 1, 40]],
		["Ein Opa liest hier jeden Nachmittag vor. Inzwischen hören zwölf Kinder zu.",
			["Neue Bücher kaufen", 25, "Das Vorlesen steht jetzt im Aushang", 3, 0],
			["Kakao anbieten", 0, "Zwölf Kakao am Nachmittag", 1, 30]]],
	[
		["Der Zug aus Prag hat zwei Stunden Verspätung. Auf Gleis vier sitzen hundert müde Leute.",
			["Tee ans Gleis bringen", 40, "Hundert Leute erzählen davon weiter", 5, 0],
			["Länger öffnen", 0, "Die Theke war bis zum Abend voll", 1, 55]],
		["Jemand hat einen Koffer vergessen. Darin liegen nur Notenblätter.",
			["Den Besitzer suchen", 15, "Zum Dank gab es ein Ständchen an der Theke", 3, 0],
			["Zum Fundbüro bringen", 0, "Das Fundbüro holt dort jetzt seinen Kaffee", 1, 20]],
		["Die Pendler klagen, dass sie beim Bezahlen ihren Zug verpassen.",
			["Zweites Kartengerät", 45, "Die Schlange ist nur noch halb so lang", 4, 0],
			["Passend zahlen belohnen", 0, "Das Kleingeld stapelt sich", 1, 25]]],
	[
		["Zwei Studierende wollen hier ihre Abschlussarbeit über Milchschaum schreiben.",
			["Milch spendieren", 15, "Der Laden steht jetzt in einer Fußnote", 3, 0],
			["Gegen Mithilfe erlauben", 0, "Zwei helfende Hände am Nachmittag", 1, 20]],
		["Vor den Prüfungen schlafen hier Leute auf den Tischen ein.",
			["Kissen hinlegen", 20, "Die Kissen sind das Gespräch auf dem Campus", 3, 0],
			["Doppelten Espresso anbieten", 0, "Alle wieder wach", 1, 30]],
		["Die Fachschaft möchte den Laden für eine Filmnacht.",
			["Popcorn beisteuern", 30, "Bis Mitternacht kein Platz mehr frei", 4, 0],
			["Eintritt teilen", 0, "Die Hälfte vom Eintritt ist da", 1, 45]]],
	[
		["Ein Vorstand hat sein Hemd mit Espresso getauft. In zehn Minuten hält er eine Rede.",
			["Hemd besorgen", 50, "In der Rede wurden wir zweimal erwähnt", 5, 0],
			["Meine Jacke leihen", 0, "Die Jacke kam mit Trinkgeld zurück", 1, 35]],
		["Die Kanzlei im dritten Stock will jeden Morgen vierzehn Kaffee nach oben.",
			["Thermowagen anschaffen", 60, "Jetzt bestellen auch der vierte und fünfte Stock", 5, 0],
			["Aufpreis verlangen", 0, "Sie zahlen ohne zu blinzeln", 0, 55]],
		["Am Freitag um vier ist hier niemand mehr. Die Vitrine ist aber noch voll.",
			["An die Tafel geben", 20, "Die Tafel bedankt sich öffentlich", 4, 0],
			["Zum halben Preis", 0, "Um fünf war alles weg", 0, 40]]],
	[
		["Ein Schwan steht vor der Tür und lässt niemanden durch.",
			["Den Tierschutz rufen", 20, "Der Schwan hat jetzt einen Namen und Fans", 4, 0],
			["Hintertür öffnen", 0, "Alle wollten den Schwan sehen", 1, 25]],
		["Die Laufgruppe fragt, ob sie hier ihre Sachen lassen darf.",
			["Haken anbringen", 15, "Zwanzig Läufer kommen jetzt dreimal die Woche", 3, 0],
			["Gegen ein Getränk", 0, "Zwanzig Limonaden nach dem Lauf", 1, 25]],
		["Ein Paar möchte sich am Teich verloben und braucht einen Vorwand.",
			["Torte mit Ring", 35, "Der halbe Park hat geklatscht", 4, 0],
			["Picknickkorb verkaufen", 0, "Sie hat Ja gesagt, er hat bezahlt", 1, 35]]],
	[
		["Eine Reisegruppe hält unsere Pralinen für Museumsstücke.",
			["Probieren lassen", 45, "Der Laden steht jetzt im Reiseführer", 5, 0],
			["Führung verkaufen", 0, "Zwölf Karten für drei Meter Vitrine", 0, 60]],
		["Im Gewölbe ist ein Stein locker. Dahinter liegt eine Flasche von 1911.",
			["In die Vitrine stellen", 25, "Alle fragen nach der Flasche", 4, 0],
			["Versteigern", 0, "Ein Sammler hat zugeschlagen", 0, 80]],
		["Der Nachtwächter bittet um einen festen Platz für seine Pause.",
			["Platz mit Namensschild", 20, "Seine Führungen enden jetzt immer hier", 4, 0],
			["Pausenkaffee verkaufen", 0, "Er zahlt pünktlich um Mitternacht", 1, 25]]]]

# Own managers wear the light jumper of the house, partners their own colour.
const PARTNER_COATS=["2f6b66","24384c","c9778a","4b5158","a3342c","6b4a86"]
static func coat(place): return PARTNER_COATS[place.partner] if place.kind==2 else "e9dfc8"

static func face(place): return PARTNERS[place.partner] if place.kind==2 else LEADS[place.lead]
static func topic(s,p): return LIST[p][posmod(s.day+p,LIST[p].size())]
static func settled(s,p): return s.net.places[p].get("talked",-1)==s.day
# The answer given today, or -1.
static func chosen(s,p): return int(s.net.places[p].get("said",0)) if settled(s,p) else -1
static func price(g,s,p,k): return g.biz.M.Events.money(s,topic(s,p)[1+k][1])
static func gain(g,s,p,k): return g.biz.M.Events.money(s,topic(s,p)[1+k][4])

static func action(g,s,i):
	var p=int((i-ORDER)/2)
	var k=(i-ORDER)%2
	var place=s.net.places[p]
	if !place.kind or s.minute>=1200. or (place.kind==1 and s.day<place.get("ready",0)): return "Gerade geschlossen"
	if settled(s,p): return "Heute schon erledigt"
	var cost=price(g,s,p,k)
	if s.money<cost: return "%d € fehlen"%(cost-s.money)
	var option=topic(s,p)[1+k]
	var extra=gain(g,s,p,k)
	if cost: g.biz.charge(s,cost)
	if extra:
		s.money+=extra
		s.sales+=extra
		s.card+=extra
	place.talked=s.day
	place.said=k
	place.rep=mini(100,place.rep+option[3])
	# A partner is glad that somebody listens at all.
	if place.kind==2: place.mood=mini(100,place.mood+4)
	return option[2]
