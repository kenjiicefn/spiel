extends RefCounted

const P=preload("res://progress.gd")
const MACHINES=[
	["Steinbackofen",3,120,"Landbrot","Käsebrot"],
	["Waffeleisen",5,195,"Butterwaffel","Mokkawaffel"],
	["Eismaschine",8,360,"Milcheis","Espresso-Eis"],
	["Teigwalze",12,540,"Baguette","Käsestange"],
	["Milchmixer",16,720,"Milchshake","Frappé"],
	["Paninipresse",22,990,"Panino","Doppelpanino"]]
const PROJECTS=[
	["Regallager",3,150,"Anbau hinter dem Wareneingang · +2 pro gelieferter Zutat"],
	["Galerie",9,650,"Aufzug im Nebenraum · Obergeschoss und +2 € pro Gast"],
	["Mehlvorrat",11,350,"Jede Lieferung mit Teig bringt 6 Portionen mehr"],
	["Schnellprogramme",19,890,"Neue Maschinen arbeiten 30 % schneller"],
	["Feinkost",28,1500,"+3 € je Produkt aus dem Maschinenpark"],
	["Meisterbetrieb",40,2600,"Zwei weitere Portionen pro neuer Produktion"]]
const RECIPES=["Teig","Teig + Käse","Teig + Milch","Teig + Bohnen","Milch","Milch + Bohnen","Teig","Teig + Käse","Milch","Milch + Bohnen","Teig + Käse","Teig + Milch + Käse"]
const SITES=[Vector2(6.75,-3.96),Vector2(8.35,-3.96),Vector2(9.95,-3.96),Vector2(6.75,-1.7),Vector2(8.35,-1.7),Vector2(9.95,-1.7)]
const LIFT=Vector2(11.45,-2.87)
const HEIGHT=4.6
const OFFSET=Vector2(100,0)
const LOFT=Rect2(94.45,-4.42,16.98,9.95)

static func world(p):
	# A second coordinate range keeps both floors distinct in saves and LAN poses.
	if p.x>90: return Vector3(p.x-OFFSET.x,HEIGHT,p.y)
	return Vector3(p.x,0,p.y)

static func prepare(s):
	s.merge({"machines":[false,false,false,false,false,false],"projects":[false,false,false,false,false,false],"mastery":0})
	for field in ["stock","jobs","selects","lengths","precision","attempt"]:
		while s[field].size()<20: s[field].append(false if field in ["precision","attempt"] else 0)
	while s.special_sales.size()<16: s.special_sales.append(0)

static func purchase(g,id):
	var s=g.state
	var machine=id<6
	var index=id%6
	var data=MACHINES[index] if machine else PROJECTS[index]
	var owned=s.machines if machine else s.projects
	if !g.host or owned[index]: return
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
	var s=g.state
	if !g.host or s.mastery>=25 or P.rank(s)<51+s.mastery or P.points(s)<1: return
	s.mastery+=1
	g.save()
	g.screens.refresh()

static func station(s,i):
	return s.machines[int((i-8)/2)]

static func allowed_up(p):
	return LOFT.has_point(p) and not Rect2(110.95,-3.65,1.1,1.55).has_point(p)

static func lift(g):
	if !g.state.projects[1] or g.build.active: return
	g.pos=Vector2(10.82,-2.84)+(OFFSET if g.pos.x<90 else Vector2.ZERO)
	g.yaw=PI/2
	g.pitch=-.1
	g.destination=-1
	g.target=-1
	g.message("Galerie  ·  B zum Einrichten" if g.pos.x>90 else "Erdgeschoss")

static func page(ui,devices):
	var g=ui.g
	var s=g.state
	ui.box(56,42,1328,715,ui.BG,25)
	ui.txt("Maschinenpark" if devices else "Immobilien & Technik",92,68,580,59,34)
	ui.txt("Level %d    /    %d €"%[P.rank(s),s.money],640,74,340,43,22,ui.GREEN,2)
	ui.tab("Ausbau",1170,70,166,49,"expand",ui.INK)
	ui.tab("Maschinen",92,141,230,51,"machines",ui.GREEN if devices else ui.INK)
	ui.tab("Gebäude",336,141,220,51,"estate",ui.INK if devices else ui.GREEN)
	ui.btn("Meisterrang %d/25  ·  +1 € je 5 Ränge"%s.mastery,770,141,566,51,specialize.bind(g),ui.GOLD,18,!g.host or P.rank(s)<51+s.mastery or s.mastery>=25 or P.points(s)<1)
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
		ui.btn("In Betrieb" if owned else "Kaufen    ·    %d €"%data[2],x+20,y+167,363,49,purchase.bind(g,i if devices else 6+i),ui.GREEN,19,owned or room or !g.host or P.rank(s)<data[1] or s.money<data[2])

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
