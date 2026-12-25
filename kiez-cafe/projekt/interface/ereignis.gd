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
		u.box(94,247,1250,215,u.INK,14)
		u.txt("Ruhige Tage",130,281,900,54,32,u.PAPER)
		var left=maxi(1,s.event_next-1-s.day)
		u.txt("Gerade steht nichts an. Frühestens in %s gibt es Neuigkeiten."%("einem Tag" if left==1 else "%d Tagen"%left),130,347,1150,40,20,u.MINT)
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
			u.txt(option[2],x+18,433,350,44,16,u.SOFT if !chosen else u.INK,0,true)
			if open:
				var price=6 if s.event.id==E.DELAY and k==1 else option[1]
				u.btn("Wählen · %d €"%price if price else "Wählen",x+18,482,348,38,g.send.bind(E.ORDER+k),u.GREEN,17,!g.can_manage(1) or s.money<price)
			elif chosen: u.txt("Deine Entscheidung",x+18,484,348,34,17,u.INK)
	u.txt("Zuletzt",100,562,600,34,21)
	if s.event_log.is_empty(): u.txt("Noch keine Ereignisse.",100,600,900,32,17,u.SOFT)
	for i in mini(3,s.event_log.size()):
		var line=s.event_log[i]
		u.box(94,601+i*39,1250,34,u.PAPER,7)
		u.txt("Tag %d"%line[0],112,601+i*39,90,34,16,u.SOFT)
		u.txt(E.LIST[line[1]][0]+"   ·   "+line[2],205,601+i*39,1120,34,16)

# Small reminder below the order card. Only while something is due.
static func hud(u):
	var s=u.g.state
	if s.get("event",{}).is_empty() or s.event.stage==2 or u.g.lesson.active: return
	var E=rules(u.g)
	if E==null: return
	var entry=E.LIST[s.event.id]
	var open=s.event.choice<0 and s.event.stage==0
	# A running delivery already uses the first line below the order card.
	var y=186 if s.shipment>=0 else 134
	u.draw_style_box(u.style("233a31ea",8),Rect2(25,y,373,58))
	u.draw_rect(Rect2(25,y+8,4,42),Color(u.GOLD if open else u.MINT))
	u.tag(48,y+3,340,28,when(s)+"   ·   "+entry[0],u.PAPER,17)
	u.tag(48,y+29,340,24,"Entscheidung offen   ·   Cafébüro, Heute" if open else entry[4][maxi(0,s.event.choice) if s.event.choice>=0 else 2][0],u.GOLD if open else u.MINT,15)
