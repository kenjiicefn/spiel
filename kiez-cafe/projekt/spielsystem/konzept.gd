extends RefCounted
# The direction of the café and the talents of the team. Without a choice the
# café stays what it was, every direction has strengths and a price for them.
const Progress=preload("res://ausbau/progress.gd")
const Cat=preload("res://spielsystem/katze.gd")
const Reno=preload("res://spielsystem/renovierung.gd")
const Talk=preload("res://spielsystem/anliegen.gd")
const ORDER=1600
const LEVEL=10
const SWITCH=450
const WAIT=5
const NONE=0
const TOGO=1
const COFFEE=2
const BAKERY=3
const BAKED=[2,4,5,6,7,8,9,14,15]
# Name, strengths, weakness.
const CONCEPTS=[
	["Kiezcafé",["Keine Stärken, keine Schwächen"],""],
	["Coffee-to-go",["25 % mehr Gäste","Kaffee ist 15 % schneller fertig"],"2 € weniger Trinkgeld, Gäste warten kürzer"],
	["Spezialitätencafé",["Kaffee bringt 2 € mehr","Doppeltes Trinkgeld für gute Qualität"],"15 % weniger Gäste, schlechter Kaffee kostet einen Stern"],
	["Bäckerei",["Gebäck bringt 1 € mehr","Der Ofen ist 25 % schneller","Morgens 30 % mehr Gäste"],"Nachmittags 12 % weniger Gäste"]]
# Name, level, price, effect. Three for each direction, in this order.
const UPGRADES=[
	[["Becherstation",14,420,"Kaffee ist weitere 12 % schneller fertig"],["Vorbestellungen",24,1100,"12 % mehr Gäste"],["Abholfenster",36,2600,"Trinkgeld wie im Kiezcafé"]],
	[["Filterbar",16,520,"Kaffee bringt 1 € mehr"],["Verkostungsabende",26,1200,"10 % mehr Gäste"],["Hauslabor",38,2800,"Qualität +6 für jede Tasse"]],
	[["Brotregal",12,380,"Gebäck bringt 1 € mehr"],["Frühschicht",22,950,"Morgens weitere 15 % mehr Gäste"],["Steinofen",34,2400,"Der Ofen ist weitere 20 % schneller"]]]
# Everyone in the team has a favourite shift: 1 early, 2 late.
const SHIFT=[1,2,2,1]
const NATURE=["Frühaufstehend und zuverlässig, abends schnell müde","Nachteule mit ruhiger Hand, morgens noch verschlafen","Redet gern und lange, blüht am Nachmittag auf","Genau und still, am liebsten vor allen anderen da"]
# Two talents per role at two and at four stars, one of each pair.
const TALENTS=[
	[[["Kurze Wege","Holt Lieferungen 25 % schneller"],["Verhandelt gut","Bestellungen kosten 8 % weniger"]],[["Packt mehr","2 Einheiten je Zutat extra"],["Kennt den Markt","Keine Liefergebühr"]]],
	[[["Flinke Hände","Brüht 15 % schneller"],["Feiner Gaumen","Qualität +8"]],[["Doppelgriff","Kürzere Pause zwischen zwei Tassen"],["Latte Art","1 € mehr für jeden Milchkaffee"]]],
	[[["Charmant","1 € mehr Trinkgeld"],["Blitzkasse","Kassiert 25 % schneller"]],[["Beruhigt alle","Gäste warten 20 % länger"],["Empfiehlt gern","20 % der Gäste zahlen 3 € mehr"]]],
	[[["Flott unterwegs","Läuft 35 % schneller"],["Gründlich","Putzt 30 % schneller"]],[["Pflegt Maschinen","Weniger Verschleiß"],["Gute Seele","Das Team erholt sich besser"]]]]
const NEED=[2,4]

static func init(s):
	s.merge({"concept":0,"concept_up":[0,0,0],"concept_day":-99,"talents":[[-1,-1],[-1,-1],[-1,-1],[-1,-1]]})

static func on(s): return int(s.get("concept",0))
static func has(s,concept,k): return on(s)==concept and (s.concept_up[concept-1]&(1<<k))!=0
static func talent(s,role,tier,choice): return s.has("talents") and s.talents[role][tier]==choice

# Below one means guests come more often.
static func demand(s):
	var f=1.
	var morning=s.minute<660.
	match on(s):
		TOGO: f=.8*(.89 if has(s,TOGO,1) else 1.)
		COFFEE: f=1.18*(.91 if has(s,COFFEE,1) else 1.)
		BAKERY: f=.77*(.87 if has(s,BAKERY,1) else 1.) if morning else 1.14
	return f*Talk.demand(s)*Cat.demand(s)*Reno.demand(s)

static func patience(s): return (.82 if on(s)==TOGO else (1.2 if on(s)==COFFEE else 1.))*(1.2 if talent(s,2,1,0) and working(s,2) else 1.)
static func working(s,role): return (s.care if role==3 else s.crew[role])==1 and s.duty[role]

static func price(s,item):
	var sum=0
	if on(s)==COFFEE and item<2: sum+=2+int(has(s,COFFEE,0))
	if on(s)==BAKERY and item in BAKED: sum+=1+int(has(s,BAKERY,0))
	return sum

static func tip(s,base):
	return maxi(0,base-2) if on(s)==TOGO and !has(s,TOGO,2) else base

static func prep(s,item,automatic):
	var f=1.
	if item<2 and on(s)==TOGO: f*=.85*(.88 if has(s,TOGO,0) else 1.)
	if item in BAKED and on(s)==BAKERY: f*=.75*(.8 if has(s,BAKERY,2) else 1.)
	if automatic and talent(s,1,0,0): f*=.85
	return f

static func quality(s,automatic): return (6 if has(s,COFFEE,2) else 0)+(8 if automatic and talent(s,1,0,1) else 0)+Talk.quality(s,automatic)

# Good and bad coffee count more in a café for connoisseurs: [stars, euros].
static func taste(s,q):
	if on(s)!=COFFEE or q<0: return [0,0]
	return [0,2 if q>=88 else (1 if q>=72 else 0)] if q>=55 else [-1,0]

# What the team adds to a sale by itself.
static func service(s,items,serial):
	var sum=Talk.service(s,serial)
	if talent(s,2,0,0): sum+=1
	if talent(s,2,1,1) and serial%5==0: sum+=3
	if talent(s,1,1,1) and working(s,1) and 1 in items: sum+=1
	return sum

static func refusal(s,k):
	if on(s)==k: return "Aktuelle Richtung"
	if Progress.rank(s)<LEVEL: return "Ab Stufe %d"%LEVEL
	if s.concept_day>-99 and s.day-s.concept_day<WAIT: return "Wechsel in %d Tagen"%(WAIT-s.day+s.concept_day)
	if s.concept_day>-99 and s.money<SWITCH: return "%d € fehlen"%(SWITCH-s.money)
	return ""

static func action(g,s,i):
	var k=i-ORDER
	if s.minute>=1200.: return "Erst den neuen Tag starten"
	if k<4:
		var why=refusal(s,k)
		if why: return why
		# The first choice is free, changing the signs later is not.
		if s.concept_day>-99: g.biz.charge(s,SWITCH)
		s.concept=k
		s.concept_day=s.day
		return "Neue Richtung · "+CONCEPTS[k][0]
	if k>=10 and k<19:
		var concept=1+int((k-10)/3)
		var step=(k-10)%3
		var data=UPGRADES[concept-1][step]
		if on(s)!=concept: return "Passt nicht zur Richtung"
		if s.concept_up[concept-1]&(1<<step): return "Bereits eingerichtet"
		if step>0 and !(s.concept_up[concept-1]&(1<<(step-1))): return "Zuerst "+UPGRADES[concept-1][step-1][0]
		if Progress.rank(s)<data[1]: return "Ab Stufe %d"%data[1]
		if s.money<data[2]: return "%d € fehlen"%(data[2]-s.money)
		g.biz.charge(s,data[2])
		s.concept_up[concept-1]|=1<<step
		return data[0]+" eingerichtet"
	if k>=20 and k<36:
		var role=int((k-20)/4)
		var tier=int((k-20)/2)%2
		var choice=k%2
		if !(s.care if role==3 else s.crew[role]): return "Erst einstellen"
		if s.stars[role]<NEED[tier]: return "Ab %d Sternen"%NEED[tier]
		if s.talents[role][tier]>=0: return "Schon entschieden"
		s.talents[role][tier]=choice
		return TALENTS[role][tier][choice][0]
	return "Ungültige Auswahl"

# Somebody who left takes the talents along. The favourite shift lifts the mood.
static func rest(s):
	init(s)
	for role in 4:
		if !(s.care if role==3 else s.crew[role]):
			s.talents[role]=[-1,-1]
			continue
		var plan=s.roster[role]
		if plan in [1,2]: s.morale[role]=clampi(s.morale[role]+(5 if plan==SHIFT[role] else -5),10,100)
		if talent(s,3,1,1): s.morale[role]=mini(100,s.morale[role]+5)
	Talk.rest(s,SHIFT)
