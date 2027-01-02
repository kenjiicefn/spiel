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
	# The trial shift takes place in the shop just bought, old wallpaper and all.
	var old=g.state.get("reno",[]).duplicate() if new_slot else []
	g.start(false)
	if !old.is_empty(): g.state.reno=old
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
	ui.box(210,104,1020,602,ui.PAPER,22)
	ui.txt("Schicht geschafft!" if done else "Deine erste Schicht",254,132,930,66,44,ui.INK)
	ui.txt("Mit G fegen oder saugen. Im Personalbüro hilft Jule bei Boden und Tischen." if done else "Nur zum Üben: Dein Guthaben und deine Spielstände bleiben, wie sie sind.",254,198,930,34,19,ui.SOFT)
	var rows=[
		["Espresso machen","Mit %s laufen, mit der Maus umsehen und mit E die Maschine bedienen."%g.controls.directions()],
		["Den Gast bedienen","Tasse nehmen und an der Kasse übergeben, mit E oder Linksklick."],
		["Nachschub holen","Im Büro bestellen und die Lieferung ins Lager bringen."]]
	if done:
		rows=[["Verkauf","Du hast %d € eingenommen."%g.state.sales],["Lager","Deine Bestellung ist eingeräumt. M öffnet das Büro."],["Dein Startregal","B → Tab → Startregal aufstellen. R dreht, E stellt es ab."] if launch else ["Dein nächstes Ziel","Sammle XP und öffne die Tafel mit L."]]
	for i in 3:
		var x=254+i*316
		ui.box(x,252,300,186,["22483f","d9a441","b4553a"][i],16)
		if i==0: ui.Preview.dish(ui,0,x+60,255,180)
		elif i==1 and !done: ui.Preview.face(ui,5,x+57,252,186)
		elif i==2 and done: ui.Preview.fitting(ui,9,x+60,255,180)
		else: ui.Preview.stock(ui,0,x+60,255,180)
		ui.txt(rows[i][0],x+2,452,296,34,24,ui.INK)
		var note=ui.txt(rows[i][1],x+2,490,292,84,18,ui.SOFT,0,true)
		note.vertical_alignment=VERTICAL_ALIGNMENT_TOP
	if done:
		ui.btn("Café eröffnen" if launch else "Café auswählen",254,606,932,64,finish.bind(g),ui.GREEN,23)
	else:
		ui.btn("Probeschicht starten",254,606,632,64,g.resume,ui.GREEN,23)
		ui.btn("Überspringen",902,606,284,64,finish.bind(g),"e2ebe3",20)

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
	look.put("Probeschicht   ·   %d von 5"%(stage+1),46,168,15,look.GOLD)
	look.put("F1   Überspringen",374,168,14,look.MUTED,0.,2)
	look.put(row[0],46,205,23,look.PAPER,328)
	for i in 2: look.put(g.controls.named(tr(row[i+1])),46,238+i*26,17,look.MUTED.lightened(.4),328)
	for i in 5: look.fill(Rect2(46+i*67,292,60,6),look.GOLD if i<=stage else Color(1.,1.,1.,.16),3)
