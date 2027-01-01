extends RefCounted
# Shops in other cities on a map of the country. Rules in spielsystem/staedte.gd,
# map and landmarks in tests/interface/deutschlandkarte.py.
const C=preload("res://spielsystem/staedte.gd")
const MODEL="res://interface/modelle/Karte%s.res"
const X=94
const SIZE=1.75
const PALE="e2ebe3"

static func key(s,g): return str([s.day,s.net,s.money,s.network,s.minute>=1200.,g.can_manage(4)])
static func show(u,c):
	u.set_meta("city",c)
	u.refresh()

static func page(u):
	var g=u.g
	var s=g.state
	C.init(s)
	var c=u.get_meta("city",first(s))
	u.header("Andere Städte","Partner eröffnen Läden mit deinem Namen und zahlen dir jeden Tag Lizenz.")
	u.btn("Filialen im Kiez",1142,147,202,46,g.menu.bind("netz"),PALE,17)
	u.box(X,240,430,480,"cfe0e2",18)
	map(u,s,c)
	# Two rows of cities, the chosen one below.
	for k in 6:
		var x=540+k%3*272
		var y=240+int(k/3)*92
		var e=C.data(s,k)
		var on=k==c
		u.btn("",x,y,260,82,show.bind(u,k),u.INK if on else u.PAPER,16)
		u.txt(C.LIST[k][0],x+16,y+8,150,32,20,u.PAPER if on else u.INK)
		u.txt(("%d %s"%[e.shops,"Laden" if e.shops==1 else "Läden"]) if e.shops else "Ab Stufe %d"%C.LIST[k][1],x+16,y+44,120,26,15,u.MINT if on else u.SOFT)
		if e.shops: u.txt("+%s €"%u.look.grouped(C.income(s,k)),x+136,y+42,108,28,18,u.GOLD if on else u.GREEN,2)
	u.box(540,430,804,290,u.PAPER,18)
	if C.data(s,c).shops: running(u,s,c)
	else: offer(u,s,c)

static func first(s):
	for c in 6:
		if C.data(s,c).shops: return c
	return 0

static func offer(u,s,c):
	var g=u.g
	var e=C.LIST[c]
	u.txt(e[0],564,446,500,44,28)
	u.txt(e[6],564,490,740,30,18,u.SOFT)
	var facts=[["Platz für",u.tr("%d Läden")%e[3]],["Lizenz je Laden am Tag",str(e[4])+" €"],["Erwartete Qualität",str(e[5])]]
	for i in 3:
		u.txt(facts[i][0],564+i*256,538,240,26,15,u.SOFT)
		u.txt(facts[i][1],564+i*256,562,240,36,24)
	var why=C.refusal(s,c)
	u.btn(why if why else "%s €   ·   %s"%[u.look.grouped(e[2]),u.tr("Lizenzgebiet kaufen")],564,640,756,56,g.send.bind(C.ORDER+c*10),u.GREEN if !why else PALE,20,why!="" or !g.can_manage(4))
	if why: u.txt("Das Lizenzgebiet kostet %s €"%u.look.grouped(e[2]),564,606,756,28,16,u.SOFT)

static func running(u,s,c):
	var g=u.g
	var e=C.data(s,c)
	var row=C.LIST[c]
	u.txt(row[0],564,442,300,44,28)
	u.txt("%d von %d Läden"%[e.shops,row[3]],564,484,300,28,17,u.SOFT)
	var to=C.aim(s,c)
	for i in 2:
		var x=840+i*246
		u.txt(["Qualität","Lizenz heute"][i],x,444,230,26,15,u.SOFT)
		u.txt([str(roundi(e.q)),"+%s €"%u.look.grouped(C.income(s,c))][i],x,466,230,40,26,("b4452f" if e.q<row[5]-8 else u.INK) if i==0 else u.GREEN)
	u.txt("steigt auf %d"%roundi(to) if to>e.q+1. else ("fällt auf %d"%roundi(to) if to<e.q-1. else "bleibt so"),900,474,150,28,15,u.SOFT)
	var off=!g.can_manage(4) or s.minute>=1200.
	u.txt("Wie schnell wird eröffnet?",564,522,500,26,16)
	for k in 3: u.btn(C.PACE[k],564+k*254,550,246,46,g.send.bind(C.ORDER+c*10+1+k),u.INK if e.pace==k else PALE,17,off)
	u.txt("Wer kümmert sich?",564,610,500,26,16)
	for k in 3: u.btn(C.CARE[k],564+k*254,638,246,46,g.send.bind(C.ORDER+c*10+4+k),u.INK if e.care==k else PALE,16,off)
	var next="Alle Läden sind offen" if e.shops>=row[3] else ("Unter Qualität %d schließen Läden"%C.POOR if e.q<C.POOR+8 else "Nächster Laden in etwa %d Tagen"%ceili((1.-e.grow)/(C.SPEED[e.pace]*clampf(s.net.brand/70.,.5,1.3))))
	u.txt(next,564,689,756,26,15,"b4452f" if e.q<C.POOR+8 and e.shops<row[3] else u.SOFT)

static func map(u,s,c):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	u.place(holder,X,240,430,480)
	var view=SubViewport.new()
	view.size=Vector2i(430,480)
	view.own_world_3d=true
	view.transparent_bg=true
	view.msaa_3d=Viewport.MSAA_4X
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	holder.add_child(view)
	part(view,"Land")
	for k in 6:
		var name=C.LIST[k][0]
		var art=part(view,["Leipzig","Hamburg","Koeln","Stuttgart","Frankfurt","Muenchen"][k])
		var own=C.data(s,k).shops
		if !own: art.material_override=pale()
		if k==c:
			var ring=part(view,"Ring")
			ring.position=art.mesh.get_meta("at")
			ring.scale=Vector3.ONE*SIZE
		for i in own:
			var cup=part(view,"Becher")
			var a=TAU*i/maxi(own,6)+.5
			cup.position=art.mesh.get_meta("at")+Vector3(cos(a),0,sin(a)*.9)*.43*SIZE
			cup.scale=Vector3.ONE*1.5
		art.position=art.mesh.get_meta("at")
		art.scale=Vector3.ONE*SIZE
	var air=WorldEnvironment.new()
	air.environment=Environment.new()
	air.environment.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	air.environment.ambient_light_color=Color("dfe9ee")
	air.environment.ambient_light_energy=.35
	view.add_child(air)
	var sun=DirectionalLight3D.new()
	view.add_child(sun)
	sun.rotation_degrees=Vector3(-52,38,0)
	sun.light_energy=.8
	sun.shadow_enabled=true
	var eye=Camera3D.new()
	view.add_child(eye)
	eye.fov=30
	eye.position=Vector3(0,13.2,8.6)
	eye.look_at(Vector3(0,0,.2))

static func part(view,name):
	var m=MeshInstance3D.new()
	m.mesh=load(MODEL%name)
	m.material_override=preload("res://kern/farbe.gd").coat(true)
	view.add_child(m)
	return m
static func pale():
	var m=StandardMaterial3D.new()
	m.albedo_color=Color("a7b3ad")
	m.roughness=.9
	return m
