extends RefCounted
# The team comes with concerns of its own: four chapters for everybody and small ones
# in between. The answer moves mood and trust, trust pays back for good.
const ORDER=1676
const FIRST_DAY=3
const PAUSE=3
const WAIT=3
const START=20
const NAMES=["Mika","Noa","Sam","Jule"]
# Chapters that only leave a keepsake on the wall with the first answer, see laden/andenken.gd.
const FIRST_ONLY=[6,12]
# What trust brings at two marks, in the order of the team.
const MARKS=[50,90]
const PERKS=[
	[["Morgens früh am Markt","Jeden Tag 2 Bohnen und 2 Milch geschenkt"],["Kennt alle Händler","Bestellungen kosten 5 % weniger"]],
	[["Achtet auf jede Tasse","Kaffeequalität +3"],["Blind eingespielt","Kaffeequalität weitere +4"]],
	[["Erinnert sich an alle","1 € mehr Trinkgeld bei jedem dritten Gast"],["Der ganze Kiez kennt Sam","5 % mehr Gäste"]],
	[["Stellt allen Tee hin","Das Team erholt sich jede Nacht um 3 mehr"],["Repariert leise mit","15 % weniger Verschleiß"]]]
# Title, words, then three answers: label, price, mood, trust, what comes of it, extra.
# Extras: frei = today and tomorrow off, stern = one star more, gerede = more guests for
# three days, a number = bags of beans, mut = only works with trust from 50 on.
const STORY=[
	[["Das Rad ist hin","Mein Lastenrad hat heute früh aufgegeben. Ohne Rad schaffe ich den Großmarkt nicht vor der Schicht.",[
		["Reparatur bezahlen",40,12,14,"Mika ist wieder vor allen anderen auf dem Markt",""],
		["Dein eigenes Rad leihen",0,6,9,"Mika fährt jetzt mit deinem Rad",""],
		["Nicht mein Problem",0,-12,-8,"Mika nimmt den Bus und sagt nichts mehr dazu",""]]],
	["Zwei Tage bei Mama","Meine Mutter ist gestürzt. Es geht ihr gut, aber ich wäre gern bei ihr.",[
		["Sofort losschicken, bezahlt",0,15,18,"Mika fährt los und bringt Kuchen mit zurück","frei"],
		["Früher Feierabend",15,5,6,"Mika fährt abends hin",""],
		["Gerade geht es nicht",0,-18,-14,"Mika telefoniert in jeder Pause",""]]],
	["Ein besseres Angebot","Der Großmarkt will mich als Einkaufsleitung. Mehr Geld, aber eben ohne euch.",[
		["Gehalt verdoppeln für einen Monat",120,10,14,"Mika bleibt und verhandelt härter als je zuvor",""],
		["Sagen, was Mika dir bedeutet",0,8,16,"Mika sagt dem Großmarkt noch am selben Tag ab","mut"],
		["Viel Glück wünschen",0,-10,-10,"Mika bleibt, schaut aber weiter nach Stellen",""]]],
	["Bohnen von Doña Elena","Ich kenne eine Bäuerin in Kolumbien. Wir könnten direkt bei ihr kaufen, ohne Zwischenhandel.",[
		["Gleich einen großen Sack bestellen",160,10,16,"Der Sack duftet durch das ganze Lager",30],
		["Erst eine Probe",30,5,10,"Die Probe überzeugt alle",6],
		["Zu viel Aufwand",0,-4,-6,"Mika legt den Brief in die Schublade",""]]]],
	[["Herz statt Farn","Ich will endlich einen Schwan in den Milchschaum kriegen. In Kreuzberg gibt es einen Kurs.",[
		["Kurs bezahlen",90,10,14,"Noa gießt jetzt Schwäne","stern"],
		["Abends zusammen üben",8,6,10,"Nach zwölf Versuchen sieht es aus wie eine Ente",""],
		["Farn reicht doch",0,-8,-6,"Noa gießt ab jetzt nur noch Kreise",""]]],
	["Zum dritten Mal verschlafen","Tut mir leid. Ich habe bis vier Uhr Kiezkurier gespielt. Neuer Rekord, immerhin.",[
		["Lachen und Spätschicht einplanen",0,8,12,"Noa ist pünktlich, seit der Wecker mittags klingelt",""],
		["Ermahnen",0,-4,5,"Noa stellt sich drei Wecker",""],
		["Lohn kürzen",0,-18,-16,"Noa zählt die Minuten bis Feierabend",""]]],
	["Die Meisterschaft","Die Stadtmeisterschaft für Baristas ist übermorgen. Ich habe mich einfach angemeldet.",[
		["Startgeld zahlen und mitfiebern",110,15,18,"Platz zwei, und der Pokal steht auf der Theke","gerede"],
		["Frei geben",0,8,10,"Noa wird Siebte und strahlt trotzdem","frei"],
		["Du hast Schicht",0,-12,-12,"Noa schaut sich das Finale auf dem Handy an",""]]],
	["Mischung Nummer neun","Ich habe nachts eine Hausmischung gebaut. Darf sie auf die Karte, mit meinem Namen?",[
		["Ein eigenes Schild malen lassen",60,12,18,"Alle wollen wissen, wer Noa ist","gerede"],
		["Als Tagesangebot probieren",0,5,8,"Am Abend ist die Kanne leer",""],
		["Die Karte ist voll",0,-10,-12,"Noa trinkt Nummer neun allein",""]]]],
	[["Zu viel geredet","Jemand hat sich beschwert, dass ich beim Kassieren zu viel erzähle. Soll ich stiller werden?",[
		["Bloß nicht, so mögen dich alle",0,8,11,"Sam erzählt die Geschichte mit dem Papagei zu Ende",""],
		["Herzlich, aber kürzer",0,1,7,"Sam übt Geschichten in zwei Sätzen",""],
		["Ja, bitte weniger reden",0,-12,-9,"An der Kasse ist es still geworden",""]]],
	["Kartons im Flur","Meine Wohnung wurde gekündigt. Ich schlafe gerade bei einem Freund auf dem Sofa.",[
		["Kaution vorstrecken",150,14,18,"Sam zieht zwei Straßen weiter ein",""],
		["Zettel im Café aufhängen",0,6,11,"Ein Stammgast vermietet ein Zimmer",""],
		["Das wird schon",0,-8,-10,"Sam kommt morgens mit Rückenschmerzen",""]]],
	["Die offene Bühne","Was hältst du von einem Abend mit Gedichten und Gitarre? Ich moderiere natürlich.",[
		["Mikro und Lautsprecher mieten",90,12,16,"Bis auf die Straße hört man den Applaus","gerede"],
		["Ein Abend ganz ohne Technik",0,6,9,"Zwanzig Leute sitzen auf dem Boden",""],
		["Wir sind ein Café",0,-8,-8,"Sam liest die Gedichte den Tassen vor",""]]],
	["Papa glaubt, mir gehört der Laden","Mein Vater kommt morgen. Ich habe ihm vielleicht erzählt, dass das hier mein Café ist.",[
		["Einen Tag lang mitspielen",0,13,18,"Du nimmst Sams Bestellung auf und bekommst Trinkgeld",""],
		["Ehrlich sein und Sam loben",0,8,14,"Der Vater ist stolzer als vorher",""],
		["Raushalten",0,-6,-8,"Der Besuch wird kurz und peinlich",""]]]],
	[["Kalte Hände","Das Putzwasser wird nicht mehr warm, und meine Handschuhe haben Löcher.",[
		["Gute Ausrüstung kaufen",35,10,12,"Jule hat jetzt warme Hände und einen neuen Wagen",""],
		["Handcreme und Boiler lüften",6,6,10,"Das Wasser wird wieder warm",""],
		["Das muss noch halten",0,-10,-8,"Jule putzt mit zwei Paar kaputten Handschuhen",""]]],
	["Der Zettel","Auf Tisch drei lag ein Zettel: Hier glänzt es immer, danke. Er hat meinen Namen gewusst.",[
		["Zusammen herausfinden, von wem",0,10,14,"Es war die Frau, die immer allein am Fenster sitzt",""],
		["Zettel einrahmen",12,7,11,"Der Zettel hängt jetzt über der Spüle",""],
		["Schön, weiter geht es",0,-5,-5,"Jule steckt den Zettel ein",""]]],
	["Die Prüfung","Ich mache abends meinen Abschluss nach. Nächste Woche ist Mathe dran.",[
		["Zwei Tage zum Lernen freigeben",0,13,17,"Eine Zwei plus. Jule zeigt das Blatt allen","frei"],
		["Schokolade und Daumen drücken",8,6,10,"Bestanden, mit Schokolade am Rand",""],
		["Aber nicht während der Arbeit",0,-12,-11,"Jule lernt heimlich im Putzraum",""]]],
	["Der Schlüssel","Ich bin morgens am liebsten allein hier, wenn alles noch still ist. Dürfte ich aufschließen?",[
		["Schlüssel überreichen",0,14,20,"Jule hängt den Schlüssel an eine rote Schnur",""],
		["Eine Woche zur Probe",0,6,9,"Die Probewoche läuft ohne einen Krümel",""],
		["Lieber nicht",0,-12,-14,"Jule wartet weiter vor der Tür",""]]]]]
# Small things that can happen to anybody, again and again.
const SMALL=[
	["Kurz durchatmen","Die letzten Tage waren viel. Hast du einen Moment?",[
		["Zwei Tage frei geben",0,14,7,"Ausgeschlafen und gut gelaunt zurück","frei"],
		["Zusammen einen Kaffee trinken",0,5,4,"Zehn Minuten haben gereicht",""],
		["Später vielleicht",0,-8,-4,"Später kam nicht",""]]],
	["Geburtstag","Ich sage es nur, damit es keiner vergisst: Morgen habe ich Geburtstag.",[
		["Torte für alle bestellen",30,12,7,"Die Kerzen brennen noch beim Aufschließen",""],
		["Karte schreiben",4,6,5,"Die Karte hängt am Spind",""],
		["Nichts sagen",0,-10,-6,"Niemand hat gratuliert",""]]],
	["Ärger an der Theke","Ein Gast hat mich vorhin angeschrien, weil der Zucker leer war. Ich bin noch ganz zittrig.",[
		["Dem Gast die Tür zeigen",0,10,7,"Die Schlange klatscht",""],
		["Beide Seiten anhören",0,2,4,"Der Gast entschuldigt sich",""],
		["Dem Gast recht geben",0,-12,-7,"Der Zucker ist voll, die Stimmung nicht",""]]],
	["Eine Idee","Wenn wir die Becher andersherum stapeln, sparen alle zwei Schritte. Und es sieht besser aus.",[
		["Gleich umbauen",20,8,6,"Zwei Schritte sind zwei Schritte",""],
		["Aufschreiben für später",0,1,2,"Die Liste wird länger",""],
		["Das bleibt so",0,-6,-4,"Die Becher stapeln sich wie immer",""]]]]

static func init(s):
	s.merge({"bond":{}})
	s.bond.merge({"trust":[START,START,START,START],"chapter":[0,0,0,0],"who":-1,"what":-1,"since":0,"next":FIRST_DAY,"last":-1,"count":0,"keep":[],"log":[]})
static func hired(s,role): return (s.care if role==3 else s.crew[role])!=0
static func open(s): return s.get("bond",{}).get("who",-1)
# The concern on the table: title, words, answers.
static func entry(s):
	var b=s.bond
	return STORY[b.who][b.chapter[b.who]] if b.what<0 else SMALL[b.what]
static func trust(s,role): return s.get("bond",{}).get("trust",[0,0,0,0])[role]
static func has(s,role,mark): return hired(s,role) and trust(s,role)>=MARKS[mark]
static func scale(s): return 1.+maxi(0,preload("res://ausbau/progress.gd").rank(s)-8)*.05
static func price(s,k):
	var amount=entry(s)[2][k][1]
	return roundi(amount*scale(s)) if amount else 0

# A new day: somebody comes, or has waited too long for an answer.
static func morning(s):
	init(s)
	var b=s.bond
	for role in 4:
		if !hired(s,role): b.trust[role]=START
	if has(s,0,0) and s.duty[0]: gift(s)
	if b.who>=0:
		if !hired(s,b.who): b.who=-1
		elif s.day-b.since>=WAIT:
			settle(s,2)
			return
		else: return
	if s.day<b.next: return
	var people=range(4).filter(func(role): return hired(s,role) and role!=b.last and s.leave_until[role]<s.day)
	if people.is_empty(): people=range(4).filter(func(role): return hired(s,role) and s.leave_until[role]<s.day)
	if people.is_empty(): return
	var who=people[posmod(hash([s.day,"anliegen"]),people.size())]
	b.who=who
	# Every third time something small, and always once the story is told.
	b.what=-1
	if b.chapter[who]>=STORY[who].size() or b.count%3==2: b.what=posmod(hash([s.day,who]),SMALL.size())
	b.since=s.day

static func gift(s):
	for j in 2: s.pantry[j]+=mini(2,preload("res://spielsystem/winter.gd").space(s,j))

static func refusal(s,k):
	if open(s)<0: return "Gerade hat niemand etwas auf dem Herzen"
	return "%d € fehlen"%(price(s,k)-s.money) if s.money<price(s,k) else ""

static func action(g,s,i):
	init(s)
	var k=i-ORDER
	if k<0 or k>2: return "Ungültige Auswahl"
	var why=refusal(s,k)
	if why: return why
	if price(s,k): g.biz.charge(s,price(s,k))
	return settle(s,k)

static func settle(s,k):
	var b=s.bond
	var who=b.who
	var answer=entry(s)[2][k]
	var gain=answer[3]
	var mood=answer[2]
	var text=answer[4]
	var extra=answer[5]
	var kept=b.what<0 and k<2
	if extra is String and extra=="mut" and b.trust[who]<MARKS[0]:
		kept=false
		gain=4
		mood=-5
		text="%s hätte dir gern geglaubt"%NAMES[who]
	b.trust[who]=clampi(b.trust[who]+gain,0,100)
	s.morale[who]=clampi(s.morale[who]+mood,10,100)
	if extra is int:
		s.pantry[0]+=mini(extra,preload("res://spielsystem/winter.gd").space(s,0))
	elif extra=="frei": s.leave_until[who]=s.day+1
	elif extra=="stern": s.stars[who]=mini(5,s.stars[who]+1)
	elif extra=="gerede": s.buzz=[s.day+2,.86]
	var id=who*4+b.chapter[who]
	if kept and !(k==1 and id in FIRST_ONLY) and !b.keep.has(id): b.keep.append(id)
	b.log.push_front([s.day,who,entry(s)[0],text,gain])
	b.log=b.log.slice(0,4)
	if b.what<0: b.chapter[who]+=1
	b.count+=1
	b.last=who
	b.who=-1
	b.next=s.day+PAUSE
	return text

# What trust is worth, called from the rules of coffee, till, orders and care.
static func quality(s,automatic): return 3*int(automatic and has(s,1,0))+4*int(automatic and has(s,1,1))
static func service(s,serial): return int(has(s,2,0) and serial%3==0)
static func demand(s): return .95 if has(s,2,1) else 1.
static func cheaper(s): return .95 if has(s,0,1) else 1.
static func wear(s): return .85 if has(s,3,1) else 1.
# Every night: the favourite shift brings people closer, the wrong one does not.
static func rest(s,shift):
	init(s)
	for role in 4:
		if !hired(s,role): continue
		if s.roster[role] in [1,2] and s.roster[role]==shift[role]: s.bond.trust[role]=mini(100,s.bond.trust[role]+1)
		if has(s,3,0): s.morale[role]=mini(100,s.morale[role]+3)
