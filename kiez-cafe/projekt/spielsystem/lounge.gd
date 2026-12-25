extends RefCounted

const W=preload("res://spielsystem/winter.gd")
const Desk=preload("res://laden/arbeitsplatz.gd")
const Catalog=preload("res://spielsystem/sortiment.gd")
const GOLD="dbab63"
const DARK="18232a"
const IVORY="f7e9ca"
const KIOSK=14
const LEVEL=30
# Arm's length from the glass. Guests lean in slightly to touch the upper tiles.
const CUSTOMER=.6

static func make(id):
	var n=Node3D.new()
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	if id==KIOSK:
		n.add_child(preload("res://spielsystem/DoppelTerminal.scn").instantiate())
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
	a.box(Vector3(0,1.47,.086),Vector3(.53,.894,.004),"113534",Vector3.ZERO,true)
	Desk.label(n,"K I E Z    /    CAFÉ",Vector3(0,1.836,.094),.038)
	Desk.label(n,"Deine Bestellung",Vector3(0,1.715,.094),.043,"9ef2c9").name="Order"
	for i in 4:
		var p=Vector3(-.119+.238*(i%2),1.537-.188*int(i/2),.092)
		a.box(p,Vector3(.218,.17,.004),"28544f",Vector3.ZERO,true)
		Desk.label(n,["Kaffee","Gebäck","Eis","Snacks"][i],p+Vector3(0,-.045,.009),.029).name="Tile"+str(i)
		var art=p+Vector3(0,.034,.004)
		var tint=[GOLD,"e58164","9ae7ba","efb85a"][i]
		# Flat print on the panel, no plate mesh or depth protruding through the glass.
		a.shape("tube",art,Vector3(.078,.001,.078),tint,Vector3(PI/2,0,0),true)
		Desk.label(n,["K","G","E","S"][i],art+Vector3(0,0,.002),.041,DARK)
	var cursor=Desk.label(n,"◎",Vector3(0,1.14,.102),.094,"ffce54")
	cursor.name="Touch"
	cursor.hide()
	a.box(Vector3(0,1.143,.092),Vector3(.456,.115,.008),"87ebbd",Vector3.ZERO,true)
	Desk.label(n,"E    /    Bestellen",Vector3(0,1.143,.098),.033,DARK).name="Cart"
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
# Reserve equal blocks for the staffed counter, preserving pending tickets.
static func active(s,second=false):
	var list=stations(s)
	if list.is_empty(): return []
	var capacity=mini(4,list.size()*2)
	var index=(s.sold+s.get("lost",0))%(capacity*2)+int(second)
	if index>=capacity: return []
	var entry=list[(index+floori((s.sold+s.get("lost",0))/float(capacity*2)))%list.size()]
	if index<list.size(): return entry
	var reverse=entry.duplicate()
	reverse[2]=(reverse[2]+2)%4
	return reverse

static func second_till(s):
	return s.get("express",[]).is_empty() and bool(s.get("interior",0)&1) and (s.sold+s.get("lost",0))%2==1 and active(s).is_empty()

static func customer(entry):
	return entry[1]+Vector2(0,CUSTOMER).rotated(-entry[2]*PI/2.)

static func item(s,slot):
	if slot==0: return s.requested
	if slot==1: return s.parallel_item
	return s.kiosk_tail[slot-2] if s.kiosk_tail.size()>slot-2 else -1

static func number(s,slot=0):
	return "%03d"%(101+((s.sold+s.get("lost",0))+slot)%899)

static func ready(s,ticket):
	s.pickups.push_front([ticket,s.time+(7. if ticket.begins_with("P") else 3.8)])
	s.pickups.resize(mini(4,s.pickups.size()))

const Timing=preload("res://kern/terminalzeit.gd")
const PHASES=["Auswahl","Warenkorb","Kartenzahlung","In Zubereitung"]

static func address(s,station):
	var index=0
	for entry in stations(s):
		index+=1
		if entry[1]==station[1]: return "T%d%s"%[index,"A" if entry[2]==station[2] else "B"]
	return "–"

static func receipt(g,slot):
	var s=g.state
	var station=active(s,slot)
	var id=item(s,slot)
	var elapsed=s.time-s.arrive-slot
	if !s.open or station.is_empty() or id<0 or elapsed<0: return {}
	var ids=[id] if slot else g.basket()
	var serial=s.sold+slot
	if slot and serial>=5 and serial%3==2:
		ids.append(serial%2 if id>=2 else (3 if s.oven and serial%2 else 2))
	var lines=PackedStringArray()
	var total=2 if s.projects[1] else 0
	for kind in ids:
		lines.append("1× "+g.FOOD[kind])
		total+=g.biz.income(s,kind)
	var phase=Timing.phase(elapsed)
	return {"station":address(s,station),"number":number(s,slot),"phase":phase,
		"status":PHASES[phase],"items":" + ".join(lines),"amount":total,"elapsed":elapsed}

static func archive(g,amount,status):
	var s=g.state
	var row=receipt(g,0)
	if row.is_empty(): return
	row.amount=amount
	row.status=status
	row.day=s.day
	row.minute=int(s.minute)
	if !s.has("terminal_log"): s.terminal_log=[]
	s.terminal_log.push_front(row)
	if s.terminal_log.size()>24: s.terminal_log.pop_back()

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
			var row=receipt(g,j)
			var ticket=row.number
			var text=row.items
			var price=row.amount
			var elapsed=row.elapsed
			var group=0 if id in [0,1,16,17] else (2 if id in [12,13] else (3 if id in [3,18,19] else 1))
			var phase=row.phase
			var line=row.station+" · "+row.status
			var action=["Auswählen","+  In den Korb","Bezahlen   ·   %d €"%price,"Bon   #"+ticket][phase]
			var item_title=g.FOOD[id] if phase<1 else text
			labels[customer(station)]=[line+"   /   #"+ticket+"\n"+item_title,action,group,elapsed,g.FOOD[id]]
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
			var cart=label.get_parent().get_node("Cart")
			var touch=label.get_parent().get_node("Touch")
			touch.hide()
			var selected=-1
			var product=""
			var action="E    /    Bestellen" if s.open else "Pause"
			for key in labels:
				if !key.is_equal_approx(point): continue
				var info=labels[key]
				title=info[0]
				action=info[1]
				var age=info[3]
				selected=info[2]
				product=info[4]
				touch.visible=Timing.touch(age)>.66
				touch.position=Vector3(-.119+.238*(info[2]%2),1.571-.188*int(info[2]/2),.102) if age<Timing.STEP else Vector3(-.179,1.143,.106)
			for tile in 4:
				var caption=label.get_parent().get_node("Tile"+str(tile))
				var text=product if tile==selected else ["Kaffee","Gebäck","Eis","Snacks"][tile]
				if caption.text!=text:
					caption.text=text
					caption.modulate=Color("ffdb83" if tile==selected else IVORY)
					caption.pixel_size=minf(.029,.33/maxi(1,text.length()))/64.
			if cart.text!=action: cart.text=action
			if label.text!=title:
				label.text=title
				label.pixel_size=(minf(.029,.78/maxi(1,title.length())) if title.contains("\n") else .043)/64.
	g.city.pickup.show_numbers(enabled,waiting,done)

static func purchase(g,id,peer,position):
	var s=g.state
	if !g.host or !s.open or id<0 or id>=20+W.MENU.size(): return false
	if id>=20:
		if !W.available(s,id-20) or W.missing(s,id-20)>=0: return false
	elif !Catalog.available(s).has(id): return false
	if peer==1 and s.snack_until>s.time: return false
	if peer!=1 and g.terminal_orders.get(peer,0.)>s.time: return false
	var nearby=false
	for entry in s.extra:
		if entry[0]==KIOSK and entry[1]!=null and position.distance_to(entry[1])<2.1:
			nearby=true
			break
	if !nearby: return false
	var price=W.MENU[id-20][3] if id>=20 else g.biz.income(s,id)
	if (id<20 and s.stock[id]<=0) or s.money<price: return false
	s.snack_id=1+s.snack_id%99
	ready(s,"P%02d"%s.snack_id)
	g.biz.charge(s,price)
	if id>=20:
		W.use(s,id-20)
		var dish=W.MENU[id-20]
		s.winter.receipt=dish[0]+"  ·  "+W.ING[dish[2][-1]]+"  ·  %d €"%price
	else:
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
	g.message("P%02d   ·   %s   ·   90 Sekunden schneller"%[g.state.snack_id,title(g,id)])

static func title(g,id):
	return W.MENU[id-20][0] if id>=20 else g.FOOD[id]

static func portion(s,id):
	if id<20: return s.stock[id]
	var index=id-20
	if !W.available(s,index): return 0
	var ingredients=W.MENU[index][2]
	var possible=2147483647
	for k in ingredients:
		possible=mini(possible,floori(float(W.count(s,k))/ingredients.count(k)))
	var prepared=s.winter.ready[index-5] if W.prepared(s,index) else 0
	return prepared+maxi(0,possible)

static func cost(g,id):
	return W.MENU[id-20][3] if id>=20 else g.biz.income(g.state,id)

const GROUPS=[
	["Kaffee & Drinks",[0,1,16,17]],
	["Süßes",[2,4,5,6,7]],
	["Eis & Waffeln",[10,11,12,13]],
	["Brot & Snacks",[3,8,9,14,15]],
	["Panini",[18,19]],["Winterbar",[20,21,25,26,27]],["Dessert & Eis",[22,23,24,28,29]],
	["Hauskarte",[30,31,32,33,34]]]

static func choose(ui,category,id):
	ui.category=category
	ui.dish=id
	ui.refresh()

static func page(ui):
	var g=ui.g
	var s=g.state
	var items=Catalog.available(s)
	for k in W.MENU.size():
		if W.available(s,k): items.append(20+k)
	if ui.dish not in items:
		ui.dish=items[0]
		for item in items:
			if portion(s,item)>0:
				ui.dish=item
				break
		for i in GROUPS.size():
			if ui.dish in GROUPS[i][1]: ui.category=i
	var selected=ui.dish
	var total=cost(g,selected)
	ui.box(82,42,1276,715,"503427",12)
	ui.box(92,52,1256,695,"213e35",8)
	ui.box(124,133,1191,2,"c49862",0)
	ui.txt("Kiezkaffee",129,62,455,71,41,ui.PAPER).add_theme_font_override("font",preload("res://fonts/fredoka.ttf"))
	ui.txt("Die kleine Pause",415,80,330,38,16,ui.GOLD)
	ui.txt("Guthaben   %d €"%s.money,922,77,280,42,21,ui.MINT,2)
	ui.btn("×",1256,70,58,51,g.resume,"285049",28)
	for i in GROUPS.size():
		var ids=GROUPS[i][1].filter(func(j): return j in items)
		var first=-1 if ids.is_empty() else ids[0]
		for item in ids:
			if portion(s,item)>0:
				first=item
				break
		ui.btn(GROUPS[i][0],124+i*149,151,144,52,choose.bind(ui,i,first),ui.GOLD if i==ui.category else "284c46",16,first<0)
	ui.box(124,228,558,487,ui.BG,20)
	ui.txt(GROUPS[ui.category][0],152,245,449,53,30)
	var row=0
	for id in GROUPS[ui.category][1]:
		if id not in items: continue
		var y=313+row*77
		var current=id==selected
		ui.btn("",147,y,511,68,choose.bind(ui,ui.category,id),ui.GREEN if current else ui.PAPER)
		ui.txt(title(g,id),166,y+2,350,37,21,ui.PAPER if current else ui.INK)
		ui.txt("%d verfügbar"%portion(s,id) if portion(s,id) else "Ausverkauft",167,y+34,304,29,15,ui.MINT if current else ui.SOFT)
		ui.txt("%d €"%cost(g,id),525,y+9,110,47,22,ui.GOLD if current else ui.GREEN,2)
		row+=1
	ui.box(705,228,610,487,ui.PAPER,5)
	for notch in 38: ui.box(714+notch*16,710,8,9,"213e35",4)
	ui.box(738,595,544,2,"dfcfb3",0)
	ui.box(722,243,576,237,"e6d9bf",15)
	ui.showroom(selected,true)
	ui.txt(title(g,selected),738,486,389,58,26 if title(g,selected).length()>18 else 32)
	ui.txt("%d €"%total,1123,488,150,55,29,ui.GREEN,2)
	var caption="Eine Portion  /  90 Sekunden lang 20 % schneller"
	if selected>=20:
		var ingredients=[]
		for k in W.ING.size():
			var n=W.MENU[selected-20][2].count(k)
			if n: ingredients.append(("%d × "%n if n>1 else "")+W.ING[k])
		caption=" + ".join(ingredients)+"   ·   90 s Laufbonus"
	ui.txt(caption,739,544,546,42,17,ui.SOFT)
	var reason=""
	if !s.open: reason="Café geschlossen"
	elif !portion(s,selected): reason=W.ING[W.missing(s,selected-20)]+" fehlt" if selected>=20 else "Ausverkauft"
	elif s.money<total: reason="Guthaben zu niedrig"
	elif (s.snack_until if g.host else g.guest_bonus_until)>s.time: reason="Laufbonus aktiv"
	ui.btn("Für %d € bestellen"%total if reason=="" else reason,738,613,544,70,snack.bind(g,selected),ui.GREEN,22,reason!="")
