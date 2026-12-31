extends RefCounted

var active=false
var launch=false
var seen=false
var stage=-1

func begin(g,new_slot=false):
	active=true
	launch=new_slot
	stage=-1
	g.screens.cart.fill(0)
	g.screens.aisle=0
	g.start(false)
	g.state.arrive=5.
	g.state.requested=0
	g.timer=0
	g.menu("intro")

func finish(g):
	seen=true
	g.destination=-1
	g.timer=0
	g.screens.cart.fill(0)
	g.screens.aisle=0
	if launch:
		active=false
		g.start(false)
		starter(g)
	else:
		g.leave()
		g.choose_slot(false)

func starter(g):
	if !g.host or !g.playing or !g.state.extra.is_empty(): return
	g.state.extra.append([9,null,0,-1])
	g.build.sync_extra(g,true)
	g.save()
	g.message("B → Tab → Startregal aufstellen · Mit R drehen.")

func step(g):
	var s=g.state
	var next=0
	if s.delivery_count>0: next=5
	elif s.carrier: next=4
	elif s.shipment>=0: next=3
	elif s.sold>0: next=2
	elif s.stock[0]>0: next=1
	if next==stage: return
	stage=next
	if stage==5:
		g.timer=0
		g.menu("graduation")
	elif stage==3:
		g.resume()
		g.destination=12
	elif stage==4: g.destination=14
	elif stage==2:
		g.destination=-1
		s.arrive=s.time+86400.

func dialog(ui,done):
	var g=ui.g
	ui.box(330,120,780,570,"fcf9f1",12)
	ui.box(330,120,780,8,ui.GOLD,4)
	ui.txt("KIEZKAFFEE    /    PROBESCHICHT",386,164,580,29,16,ui.GREEN)
	ui.txt("Schicht geschafft!" if done else "Dein erster Espresso",384,205,690,72,48)
	var rows=[
		["Maschine bedienen","Mit %s laufen und mit der Maus umsehen."%g.controls.directions()],
		["Einen Testgast bedienen","Mit E oder Linksklick Geräte und Kasse benutzen."],
		["Nachschub holen","Im Büro bestellen und die Lieferung ins Lager bringen."]]
	if done:
		rows=[["Verkauf","Du hast %d € eingenommen."%g.state.sales],["Lager","Deine Bestellung ist eingeräumt. M öffnet das Büro."],["Dein Startregal","B → Tab → Startregal aufstellen. R dreht, E stellt es ab."] if launch else ["Dein nächstes Ziel","Sammle XP und öffne die Tafel mit L."]]
	for i in 3:
		var y=298+i*73
		ui.txt("0%d"%(i+1),388,y,55,33,19,ui.GREEN)
		ui.txt(rows[i][0],445,y,610,31,21)
		ui.txt(rows[i][1],445,y+29,625,30,17,ui.SOFT)
	ui.txt("Mit G fegen oder saugen. Im Personalbüro hilft Jule bei Boden und Tischen." if done else "Die Übung hat keinen Einfluss auf dein Guthaben oder deine Spielstände.",386,524,680,39,17,ui.SOFT)
	if done:
		ui.btn("Café eröffnen" if launch else "Café auswählen",386,586,667,61,finish.bind(g))
	else:
		ui.btn("Probeschicht starten",386,586,393,61,g.resume)
		ui.btn("Überspringen",793,586,260,61,finish.bind(g),"e2ebe3")

static func cup(g):
	# The finished espresso waits below the machine or on the counter.
	var desk=g.pass_desk
	if g.state.on_tray[0] and g.on_work_side(g.pos): return Vector3(g.FRONT[0].x,1.46,-4.186)
	return desk.shelf(0)+desk.offset(g)+Vector3.UP*.28

func hud(ui):
	var g=ui.g
	var s=g.state
	var steps=[
		["Espresso zubereiten","Schau zur Maschine links hinten.","Drücke E und wähle 1 × Espresso."],
		["Espresso nehmen","Schau auf die fertige Tasse","und nimm sie mit E."],
		["Bohnen bestellen","Öffne mit M das Büro. Wähle Einkauf,","dann + bei Hausröstung und Bestellen."],
		["Paket abholen","Folge dem Weg vor die Eingangstür.","Nimm das Paket mit E auf."],
		["Lieferung einräumen","Geh rechts hinter der Theke ins Lager.","Drücke am Wareneingang E."]]
	var row=steps[clampi(stage,0,4)]
	if stage==0 and s.jobs[0]>0: row=["Espresso läuft","Tippe im grünen Bereich nochmals E","für einen Qualitätsbonus."]
	if stage==1 and s.time<s.arrive: row=["Dein Testgast kommt","Warte kurz an der Kasse.","Der Espresso ist schon fertig."]
	elif stage==1 and s.hands.has(1): row=["Espresso servieren","Dreh dich zum Gast und stell die Tasse","mit E auf der Theke ab."]
	elif stage==1 and g.pass_desk.ready(g): row=["Kassieren","Schau auf die Kasse und drücke E.","Espresso antippen, dann Bar oder Karte."]
	if stage==3 and s.time<s.arrival: row[2]="Lieferung in %d Sekunden."%ceili(s.arrival-s.time)
	if stage in [0,1,3,4]:
		var station=[0,3,-1,12,13][stage]
		var point=g.POINTS[station]
		var marker=Vector3(point.x,1.93 if station!=12 else 1.05,point.y)
		if stage==1 and s.time>=s.arrive and !s.hands.has(1) and !g.pass_desk.ready(g): marker=cup(g)
		if g.pos.distance_to(Vector2(marker.x,marker.z))<3.3 and !g.cam.is_position_behind(marker):
			var pixel=g.cam.unproject_position(marker)-g.ui.offset
			if Rect2(24,128,1392,491).has_point(pixel):
				ui.draw_circle(pixel,13,Color("152732df"))
				ui.draw_arc(pixel,10,0,TAU,32,Color(ui.GOLD),2.5,true)
				ui.draw_circle(pixel,4,Color(ui.GOLD))
	var look=ui.look
	look.glass(Rect2(24,136,372,186),20)
	look.put("PROBESCHICHT     %d / 5"%(stage+1),46,168,15,look.GOLD)
	look.put("F1   Überspringen",374,168,14,look.MUTED,0.,2)
	look.put(row[0],46,205,23,look.PAPER,328)
	for i in 2: look.put(g.controls.named(tr(row[i+1])),46,238+i*26,17,look.MUTED.lightened(.4),328)
	for i in 5: look.fill(Rect2(46+i*67,292,60,6),look.GOLD if i<=stage else Color(1.,1.,1.,.16),3)
