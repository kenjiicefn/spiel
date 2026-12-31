extends RefCounted
# One announced event at a time. It is known a day ahead, runs within fixed
# hours and offers three answers. The last one costs nothing and is the default.
const District=preload("res://spielsystem/viertel.gd")

const ORDER=406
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
const Duties=preload("res://spielsystem/abgaben.gd")
# Title, first minute, last minute, sign of things to come, answers [label, price, effect].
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
		["Nur zuschauen",0,"Keine Folgen"]]]]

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
	if id==CHECK: return s.sold>=20
	if id==GUEST: return s.ratings>=5
	if id==ABSENCE: return s.crew.size()>s.crew.count(0)
	# Seasons change weekly, summer is the second and winter the last one.
	var season=floori(s.day/7.)%4
	# No heat wave in the rain: the same forecast as in the calendar.
	if id==HEAT: return season==1 and posmod((s.day+1)*7+season,3)!=2
	if id==MARKET: return season==3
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
	var price=option[1]
	if s.event.id==DELAY and k==1: price=6
	if s.money<price: return "Noch %d € nötig"%(price-s.money)
	if price: g.biz.charge(s,price)
	s.event.choice=k
	match [s.event.id,k]:
		[FAIR,1]: g.biz.add_stock(s,[8,8,8,0])
		[DELAY,1]: g.biz.add_stock(s,[3,3,0,0])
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
	if s.event.stage==1 and s.minute>=entry[2]: finish(g,s)

static func start(g,s):
	var k=answer(s)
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
				g.biz.charge(s,45)
				note(g,s,"Mängel gefunden · 45 € Bußgeld")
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
			var cost=[0,30,60][k]
			if cost:
				cost=Duties.damage(s,cost)
				g.biz.charge(s,cost)
			note(g,s,"%d € Wasserschaden%s"%[cost," · Versicherung zahlt den Rest" if Duties.covered(s) else ""] if cost else "Rohr repariert, alles trocken")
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
		ABSENCE:
			recover(s)
			note(g,s,"Alle sind wieder gesund")
		FAIR,MARKET:
			var sold=take(g,s,[10,12][int(s.event.id==MARKET)]) if k==0 else 0
			earn(s,sold*9)
			note(g,s,"Stand abgebaut · %d Speisen, +%d €"%[sold,sold*9] if k==0 else "Die Straße leert sich")
		FILM:
			if k==0 and ready(g,s)>=6:
				take(g,s,6)
				earn(s,90)
				note(g,s,"Filmteam beliefert · +90 €")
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
					earn(s,[130,52][k])
					note(g,s,"Hochzeit beliefert · +%d €"%[130,52][k])
				elif k==0:
					g.biz.charge(s,30)
					note(g,s,"Zu wenig fertig · 30 € Vertragsstrafe")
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
	if s.has("buzz") and s.buzz[0]>=s.day: factor*=s.buzz[1]
	return factor

static func patience(s):
	if running(s)==HEAT and answer(s)!=0: return .7
	return 1.5 if running(s)==POWER and answer(s)==1 else 1.

static func recover(s):
	if s.event.get("who",-1)==s.sick: s.sick=-1
	s.event.who=-1
static func delivery(s): return 3. if today(s) and s.event.id==DELAY and s.event.stage<2 and answer(s)!=0 else 1.
