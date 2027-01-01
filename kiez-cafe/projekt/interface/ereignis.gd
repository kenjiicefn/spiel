extends RefCounted
# Announced events and their three answers. All rules live in spielsystem/ereignisse.gd.

static func rules(g): return g.biz.M.get_script_constant_map().get("Events")

static func clock(minute): return "%02d:%02d"%[int(minute)/60,int(minute)%60]

static func when(s):
	if s.event.day>s.day: return "MORGEN"
	return ["HEUTE","LÄUFT GERADE","ERLEDIGT"][s.event.stage]

static func page(u):
	var g=u.g
	var s=g.state
	var E=rules(g)
	u.header("Ereignisse","Du erfährst einen Tag vorher, was im Kiez ansteht, und entscheidest, wie das Café reagiert.")
	if s.event.is_empty():
		u.box(94,247,1250,112,u.INK,14)
		u.txt("Ruhige Tage",126,256,900,48,31,u.PAPER)
		var left=maxi(1,s.event_next-1-s.day)
		u.txt("Gerade steht nichts an. Frühestens in %s gibt es Neuigkeiten."%("einem Tag" if left==1 else "%d Tagen"%left),126,306,1150,36,19,u.MINT)
		prepared(u,E)
	else:
		var entry=E.LIST[s.event.id]
		var open=s.event.choice<0 and s.event.stage==0
		u.box(94,247,1250,300,u.INK,14)
		u.txt("%s   ·   %s bis %s Uhr"%[when(s),clock(entry[1]),clock(entry[2])],126,264,1100,30,17,u.GOLD)
		u.txt(entry[0],126,295,1100,48,31,u.PAPER)
		u.txt(entry[3],126,344,1180,36,19,u.MINT)
		for k in 3:
			var option=entry[4][k]
			var x=126+k*400
			var chosen=s.event.choice==k or (s.event.stage>0 and s.event.choice<0 and k==2)
			u.box(x,392,384,137,u.GOLD if chosen else u.PAPER,10)
			u.txt(option[0],x+18,399,350,34,20)
			u.txt(E.effect(s,s.event.id,k) if E.has_method("effect") else option[2],x+18,433,350,44,16,u.SOFT if !chosen else u.INK,0,true)
			if open:
				var price=E.price(s,s.event.id,k) if E.has_method("price") else option[1]
				u.btn("Wählen · %d €"%price if price else "Wählen",x+18,482,348,38,g.send.bind(E.ORDER+k),u.GREEN,17,!g.can_manage(1) or s.money<price)
			elif chosen: u.txt("Deine Entscheidung",x+18,484,348,34,17,u.INK)
	u.txt("Zuletzt",100,562,600,34,21)
	if s.event_log.is_empty(): u.txt("Noch keine Ereignisse.",100,600,900,32,17,u.SOFT)
	for i in mini(3,s.event_log.size()):
		var line=s.event_log[i]
		u.box(94,601+i*39,1250,34,u.PAPER,7)
		u.txt("Tag %d"%line[0],112,601+i*39,90,34,16,u.SOFT)
		u.txt(E.LIST[line[1]][0]+"   ·   "+line[2],205,601+i*39,1120,34,16)

# The time until the next event is for getting ready, so the page says how.
static func checks(g,E):
	var s=g.state
	var clean=0
	for part in E.District.factors(s):
		if part[0]=="Sauberkeit": clean=part[1]
	var food=E.ready(g,s)
	return [
		["Sauberkeit",clean>=0,"Das Amt findet nichts" if clean>=0 else "Krümel, Tische und WCs kosten bei einer Kontrolle","machines"],
		["Fertige Speisen",food>=4,"%d auf der Theke, für Hochzeit und Straßenfest"%food,"recipes"],
		["Versicherung",E.Duties.covered(s),"Wasserschäden kosten höchstens 10 €" if E.Duties.covered(s) else "Ohne Schutz zahlst du einen Wasserschaden ganz","abgaben"],
		["Rücklage",s.money>=E.money(s,150),"Du hast %d € für eine gute Antwort"%s.money if s.money>=E.money(s,150) else "Lege %d € für eine gute Antwort zurück"%E.money(s,150),"finance"]]

static func prepared(u,E):
	u.txt("So gut bist du vorbereitet",100,371,700,34,21)
	var list=checks(u.g,E)
	for i in 4:
		var x=94+i*316
		u.box(x,411,302,139,u.PAPER,14)
		u.txt(list[i][0],x+18,418,180,36,19)
		u.txt("Bereit" if list[i][1] else "Offen",x+190,418,94,36,17,u.GREEN if list[i][1] else "b8752b",2)
		u.txt(list[i][2],x+18,454,266,44,15,u.SOFT,0,true)
		u.btn("Ansehen",x+18,504,266,36,u.g.menu.bind(list[i][3]),"e2ebe3",16)

# Small reminder below the order card. Only while something is due.
static func hud(u,y):
	var s=u.g.state
	if s.get("event",{}).is_empty() or s.event.stage==2 or u.g.lesson.active: return
	var E=rules(u.g)
	if E==null: return
	var entry=E.LIST[s.event.id]
	var open=s.event.choice<0 and s.event.stage==0
	u.look.strip(y,when(s)+"   ·   "+entry[0],"Entscheidung offen   ·   Cafébüro, Heute" if open else entry[4][maxi(0,s.event.choice) if s.event.choice>=0 else 2][0],u.look.GOLD if open else u.look.MINT)
