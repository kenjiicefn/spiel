extends RefCounted

const Desk=preload("res://arbeitsplatz.gd")
const Catalog=preload("res://sortiment.gd")
const GOLD="dbab63"
const DARK="18232a"
const IVORY="f7e9ca"
const KIOSK=14
const LEVEL=30

static func make(id):
	var n=Node3D.new()
	var a=preload("res://crafts.gd").new(n,true)
	var m=preload("res://barista.gd").new(n)
	if id==KIOSK:
		m.casing(Vector3(0,.026,0),Vector3(.61,.052,.5),.024,DARK,.58)
		m.casing(Vector3(0,.61,-.073),Vector3(.243,1.15,.12),.046,"b4c1be",.65)
		m.casing(Vector3(0,1.373,0),Vector3(.625,1.212,.139),.056,IVORY,.26)
		m.casing(Vector3(0,1.47,.062),Vector3(.571,.937,.043),.02,DARK,.2)
		a.box(Vector3(0,1.47,.086),Vector3(.53,.894,.004),"113534",Vector3.ZERO,true)
		Desk.label(n,"K I E Z    /    CAFÉ",Vector3(0,1.836,.094),.038)
		Desk.label(n,"Deine Bestellung",Vector3(0,1.715,.094),.043,"9ef2c9").name="Order"
		for i in 4:
			var p=Vector3(-.119+.238*(i%2),1.537-.188*int(i/2),.092)
			a.box(p,Vector3(.218,.17,.004),"28544f",Vector3.ZERO,true)
			Desk.label(n,["Kaffee","Gebäck","Eis","Snacks"][i],p+Vector3(0,-.045,.009),.029)
			a.shape("tube",p+Vector3(0,.026,.004),Vector3(.078,.005,.078),[GOLD,"e58164","9ae7ba","efb85a"][i],Vector3(PI/2,0,0),true)
			Desk.label(n,["K","G","E","S"][i],p+Vector3(0,.026,.011),.043,DARK)
		a.box(Vector3(0,1.143,.092),Vector3(.456,.115,.008),"87ebbd",Vector3.ZERO,true)
		Desk.label(n,"E    /    Bestellen",Vector3(0,1.143,.098),.039,DARK)
		m.casing(Vector3(.144,.883,.096),Vector3(.164,.148,.085),.02,DARK,.33)
		a.box(Vector3(.144,.908,.14),Vector3(.118,.054,.005),"89d9ba",Vector3.ZERO,true)
		for j in 3: a.ball(Vector3(.104+.04*j,.854,.14),Vector3(.022,.02,.012),["ba513b",GOLD,"327159"][j])
		a.box(Vector3(-.118,.916,.072),Vector3(.218,.021,.012),DARK)
		a.box(Vector3(-.118,.863,.095),Vector3(.162,.11,.004),IVORY,Vector3(-.37,0,0))
		for i in 6:
			var y=.896-.011*i
			var z=.095-(y-.863)*.388+.003
			a.box(Vector3(-.118,y,z),Vector3(.108-.019*(i%3),.002,.001),DARK)
		for i in 19:
			a.box(Vector3(-.173+.006*i,.825,.113),Vector3(.002+.001*(i%3),.014,.001),DARK,Vector3(-.37,0,0))
		Desk.label(n,"KARTE",Vector3(.144,.908,.145),.022,DARK)
		for side in [-1,1]:
			a.box(Vector3(.303*side,1.4,.046),Vector3(.008,.796,.008),GOLD)
			a.box(Vector3(.123*side,.384,-.071),Vector3(.006,.532,.045),DARK)
			for k in 6:
				a.box(Vector3(.313*side,1.08+.029*k,0),Vector3(.004,.012,.054),DARK)
		a.box(Vector3(0,.069,.153),Vector3(.421,.012,.012),"9ef2c9",Vector3.ZERO,true)
		a.shade(0,0,.94,.8)
	elif id in [15,16]:
		var cloth="235b55" if id==15 else "a35037"
		var count=2 if id==15 else 3
		var width=count*.65+.16
		var front=.0 if id==15 else -.315
		a.shade(0,front,width+.33,1.18)
		m.casing(Vector3(0,.22,front),Vector3(width,.237,.779),.073,cloth,0.)
		for d in [-1,1]:
			for z in [-.27,.27]:
				m.turn(Vector3(d*(width*.5-.122),0,front+z),[[0,0],[32,0],[43,119],[0,119]],GOLD,.63)
			m.casing(Vector3(d*(width*.5-.061),.482,front),Vector3(.137,.477,.753),.066,cloth,0.)
		for j in count:
			var x=(j-(count-1)*.5)*.643
			m.casing(Vector3(x,.395,front+.042),Vector3(.631,.166,.665),.079,cloth,0.)
			m.casing(Vector3(x,.699,front-.298),Vector3(.637,.553,.202),.098,cloth,0.).rotation.x=-.14
			for dx in [-.152,.152]: a.ball(Vector3(x+dx,.704,front-.193),Vector3(.029,.03,.017),GOLD)
			a.rod(Vector3(x-.26,.391,front+.377),Vector3(x+.26,.391,front+.377),.007,GOLD)
		if id==16:
			a.shade(-.65,.364,1.,1.)
			m.casing(Vector3(-.65,.22,.414),Vector3(.735,.236,.672),.07,cloth,0.)
			m.casing(Vector3(-.65,.395,.414),Vector3(.726,.167,.677),.08,cloth,0.)
			for x in [-.9,-.4]: a.shape("tube",Vector3(x,.063,.65),Vector3(.08,.126,.08),GOLD)
		m.casing(Vector3(width*.5-.34,.634,front-.031),Vector3(.376,.37,.163),.081,"e7ba77",0.).rotation=Vector3(-.18,0,-.22)
	elif id==17:
		m.turn(Vector3.ZERO,[[0,0],[214,0],[228,19],[200,41],[39,79],[37,366],[229,397],[0,397]],GOLD,.66)
		m.turn(Vector3.ZERO,[[0,397],[350,397],[369,408],[369,430],[355,439],[0,439]],"794832")
		for k in 3: a.box(Vector3(0,.456+.022*k,0),Vector3(.26,.021,.19),["2c6862",IVORY,"923f2e"][k],Vector3(0,k*.22,0))
	else:
		m.turn(Vector3.ZERO,[[0,0],[238,0],[252,72],[249,299],[235,340],[0,340]],"22554f")
		m.turn(Vector3.ZERO,[[241,283],[254,285],[254,298],[241,300]],GOLD,.65)
		a.ball(Vector3.UP*.343,Vector3(.533,.143,.533),"588c7c")
	a.finish()
	return n

static func active(s,second=false):
	if s.sold%3==2 or (second and s.sold%3!=0): return []
	var stations=[]
	for entry in s.extra:
		if entry[0]==KIOSK and entry[1]!=null: stations.append(entry)
	if stations.is_empty() or (second and stations.size()<2): return []
	return stations[(s.sold+int(second))%stations.size()]

static func customer(entry):
	return entry[1]+Vector2(0,.84).rotated(-entry[2]*PI/2.)

static func update(g):
	var s=g.state
	var current=active(s)
	var other=active(s,true)
	for k in s.extra.size():
		var entry=s.extra[k]
		if entry[0]!=KIOSK or entry[1]==null: continue
		var label=g.build.extras[k].get_child(0).get_node("Order")
		var title="Deine Bestellung" if s.open else "Geschlossen"
		if s.open and current==entry and s.time>=s.arrive:
			title=g.order_name()+"\n%d €   /   Karte"%g.offer()
		if s.open and other==entry and s.parallel_item>=0 and s.time>=s.arrive+1.:
			var price=g.biz.income(s,s.parallel_item)+(2 if s.projects[1] else 0)
			title=g.FOOD[s.parallel_item]+"\n%d €   /   Karte"%price
		if label.text!=title:
			label.text=title
			label.pixel_size=(.023 if title.contains("\n") else .043)/64.

static func purchase(g,id,peer,position):
	var s=g.state
	if !g.host or !s.open or !Catalog.available(s).has(id): return false
	if peer!=1 and g.terminal_orders.get(peer,0.)>s.time: return false
	var nearby=false
	for entry in s.extra:
		if entry[0]==KIOSK and entry[1]!=null and position.distance_to(entry[1])<2.1:
			nearby=true
			break
	if !nearby: return false
	var price=g.biz.income(s,id)
	if s.stock[id]<=0 or s.money<price: return false
	g.biz.charge(s,price)
	s.stock[id]-=1
	g.Service.consume(s,id,1)
	if id>=2: s.selects[id]=maxi(0,s.selects[id]-1)
	if peer==1: s.snack_until=s.time+90.
	else: g.terminal_orders[peer]=s.time+90.
	return true

static func snack(g,id):
	if !g.host:
		g.terminal_request.rpc_id(1,id)
		return
	if !purchase(g,id,1,g.pos): return
	g.resume()
	g.message(g.FOOD[id]+"   ·   90 Sekunden schneller unterwegs")

static func page(ui):
	var g=ui.g
	var s=g.state
	ui.box(113,44,1214,716,ui.BG,25)
	ui.txt("Kiez   /   Selbstbestellung",162,74,680,56,36)
	ui.btn("Zurück",1080,78,192,50,g.resume,ui.INK)
	ui.txt("Eigene Pause   ·   1 Portion aus dem Bestand, 90 s +20 %% Tempo   ·   %d € verfügbar"%s.money,162,140,1114,45,20)
	var items=Catalog.available(s)
	for k in items.size():
		var id=items[k]
		var price=g.biz.income(s,id)
		var x=159+k%4*281
		var y=207+int(k/4)*91
		ui.btn("%s   ·   %d €\n%d fertig"%[g.FOOD[id],price,s.stock[id]],x,y,264,75,snack.bind(g,id),ui.GREEN,17,(!g.host and g.guest_bonus_until>s.time) or !s.open or s.stock[id]<=0 or s.money<price)
	ui.txt("Gäste nutzen die Terminals automatisch. Zwei von drei Bestellungen werden per Karte bezahlt.",162,676,1114,53,18,ui.SOFT)
