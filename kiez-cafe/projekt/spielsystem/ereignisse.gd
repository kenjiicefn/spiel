extends RefCounted
# One announced event at a time. It is known a day ahead, runs within fixed
# hours and offers three answers. The last one costs nothing and is the default.
const District=preload("res://spielsystem/viertel.gd")

const ORDER=406
const Coffee=preload("res://spielsystem/kaffee.gd")
const FIRST_DAY=5
const PAUSE=3
const POWER=0
const CHECK=1
const GUEST=2
const FAIR=3
const DELAY=4
const WEDDING=5
const DEFECT=6
const WATER=7
const ABSENCE=8
const HEAT=9
const MARKET=10
const FILM=11
const CONTEST=12
const POACH=13
const COACH=14
const WORKS=15
const Progress=preload("res://ausbau/progress.gd")
const Duties=preload("res://spielsystem/abgaben.gd")
# Title, first minute, last minute, sign of things to come, answers [label, price, effect].
# Things that happen in the other shops: place, or -1 for any, then per answer
# the change in reputation, the money it brings and what came of it.
const BRANCH={
	16:[1,[[6,60,"Die gestrandeten Gäste danken es euch"],[2,110,"Volle Kasse am Bahnhof"],[-5,0,"Die Schlange war vielen zu lang"]]],
	17:[2,[[7,0,"Die Uni spricht von euch"],[3,70,"Kurze Nacht, gute Einnahmen"],[-3,0,"Die Studierenden lernen woanders"]]],
	18:[3,[[5,190,"Das Büro bestellt jetzt jede Woche"],[3,90,"Die halbe Bestellung kam gut an"],[-2,0,"Das Büro fragt die Konkurrenz"]]],
	19:[-1,[[5,0,"Das Team zieht wieder an einem Strang"],[3,0,"Die Wogen sind geglättet"],[-7,0,"In der Filiale wird weiter gestritten"]]],
	20:[-1,[[8,0,"Ein schöner Artikel erscheint"],[4,0,"Ein kurzer Bericht erscheint"],[0,0,"Die Zeitung schreibt über andere"]]]}
const LIST=[
	["Stromausfall",780,870,"Die Stadtwerke arbeiten am Netz. Von 13:00 bis 14:30 Uhr gibt es keinen Strom.",[
		["Notstrom mieten",35,"Alle Geräte laufen weiter"],
		["Kerzen & Vorrat",6,"Geräte stehen, Gäste warten 50 % länger"],
		["Abwarten",0,"Geräte stehen, nur fertige Ware ist verkäuflich"]]],
	["Lebensmittelkontrolle",660,680,"Das Amt kündigt sich für 11:00 Uhr an. Krümel, volle Tische und benutzte WCs zählen.",[
		["Reinigungsfirma",24,"Café ist zum Termin sauber"],
		["Checkliste fürs Team",8,"Ein Mangel wird verziehen"],
		["Nichts tun",0,"Das Ergebnis hängt von der Sauberkeit ab"]]],
	["Bekannte Bloggerin",840,960,"Eine Kiez-Bloggerin will nachmittags vorbeischauen.",[
		["Verkostung vorbereiten",18,"Zwei Tage deutlich mehr Gäste"],
		["Wie jeden Gast bedienen",0,"Ab Ruf 4,0 mehr Gäste, darunter weniger"],
		["Absagen",0,"Keine Folgen"]]],
	["Straßenfest",600,1080,"Der Kiez feiert von 10 bis 18 Uhr. Vor der Tür wird es voll.",[
		["Eigener Stand",40,"Verkauft bis zu 10 fertige Speisen für je 9 €"],
		["Zusatzlieferung",28,"Je 8 Bohnen, Milch und Teig vorab"],
		["Normal öffnen",0,"Mehr Laufkundschaft ohne Stand"]]],
	["Lieferengpass",480,1200,"Eine Baustelle bremst die Lieferwagen. Bestellungen brauchen dreimal so lang.",[
		["Fahrradkurier",16,"Lieferungen kommen wie gewohnt"],
		["Beim Nachbarn leihen",0,"Je 3 Bohnen und Milch, dafür 6 € Dankeschön"],
		["Mit Vorrat planen",0,"Lieferzeiten bleiben lang"]]],
	["Hochzeitsbestellung",480,1080,"Ein Brautpaar fragt acht fertige Speisen an, Abholung um 18:00 Uhr.",[
		["Zusagen",0,"130 € bei Abholung, sonst 30 € Vertragsstrafe"],
		["Kleine Runde anbieten",0,"Vier Speisen für 52 €, ohne Strafe"],
		["Ablehnen",0,"Keine Folgen"]]],
	["Maschine klingt unrund",700,720,"Die Espressomaschine pfeift. Ohne Wartung fällt sie gegen 11:40 Uhr aus.",[
		["Techniker rufen",12,"Maschine ist danach wie neu"],
		["Dichtung selbst tauschen",4,"Verschleiß steigt auf 60 %"],
		["Weiter benutzen",0,"Maschine steht bis zur Wartung still"]]],
	["Feuchter Fleck",720,740,"Unter der Spüle tropft es. Ohne Reparatur platzt das Rohr gegen Mittag.",[
		["Klempner rufen",22,"Das Rohr ist rechtzeitig dicht"],
		["Selbst abdichten",7,"Der Schaden halbiert sich auf 30 €"],
		["Eimer drunter",0,"60 € Wasserschaden, versichert nur 10 €"]]],
	["Halsweh im Team",480,1200,"Jemand aus dem Team klingt heiser und fällt morgen wohl aus.",[
		["Aushilfe buchen",26,"Die Schicht ist voll besetzt"],
		["Tee und Ruhe",5,"Ausfall nur bis 12 Uhr, bessere Stimmung"],
		["Selbst einspringen",0,"Die Stelle bleibt den ganzen Tag leer"]]],
	["Hitzewelle",720,1080,"Morgen werden es 36 Grad. Gäste haben weniger Geduld.",[
		["Wasser & Ventilatoren",16,"Normale Geduld und mehr Gäste"],
		["Eiskarte bewerben",8,"Deutlich mehr Gäste, aber ungeduldig"],
		["Durchhalten",0,"Weniger Gäste mit wenig Geduld"]]],
	["Weihnachtsmarkt",840,1200,"Ab 14 Uhr stehen Buden in der Straße. Alle haben Hunger.",[
		["Gebäckbude",45,"Verkauft bis zu 12 fertige Speisen für je 9 €"],
		["Eingang schmücken",15,"Viele Marktbesucher kommen herein"],
		["Normal öffnen",0,"Etwas mehr Laufkundschaft"]]],
	["Filmteam im Kiez",720,900,"Eine Serie dreht vor der Tür. Die Stars trinken gern Kaffee.",[
		["Catering anbieten",0,"Sechs fertige Speisen bis 15 Uhr bringen 90 €"],
		["Autogrammstunde",20,"Drei Tage mehr Gäste"],
		["Nur zuschauen",0,"Keine Folgen"]]],
	["Kaffeemeisterschaft",900,920,"Eine Jury zieht um 15 Uhr durch die Cafés und kostet Espresso und Latte.",[
		["Anmelden und üben",30,"Qualität zählt 8 Punkte mehr"],
		["Anmelden",10,"Ab Qualität 70 gibt es Preisgeld und Gäste"],
		["Nicht teilnehmen",0,"Keine Folgen"]]],
	["Abwerbung",960,980,"Das Kaffeewerk Nord spricht dein Team vor der Tür an.",[
		["Bonus zahlen",45,"Alle bleiben und sind besser gelaunt"],
		["Offenes Gespräch",0,"Klappt, wenn die Laune im Schnitt über 70 liegt"],
		["Ignorieren",0,"Die Stimmung im Team sinkt deutlich"]]],
	["Reisebus",660,780,"Von 11 bis 13 Uhr hält ein Reisebus mit fünfzig Gästen an der Ecke.",[
		["Begrüßung am Bus",25,"Fast alle kommen zu dir"],
		["Schild aufstellen",8,"Viele Gäste, aber mit wenig Zeit"],
		["Normal öffnen",0,"Etwas mehr Laufkundschaft"]]],
	["Baustelle vor der Tür",480,1080,"Morgen wird der Gehweg aufgerissen. Bis 18 Uhr ist es laut und staubig.",[
		["Holzsteg mieten",30,"Der Eingang bleibt gut erreichbar"],
		["Kaffee für den Bautrupp",0,"Zehn Tassen, dafür endet der Lärm um 13 Uhr"],
		["Aushalten",0,"Deutlich weniger Gäste"]]],
	["Zugausfall am Bahnhof",600,620,"Morgen fallen die Züge aus. Hunderte warten vor deiner Filiale.",[
		["Decken und Tee verteilen",40,"Ruf der Filiale steigt deutlich"],
		["Zusätzliche Theke aufbauen",25,"Mehr Umsatz, etwas mehr Ruf"],
		["Nichts ändern",0,"Lange Schlangen kosten Ruf"]]],
	["Lernnacht an der Uni",600,620,"Die Fachschaft fragt, ob deine Filiale bis Mitternacht öffnet.",[
		["Öffnen und Suppe spendieren",45,"Ruf der Filiale steigt deutlich"],
		["Länger öffnen",15,"Mehr Umsatz, etwas mehr Ruf"],
		["Absagen",0,"Ruf der Filiale sinkt leicht"]]],
	["Großauftrag im Büroviertel",600,620,"Eine Kanzlei will morgen Frühstück für sechzig Leute.",[
		["Aushilfen schicken",60,"Alles kommt pünktlich an"],
		["Die Hälfte zusagen",20,"Weniger Umsatz, weniger Aufwand"],
		["Ablehnen",0,"Ruf der Filiale sinkt leicht"]]],
	["Streit in der Filiale",600,620,"Zwei aus dem Filialteam reden nicht mehr miteinander.",[
		["Gemeinsames Essen",35,"Gute Laune und mehr Ruf"],
		["Gespräch anbieten",10,"Hilft ein wenig"],
		["Laufen lassen",0,"Ruf der Filiale sinkt deutlich"]]],
	["Zeitung besucht deine Filiale",600,620,"Die Kiezpost schreibt morgen über deine zweite Adresse.",[
		["Verkostung vorbereiten",50,"Ruf der Filiale steigt deutlich"],
		["Kurz durchwischen",10,"Ruf der Filiale steigt leicht"],
		["Kein Interesse",0,"Nichts passiert"]]]]
# The shop an event is about, or -1.
static func shop_for(s,id):
	if !s.has("net"): return -1
	for p in s.net.places.size():
		var place=s.net.places[p]
		if place.kind and place.ready<=s.day and BRANCH[id][0] in [-1,p]: return p
	return -1

# Prices and rewards grow with the café, so a decision keeps its weight.
static func scale(s): return 1.+maxi(0,Progress.rank(s)-8)*.05
static func money(s,amount): return amount if amount<=0 else roundi(amount*scale(s))
# What an answer costs in this café.
static func price(s,id,k): return money(s,6 if id==DELAY and k==1 else LIST[id][4][k][1])
# Fixed amounts in the text grow as well.
static func effect(s,id,k):
	var text=LIST[id][4][k][2]
	for amount in [130,90,60,52,30,9]:
		if text.contains("%d €"%amount): text=text.replace("%d €"%amount,"§%d§"%amount)
	for amount in [130,90,60,52,30,9]: text=text.replace("§%d§"%amount,"%d €"%money(s,amount))
	return text

static func init(s):
	s.merge({"event":{},"event_next":FIRST_DAY,"event_last":-1,"event_log":[],"event_done":0,"buzz":[0,1.]})

static func active(s): return !s.get("event",{}).is_empty()
static func today(s): return active(s) and s.event.day==s.day
static func answer(s): return s.event.choice if s.event.choice>=0 else 2

# The effect of an event that is running right now, or -1.
static func running(s):
	return s.event.id if today(s) and s.event.stage==1 else -1

static func power_cut(s): return running(s)==POWER and answer(s)!=0

static func suits(s,id):
	if id==s.event_last: return false
	if BRANCH.has(id): return shop_for(s,id)>=0
	if id==CHECK: return s.sold>=20
	if id==GUEST: return s.ratings>=5
	if id==ABSENCE: return s.crew.size()>s.crew.count(0)
	# Seasons change weekly, summer is the second and winter the last one.
	var season=floori(s.day/7.)%4
	# No heat wave in the rain: the same forecast as in the calendar.
	if id==HEAT: return season==1 and posmod((s.day+1)*7+season,3)!=2
	if id==MARKET: return season==3
	if id==CONTEST: return Progress.rank(s)>=10
	if id==POACH: return s.get("rival",{}).get("on",0)!=0 and s.crew.count(1)>=2
	return true

# Called once when a new day starts.
static func morning(s):
	if active(s) and s.event.day<s.day: s.event={}
	if active(s) or s.day<s.event_next-1: return ""
	var choices=range(LIST.size()).filter(func(id): return suits(s,id))
	return announce(s,choices.pick_random(),s.day+1)

static func announce(s,id,day):
	s.event={"id":id,"day":day,"choice":-1,"stage":0}
	s.event_last=id
	s.event_next=day+PAUSE
	return "Morgen: "+LIST[id][0]

static func choose(g,s,k,actor):
	if actor!=1: return "Nur die Caféleitung"
	if !active(s) or k<0 or k>2: return "Kein offenes Ereignis"
	if s.event.stage>0: return "Dafür ist es zu spät"
	if s.event.choice>=0: return "Bereits entschieden"
	var option=LIST[s.event.id][4][k]
	var cost=price(s,s.event.id,k)
	if s.event.id==WORKS and k==1 and s.pantry[0]<10: return "10 Bohnen nötig"
	if s.money<cost: return "Noch %d € nötig"%(cost-s.money)
	if cost: g.biz.charge(s,cost)
	s.event.choice=k
	match [s.event.id,k]:
		[FAIR,1]: g.biz.add_stock(s,[8,8,8,0])
		[DELAY,1]: g.biz.add_stock(s,[3,3,0,0])
		[WORKS,1]:
			s.pantry[0]-=10
			g.biz.M.balance_stock(s)
		[DEFECT,0]: wear(s,0)
		[DEFECT,1]: wear(s,60)
	return option[0]+" · eingeplant"

static func wear(s,value):
	s.device_wear[0]=value
	s.wear=s.device_wear.max()

static func step(g,s):
	if !today(s) or s.event.stage==2: return
	var entry=LIST[s.event.id]
	if s.event.stage==0:
		if s.minute<entry[1]: return
		s.event.stage=1
		start(g,s)
	if s.event.id==ABSENCE and answer(s)==1 and s.minute>=720.: recover(s)
	var last=780 if s.event.id==WORKS and answer(s)==1 else entry[2]
	if s.event.stage==1 and s.minute>=last: finish(g,s)

static func start(g,s):
	var k=answer(s)
	if BRANCH.has(s.event.id):
		var p=shop_for(s,s.event.id)
		var result=BRANCH[s.event.id][1][k]
		s.event.stage=2
		if p<0:
			# The shop was sold in the meantime, so the plan costs nothing.
			g.biz.charge(s,-price(s,s.event.id,k))
			note(g,s,"Nichts passiert")
			return
		s.net.places[p].rep=clampi(s.net.places[p].rep+result[0],0,100)
		if result[1]: earn(s,money(s,result[1]))
		note(g,s,result[2]+("   ·   +%d €"%money(s,result[1]) if result[1] else ""))
		return
	match s.event.id:
		CHECK:
			if k==0:
				s.crumbs.clear()
				if s.has("wc_dirty"): s.wc_dirty.clear()
			var clean=0
			for part in District.factors(s):
				if part[0]=="Sauberkeit": clean=part[1]
			var allowed=-3 if k!=1 else -9
			if k==0 or clean>=allowed:
				s.buzz=[s.day+2,.9]
				note(g,s,"Bestanden · Siegel an der Tür, drei Tage mehr Gäste")
			else:
				g.biz.charge(s,money(s,45))
				note(g,s,"Mängel gefunden · %d € Bußgeld"%money(s,45))
			s.event.stage=2
		GUEST:
			if k==0: s.buzz=[s.day+1,.8]
			elif k==1:
				var good=s.ratings>0 and float(s.stars_total)/s.ratings>=4.
				s.buzz=[s.day+1,.88 if good else 1.12]
			note(g,s,["Begeisterter Beitrag · zwei Tage mehr Gäste","Netter Beitrag · mehr Gäste" if s.buzz[1]<1. else "Verhaltener Beitrag · weniger Gäste","Besuch abgesagt"][k])
			s.event.stage=2
		DEFECT:
			if k==2:
				wear(s,100)
				note(g,s,"Espressomaschine steht still · Wartung im Kassenbuch")
			else: note(g,s,"Espressomaschine läuft wieder rund")
			s.event.stage=2
		WATER:
			var cost=money(s,[0,30,60][k])
			if cost:
				cost=Duties.damage(s,cost)
				g.biz.charge(s,cost)
			note(g,s,"%d € Wasserschaden%s"%[cost," · Versicherung zahlt den Rest" if Duties.covered(s) else ""] if cost else "Rohr repariert, alles trocken")
			s.event.stage=2
		CONTEST:
			var points=roundi((s.shot[0][0]+s.shot[1][0])/2.) if s.has("shot") and s.shot[0].size() and s.shot[1].size() else 0
			points=maxi(points,roundi((Coffee.quality(s,0)+Coffee.quality(s,1))/2.))+[8,0,0][k]
			if k==2: note(g,s,"Die Jury kostet woanders")
			elif points>=70:
				earn(s,money(s,150))
				s.buzz=[s.day+2,.82]
				note(g,s,"Gewonnen mit %d Punkten · +%d € und drei Tage mehr Gäste"%[points,money(s,150)])
			else: note(g,s,"%d Punkte · Für den Sieg fehlen %d"%[points,70-points])
			s.event.stage=2
		POACH:
			var mood=0
			var people=0
			for i in 3:
				if s.crew[i]:
					mood+=s.morale[i]
					people+=1
			var stays=k==0 or (k==1 and people>0 and mood>=70*people)
			for i in 4: s.morale[i]=clampi(s.morale[i]+(15 if k==0 else (5 if stays else -25)),10,100)
			note(g,s,"Dein Team hält zu dir" if stays else "Das Team überlegt noch · schlechte Stimmung")
			s.event.stage=2
		ABSENCE:
			var who=s.crew.find(1)
			if k==1:
				for i in s.morale.size(): s.morale[i]=mini(100,s.morale[i]+10)
			if k!=0 and who>=0:
				s.sick=who
				s.event.who=who
			g.message("Halsweh im Team · "+("Aushilfe ist da" if k==0 else "eine Stelle ist unbesetzt"))
		_: g.message(LIST[s.event.id][0]+" · bis %02d:%02d Uhr"%[LIST[s.event.id][2]/60,LIST[s.event.id][2]%60])

static func finish(g,s):
	s.event.stage=2
	var k=answer(s)
	match s.event.id:
		POWER: note(g,s,"Strom ist wieder da")
		DELAY: note(g,s,"Die Baustelle ist geräumt")
		HEAT: note(g,s,"Es kühlt ab")
		COACH: note(g,s,"Der Reisebus fährt weiter")
		WORKS: note(g,s,"Der Gehweg ist wieder frei")
		ABSENCE:
			recover(s)
			note(g,s,"Alle sind wieder gesund")
		FAIR,MARKET:
			var sold=take(g,s,[10,12][int(s.event.id==MARKET)]) if k==0 else 0
			var each=money(s,9)
			earn(s,sold*each)
			note(g,s,"Stand abgebaut · %d Speisen, +%d €"%[sold,sold*each] if k==0 else "Die Straße leert sich")
		FILM:
			if k==0 and ready(g,s)>=6:
				take(g,s,6)
				earn(s,money(s,90))
				note(g,s,"Filmteam beliefert · +%d €"%money(s,90))
			elif k==0: note(g,s,"Zu wenig fertig · Das Team bestellt woanders")
			else:
				if k==1: s.buzz=[s.day+2,.85]
				note(g,s,"Drehschluss"+(" · Autogramme sprechen sich herum" if k==1 else ""))
		WEDDING:
			if k==2: note(g,s,"Hochzeit feiert woanders")
			else:
				var need=[8,4][k]
				if ready(g,s)>=need:
					take(g,s,need)
					earn(s,money(s,[130,52][k]))
					note(g,s,"Hochzeit beliefert · +%d €"%money(s,[130,52][k]))
				elif k==0:
					g.biz.charge(s,money(s,30))
					note(g,s,"Zu wenig fertig · %d € Vertragsstrafe"%money(s,30))
				else: note(g,s,"Zu wenig fertig · Brautpaar kauft im Markt")

# Food on the shelves that nobody holds and no guest has ordered.
static func spare(g,s,id):
	return maxi(0,s.stock[id]-s.counter_goods.count(id)-s.hands.values().count(id)-int(g.wanted()==id))

static func foods(): return [2,3,4,5,6,7,8,9,14,15]

static func ready(g,s):
	var total=0
	for id in foods(): total+=spare(g,s,id)
	return total

static func take(g,s,amount):
	var left=amount
	for id in foods():
		var used=mini(left,spare(g,s,id))
		s.stock[id]-=used
		s.selects[id]=mini(s.selects[id],s.stock[id])
		left-=used
	return amount-left

static func earn(s,amount):
	s.money+=amount
	s.sales+=amount
	s.card+=amount

static func note(g,s,text):
	s.event_done+=1
	s.event_log.push_front([s.day,s.event.id,text])
	s.event_log=s.event_log.slice(0,5)
	g.message(LIST[s.event.id][0]+" · "+text)

# Close of business: nothing may stay half open overnight.
static func close(g,s):
	if !today(s) or s.event.stage==2: return
	if s.event.stage==0:
		s.event.stage=1
		start(g,s)
	if s.event.stage==1: finish(g,s)

# Below one means shorter gaps between guests.
static func demand(s):
	var factor=1.
	match running(s):
		FAIR: factor*=.74
		HEAT: factor*=[.8,.7,1.15][answer(s)]
		MARKET: factor*=[.85,.68,.85][answer(s)]
		COACH: factor*=[.6,.68,.85][answer(s)]
		WORKS: factor*=[1.05,1.3,1.45][answer(s)]
	if s.has("buzz") and s.buzz[0]>=s.day: factor*=s.buzz[1]
	return factor

static func patience(s):
	if running(s)==HEAT and answer(s)!=0: return .7
	if running(s)==COACH and answer(s)==1: return .75
	return 1.5 if running(s)==POWER and answer(s)==1 else 1.

static func recover(s):
	if s.event.get("who",-1)==s.sick: s.sick=-1
	s.event.who=-1
static func delivery(s): return 3. if today(s) and s.event.id==DELAY and s.event.stage<2 and answer(s)!=0 else 1.
