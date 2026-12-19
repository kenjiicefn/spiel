extends RefCounted

const Desk=preload("res://laden/arbeitsplatz.gd")
const Catalog=preload("res://spielsystem/sortiment.gd")
const GOLD="dbab63"
const DARK="18232a"
const IVORY="f7e9ca"
const KIOSK=14
const LEVEL=30

static func make(id):
	var n=Node3D.new()
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	if id==KIOSK:
		m.casing(Vector3(0,.026,0),Vector3(.61,.052,.5),.024,DARK,.58)
		m.casing(Vector3(0,.61,-.073),Vector3(.243,1.15,.12),.046,"b4c1be",.65)
		m.casing(Vector3(0,1.373,0),Vector3(.625,1.212,.139),.056,IVORY,.26)
		for side in 2:
			var screen=Node3D.new()
			screen.name="Front" if side==0 else "Back"
			n.add_child(screen)
			screen.rotation.y=side*PI
			screen_face(screen)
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

static func screen_face(n):
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	m.casing(Vector3(0,1.47,.062),Vector3(.571,.937,.043),.02,DARK,.2)
	a.box(Vector3(0,1.47,.086),Vector3(.53,.894,.004),"113534",Vector3.ZERO,true)
	Desk.label(n,"K I E Z    /    CAFÉ",Vector3(0,1.836,.094),.038)
	Desk.label(n,"Deine Bestellung",Vector3(0,1.715,.094),.043,"9ef2c9").name="Order"
	for i in 4:
		var p=Vector3(-.119+.238*(i%2),1.537-.188*int(i/2),.092)
		a.box(p,Vector3(.218,.17,.004),"28544f",Vector3.ZERO,true)
		Desk.label(n,["Kaffee","Gebäck","Eis","Snacks"][i],p+Vector3(0,-.045,.009),.029)
		var icon=preload("res://produkte/teller.gd").make([1,4,12,18][i])
		n.add_child(icon)
		icon.position=p+Vector3(0,.036,.012)
		icon.rotation=Vector3(1.02,-.35,0)
		icon.scale=Vector3.ONE*.41
		for mesh in icon.find_children("*","GeometryInstance3D",true,false):
			mesh.visibility_range_end=4.
			mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for side in [-1,1]:
		m.casing(Vector3(.29*side,1.47,.066),Vector3(.012,.98,.014),.005,GOLD,.64)
		for k in 6: a.ball(Vector3(side*(.153+.012*k),1.955,.072),Vector3(.006,.006,.003),DARK)
	m.casing(Vector3(0,1.951,.072),Vector3(.098,.022,.012),.005,DARK,.42)
	a.ball(Vector3(0,1.951,.082),Vector3.ONE*.013,"8ceacc",true)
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
		for k in 6:
			a.box(Vector3(.313*side,1.08+.029*k,0),Vector3(.004,.012,.054),DARK)
	a.box(Vector3(0,.069,.153),Vector3(.421,.012,.012),"9ef2c9",Vector3.ZERO,true)
	a.finish()

static func stations(s):
	var list=[]
	for entry in s.extra:
		if entry[0]==KIOSK and entry[1]!=null: list.append(entry)
	return list

# A wave uses the two front screens first, then the reverse sides.
# One ordinary counter guest separates successive waves.
static func active(s,second=false):
	var list=stations(s)
	if list.is_empty(): return []
	var capacity=mini(4,list.size()*2)
	var index=s.sold%(capacity+1)+int(second)
	if index>=capacity: return []
	var entry=list[(index+floori(s.sold/float(capacity+1))*2)%list.size()]
	if index<list.size(): return entry
	var reverse=entry.duplicate()
	reverse[2]=(reverse[2]+2)%4
	return reverse

static func customer(entry):
	return entry[1]+Vector2(0,.84).rotated(-entry[2]*PI/2.)

static func item(s,slot):
	if slot==0: return s.requested
	if slot==1: return s.parallel_item
	return s.kiosk_tail[slot-2] if s.kiosk_tail.size()>slot-2 else -1

static func number(s,slot=0):
	return "%03d"%(101+(s.sold+slot)%899)

static func ready(s,ticket):
	s.pickups.push_front([ticket,s.time+(7. if ticket.begins_with("P") else 3.8)])
	s.pickups.resize(mini(4,s.pickups.size()))

static func update(g):
	var s=g.state
	var waiting=[]
	var done=[]
	var labels={}
	var enabled=false
	if s.open:
		for receipt in s.pickups:
			if receipt[1]>s.time: done.append(receipt[0])
		for j in 4:
			var id=item(s,j)
			if id<0 or s.time<s.arrive+j: break
			var station=active(s,j)
			if station.is_empty(): break
			var ticket=number(s,j)
			var text=g.order_name() if j==0 else g.FOOD[id]
			var price=g.offer() if j==0 else g.biz.income(s,id)+(2 if s.projects[1] else 0)
			labels[customer(station)]="#"+ticket+"   /   "+text+"\n%d €   /   Karte"%price
			waiting.append(ticket)
	for k in s.extra.size():
		var entry=s.extra[k]
		if entry[0]!=KIOSK or entry[1]==null: continue
		enabled=true
		var art=g.build.extras[k].get_child(0)
		for side in 2:
			var label=art.get_node("Front/Order" if side==0 else "Back/Order")
			var point=customer(entry) if side==0 else 2*entry[1]-customer(entry)
			var title="Deine Bestellung" if s.open else "Geschlossen"
			for key in labels:
				if key.is_equal_approx(point): title=labels[key]
			if label.text!=title:
				label.text=title
				label.pixel_size=(minf(.023,.69/title.length()) if title.contains("\n") else .043)/64.
	g.city.pickup.show_numbers(enabled,waiting,done)

static func purchase(g,id,peer,position):
	var s=g.state
	if !g.host or !s.open or !Catalog.available(s).has(id): return false
	if peer==1 and s.snack_until>s.time: return false
	if peer!=1 and g.terminal_orders.get(peer,0.)>s.time: return false
	var nearby=false
	for entry in s.extra:
		if entry[0]==KIOSK and entry[1]!=null and position.distance_to(entry[1])<2.1:
			nearby=true
			break
	if !nearby: return false
	var price=g.biz.income(s,id)
	var reserved=s.get("hands",{}).values().count(id)+s.get("counter_goods",[]).count(id)
	if s.stock[id]<=reserved or s.money<price: return false
	s.snack_id=1+s.snack_id%99
	ready(s,"P%02d"%s.snack_id)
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
	g.message("P%02d   ·   %s   ·   90 Sekunden schneller"%[g.state.snack_id,g.FOOD[id]])

const GROUPS=[
	["Kaffee & Drinks",[0,1,16,17]],
	["Süßes",[2,4,5,6,7]],
	["Eis & Waffeln",[10,11,12,13]],
	["Brot & Snacks",[3,8,9,14,15]],
	["Panini",[18,19]]]

static func choose(ui,category,id):
	ui.category=category
	ui.dish=id
	ui.refresh()

static func remaining(s,id):
	return maxi(0,s.stock[id]-s.get("hands",{}).values().count(id)-s.get("counter_goods",[]).count(id))

static func page(ui):
	var g=ui.g
	var s=g.state
	var items=Catalog.available(s)
	if ui.dish not in items:
		ui.dish=items[0]
		for item in items:
			if remaining(s,item)>0:
				ui.dish=item
				break
		for i in GROUPS.size():
			if ui.dish in GROUPS[i][1]: ui.category=i
	var selected=ui.dish
	var total=g.biz.income(s,selected)
	var ink="292521"
	var paper="fff4da"
	var red="993b29"
	var serif=preload("res://fonts/serif.ttf")
	ui.box(68,40,1304,730,"342c28",12)
	ui.box(80,52,1280,706,paper,3)
	ui.box(80,52,1280,105,red,2)
	for j in 40:
		ui.box(80+j*32,145,16,12,paper,0)
		ui.box(96+j*32,157,16,12,red,0)
	ui.txt("Kiezkaffee",114,56,480,84,48,paper).add_theme_font_override("font",serif)
	ui.txt("Selbstbedienung",505,76,290,43,21,paper)
	ui.txt("%d € Guthaben"%s.money,913,74,291,50,21,paper,2)
	ui.btn("×",1259,72,61,52,g.resume,"742719",29)
	for i in GROUPS.size():
		var ids=GROUPS[i][1].filter(func(j): return j in items)
		var first=-1 if ids.is_empty() else ids[0]
		for item in ids:
			if remaining(s,item)>0:
				first=item
				break
		var x=107+i*246
		ui.btn(GROUPS[i][0],x,184,235,48,choose.bind(ui,i,first),red if i==ui.category else ui.BG,18,first<0)
	ui.box(108,252,569,2,ink,0)
	ui.txt("Speisekarte",114,262,440,59,34,ink).add_theme_font_override("font",serif)
	var row=0
	for id in GROUPS[ui.category][1]:
		if id not in items: continue
		var y=329+row*79
		var current=id==selected
		ui.btn("",109,y,568,73,choose.bind(ui,ui.category,id),ui.PAPER if current else ui.BG)
		if current: ui.box(109,y,6,73,red,0)
		ui.txt(g.FOOD[id],128,y+2,351,41,22,red if current else ink)
		ui.txt("%d übrig"%remaining(s,id) if remaining(s,id) else "Ausverkauft",129,y+38,333,28,16,ui.SOFT if remaining(s,id) else red)
		for dot in 13: ui.box(467+dot*8,y+36,2,2,"aa967d",0)
		ui.txt("%d €"%g.biz.income(s,id),575,y+8,80,54,22,ink,2)
		row+=1
	ui.box(704,241,621,485,"e5cda9",4)
	ui.box(722,243,576,237,"e5cda9",0)
	ui.showroom(selected,true)
	ui.box(717,481,595,231,ui.PAPER,2)
	ui.txt(g.FOOD[selected],740,491,410,58,32,ink).add_theme_font_override("font",serif)
	ui.txt("%d €"%total,1147,491,141,57,29,red,2)
	ui.txt("Eine Portion für dich. Du läufst 90 Sekunden schneller.",741,552,552,36,17,ui.SOFT)
	ui.box(739,598,551,2,"d5bea1",0)
	var reason=""
	if !s.open: reason="Café geschlossen"
	elif !remaining(s,selected): reason="Ausverkauft"
	elif s.money<total: reason="Guthaben zu niedrig"
	elif (s.snack_until if g.host else g.guest_bonus_until)>s.time: reason="Laufbonus aktiv"
	ui.btn("Für %d € bestellen"%total if reason=="" else reason,740,620,548,70,snack.bind(g,selected),red,22,reason!="")
