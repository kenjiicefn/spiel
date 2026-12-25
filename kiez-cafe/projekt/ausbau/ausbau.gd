extends RefCounted

const P=preload("res://ausbau/progress.gd")
const MACHINES=[
	["Steinbackofen",3,120,"Landbrot","Käsebrot"],
	["Waffeleisen",5,195,"Butterwaffel","Mokkawaffel"],
	["Eismaschine",8,360,"Milcheis","Espresso-Eis"],
	["Teigwalze",12,540,"Baguette","Käsestange"],
	["Milchmixer",16,720,"Milchshake","Frappé"],
	["Paninipresse",22,990,"Panino","Doppelpanino"]]
const PROJECTS=[
	["Regallager",3,150,"Anbau hinter dem Wareneingang · +2 pro gelieferter Zutat"],
	["Galerie",9,650,"Treppe im Nebenraum · Obergeschoss und +2 € pro Gast"],
	["Mehlvorrat",11,350,"Jede Lieferung mit Teig bringt 6 Portionen mehr"],
	["Schnellprogramme",19,890,"Neue Maschinen arbeiten 30 % schneller"],
	["Feinkost",28,1500,"+3 € je Produkt aus dem Maschinenpark"],
	["Meisterbetrieb",40,2600,"Zwei weitere Portionen pro neuer Produktion"]]
const RECIPES=["Teig","Teig + Käse","Teig + Milch","Teig + Bohnen","Milch","Milch + Bohnen","Teig","Teig + Käse","Milch","Milch + Bohnen","Teig + Käse","Teig + Milch + Käse"]
const SITES=[Vector2(6.75,-3.96),Vector2(8.35,-3.96),Vector2(9.95,-3.96),Vector2(6.75,-1.7),Vector2(8.35,-1.7),Vector2(9.95,-1.7)]
# Socket per device in a newly opened rear kitchen.
const ZONES=[1,2,3,0,4,5]
const OLD_MOVE=Vector2(3.6,-6.5)
const COMPACT=Vector2(-12,-6.5)
const MOVE=Vector2(-13.6,-10)
const COST=950
const MIN_RANK=14

# Keep the six sockets in the original plan, with more room between rows.
static func rear_site(p):
	return p+MOVE+Vector2(0,1.4 if p.y> -2.8 else 0.)

static func plan_site(p):
	var local=p-MOVE
	if local.y> -2.8: local.y-=1.4
	return local

static func can_move(s):
	return s.level and !s.get("rear_kitchen",false) and P.rank(s)>=MIN_RANK and s.money>=COST and valid_sites(s.sites)

static func move_kitchen(g):
	if !g.host:
		g.team_upgrade("kitchen")
		return
	var s=g.state
	if !g.host or !can_move(s): return
	g.biz.charge(s,COST)
	install_kitchen(s)
	g.city.wing.refresh(s)
	g.save()
	g.screens.refresh()
	g.message("Hinterküche eröffnet · Tür hinten links hinter der Theke")

static func install_kitchen(s):
	if s.get("rear_kitchen",false): return
	var moved=s.sites.duplicate()
	# An untouched front kitchen is set up along the workflow. Dough, oven and
	# waffles at the wall, cold drinks and grill next to the counter.
	if moved==SITES: moved=ZONES.map(func(slot): return SITES[slot])
	for i in moved.size(): moved[i]=rear_site(moved[i])
	s.sites=moved
	s.rear_kitchen=true

const Stairs=preload("res://ausbau/treppe.gd")
const HEIGHT=4.6
const OFFSET=Vector2(100,0)
const LOFT=Rect2(94.45,-4.42,16.98,9.95)

static func world(p):
	if p.x>300: return Vector3(p.x-300,4.12 if p.y<0 else 3.65,p.y)
	if p.x>16.32 and p.x<17.88 and p.y< -20.42: return Vector3(p.x,4.12*clampf((-p.y-20.42)/7.28,0.,1.),p.y)
	if p.y>=25 and p.y<=32 and (absf(p.x-8.1)<.985 or absf(p.x-32.9)<.985):
		return Vector3(p.x,3.65*(p.y-25.)/7.,p.y)
	if p.x< -180: return preload("res://ausbau/keller.gd").world(p)
	if p.x< -90: return Vector3(p.x+100,-5,p.y)
	# A second coordinate range keeps both floors distinct in saves and LAN poses.
	if Stairs.inside(p): return Vector3(Stairs.local_x(p),Stairs.height(p),p.y)
	if p.x>90: return Vector3(p.x-OFFSET.x,HEIGHT,p.y)
	return Vector3(p.x,0,p.y)

static func prepare(s):
	s.merge({"rear_kitchen":false,"sites":SITES.duplicate(),"machines":[false,false,false,false,false,false],"projects":[false,false,false,false,false,false],"mastery":0})
	# Move saved connections as a group, including custom layouts and active jobs.
	if s.rear_kitchen:
		for shift in [OLD_MOVE,COMPACT]:
			if valid_sites(s.sites,shift):
				for i in s.sites.size(): s.sites[i]=rear_site(s.sites[i]-shift)
				break
	for field in ["stock","jobs","selects","lengths","precision","attempt"]:
		while s[field].size()<20: s[field].append(false if field in ["precision","attempt"] else 0)
	while s.special_sales.size()<16: s.special_sales.append(0)

static func purchase(g,id):
	if !g.host:
		g.team_upgrade("project",id)
		return
	var s=g.state
	var machine=id<6
	var index=id%6
	var data=MACHINES[index] if machine else PROJECTS[index]
	var owned=s.machines if machine else s.projects
	if !g.host or owned[index] or (machine and stored(s,index)): return
	if (machine or index==1) and !s.level:
		g.message("Zuerst den Nebenraum im Ausbau kaufen")
		return
	if P.rank(s)<data[1] or s.money<data[2]:
		g.message("Benötigt Level %d und %d €"%[data[1],data[2]])
		return
	g.biz.charge(s,data[2])
	owned[index]=true
	g.save()
	g.screens.refresh()
	g.message(data[0]+" eingerichtet")

static func specialize(g):
	if !g.host:
		g.team_upgrade("master")
		return
	var s=g.state
	if !g.host or s.mastery>=25 or P.rank(s)<51+s.mastery or P.points(s)<1: return
	s.mastery+=1
	g.save()
	g.screens.refresh()

static func station(s,i):
	return s.machines[int((i-8)/2)]

static func allowed_up(p):
	return LOFT.has_point(p)

static func page(ui,devices):
	var g=ui.g
	var s=g.state
	ui.box(56,42,1328,715,ui.BG,25)
	ui.txt("Maschinenpark" if devices else "Immobilien & Technik",92,68,580,59,34)
	ui.txt("Level %d    /    %d €"%[P.rank(s),s.money],640,74,308,43,22,ui.GREEN,2)
	preload("res://ausbau/reinigung.gd").button(ui)
	ui.tab("Ausbau",1170,70,166,49,"expand",ui.INK)
	ui.tab("Maschinen",92,141,230,51,"machines",ui.GREEN if devices else ui.INK)
	ui.tab("Gebäude",336,141,220,51,"estate",ui.INK if devices else ui.GREEN)
	ui.btn("Meisterrang %d/25  ·  +1 € je 5 Ränge"%s.mastery,770,141,566,51,specialize.bind(g),ui.GOLD,18,!g.can_manage(4) or P.rank(s)<51+s.mastery or s.mastery>=25 or P.points(s)<1)
	var caption="Hinterküche  ·  950 €"
	if s.get("rear_kitchen",false): caption="Hinterküche aktiv"
	elif !s.level: caption="Küche · Nebenraum nötig"
	elif P.rank(s)<MIN_RANK: caption="Küche · ab Level 14"
	ui.btn(caption,566,141,196,51,move_kitchen.bind(g),ui.GREEN,14,!g.can_manage(4) or !can_move(s))
	for i in 6:
		var data=MACHINES[i] if devices else PROJECTS[i]
		var owned=s.machines[i] if devices else s.projects[i]
		var x=92+(i%3)*419
		var y=212+int(i/3)*249
		ui.box(x,y,403,233,ui.PAPER)
		ui.txt(data[0],x+20,y+12,360,46,24)
		ui.txt(data[3]+"   /   "+data[4] if devices else data[3],x+20,y+60,366,68,18,ui.SOFT,0,true)
		var room=(devices or i==1) and !s.level
		ui.txt("Nebenraum nötig" if room else "Ab Level %d"%data[1],x+20,y+128,360,33,17,ui.GREEN)
		if owned and devices:
			ui.btn("Stellplatz ändern",x+20,y+167,363,49,choose_site.bind(g,i),ui.GREEN,19,!g.can_manage(4))
			continue
		ui.btn("In Betrieb" if owned else "Kaufen    ·    %d €"%data[2],x+20,y+167,363,49,purchase.bind(g,i if devices else 6+i),ui.GREEN,19,owned or room or !g.can_manage(4) or P.rank(s)<data[1] or s.money<data[2])

static func recipes(ui):
	var g=ui.g
	var k=g.target-50
	ui.box(380,153,680,504,ui.BG,20)
	ui.txt(MACHINES[k][0],422,189,586,55,33)
	for j in 2:
		var id=8+2*k+j
		var y=269+j*136
		ui.btn("",419,y,600,119,ui.cook.bind(id+192),ui.INK)
		ui.txt(g.FOOD[id],443,y+12,379,48,25,ui.GOLD)
		ui.txt("%d €"%g.biz.income(g.state,id),831,y+12,154,48,24,ui.MINT,2)
		ui.txt("%s   ·   %d fertig"%[RECIPES[id-8],g.state.stock[id]],444,y+59,555,39,19,ui.PAPER)
	ui.btn("Zurück",419,560,600,56,g.resume)

# Reserve the six connections even before purchase so a later unlock fits.
static func valid_sites(sites,shift=Vector2.ZERO):
	for i in 6:
		var p=sites[i]-shift
		if p.x<6.65 or p.x>10.0 or p.y< -4.08 or p.y> -1.6: return false
		for j in i:
			var d=(sites[i]-sites[j]).abs()
			if d.x<1.46 and d.y<1.98: return false
	return true

static func relocate(g,i,point):
	if !g.host:
		if g.can_manage(8): g.request_build.rpc_id(1,"machine",i,point,0,0,-1)
		return false
	var s=g.state
	if !g.host or !s.machines[i]: return false
	var proposed=s.sites.duplicate()
	for j in 6:
		if i!=j and point.distance_to(s.sites[j])<.56:
			proposed[j]=s.sites[i]
			point=s.sites[j]
			break
	proposed[i]=point
	if !valid_sites(proposed.map(plan_site) if s.rear_kitchen else proposed): return false
	for j in 6:
		if proposed[j]==s.sites[j] or !s.machines[j]: continue
		if s.jobs[8+2*j]>0 or s.jobs[9+2*j]>0: return false
		for player in g.poses.values()+[[g.pos]]:
			var d=(player[0]-proposed[j]).abs()
			if d.x<.9 and d.y<.68: return false
	s.sites=proposed
	g.city.wing.refresh(s)
	g.save()
	return true

static func choose_site(g,i):
	g.screens.selected_machine=i
	g.screens.site_message=""
	g.menu("stellplan")

static func on_map(event,ui):
	if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
		var point=(event.position/142.+Vector2(5.85,-4.75)).snapped(Vector2.ONE*.05)
		var ok=relocate(ui.g,ui.selected_machine,rear_site(point) if ui.g.state.rear_kitchen else point)
		ui.site_message="Prüfung beim Host" if !ui.g.host else "Stellplatz gespeichert" if ok else "Platz blockiert oder Maschine läuft"
		ui.refresh()

static func positions(ui):
	var s=ui.g.state
	ui.box(56,42,1328,715,ui.BG,25)
	ui.txt("Stellplan   /   Hinterküche" if s.get("rear_kitchen",false) else "Stellplan   /   Nebenraum",95,68,790,58,34)
	ui.tab("Maschinenpark",1080,72,252,49,"machines",ui.INK)
	var map=ui.box(94,159,716,552,"d6dfd6")
	map.mouse_filter=Control.MOUSE_FILTER_STOP
	map.gui_input.connect(on_map.bind(ui))
	for j in 6:
		var p=((plan_site(s.sites[j]) if s.rear_kitchen else s.sites[j])-Vector2(5.85,-4.75))*142.+map.position
		var selected=j==ui.selected_machine
		var tone=ui.GOLD if selected else (ui.GREEN if s.machines[j] else ui.PAPER)
		ui.box(p.x-98,p.y-65,196,130,tone)
		ui.txt(MACHINES[j][0],p.x-98,p.y-38,196,43,17,ui.INK if selected or !s.machines[j] else ui.PAPER,1)
		ui.txt("Reserviert" if !s.machines[j] else "▼ Bedienseite",p.x-98,p.y+9,196,35,15,ui.INK if selected or !s.machines[j] else ui.PAPER,1)
	ui.txt(MACHINES[ui.selected_machine][0],858,176,466,62,31)
	ui.txt("Klicke auf die neue Mitte der Maschine. Ein Klick in die Mitte eines anderen Geräts tauscht beide Plätze. Helle Felder bleiben für spätere Käufe reserviert.",858,254,453,198,21,ui.INK,0,true)
	ui.txt("Laufende Geräte und belegte Flächen sind gesperrt. Halte die Bedienseite frei.",858,458,451,125,19,ui.SOFT,0,true)
	ui.txt(ui.site_message,858,599,454,76,20,ui.GREEN,0,true)

# Packed equipment keeps its connector, wear and recipes. The active machine
# list remains the single source for the board, order generation and staff.
static func stored(s,i):
	return s.get("fixtures",{}).has(40000+i)

static func equipment(g,i,unpack):
	if !g.host or i<0 or i>=6: return "Gerät nicht verfügbar"
	var s=g.state
	if !s.level: return "Nebenraum nötig"
	if unpack:
		if !stored(s,i) or s.machines[i]: return "Nicht eingelagert"
		for who in g.poses.values()+[[g.pos]]:
			var d=(who[0]-s.sites[i]).abs()
			if d.x<.94 and d.y<.74: return "Jemand steht am Anschluss"
		s.fixtures.erase(40000+i)
		s.machines[i]=true
	else:
		if !s.machines[i]: return "Gerät fehlt"
		for id in [8+i*2,9+i*2]:
			if s.jobs[id]>0: return "Produktion zuerst abschließen"
			if s.requested==id or s.get("parallel_item",-1)==id or id in s.get("kiosk_tail",[]): return "Offene Bestellung zuerst bedienen"
			if s.get("express",[]).any(func(ticket): return ticket[1]==id): return "Kasse B zuerst bedienen"
			if s.get("outbox",[]).any(func(batch): return batch[0]==id): return "Erst zur Theke bringen"
			if !s.get("campaign",[]).is_empty() and s.campaign[0]==id: return "Laufende Werbung abwarten"
		if !s.has("fixtures"): s.fixtures={}
		s.fixtures[40000+i]=true
		s.machines[i]=false
	g.city.wing.refresh(s)
	g.save()
	return MACHINES[i][0]+(" angeschlossen" if unpack else " eingelagert · Maschinenpark")

static func switch_equipment(g,i,unpack):
	if !g.can_manage(8): return
	if !g.host:
		g.request_build.rpc_id(1,"install" if unpack else "pack",i,g.pos,0,0,-1)
		return
	g.message(equipment(g,i,unpack))
	if g.page!="": g.screens.refresh()
