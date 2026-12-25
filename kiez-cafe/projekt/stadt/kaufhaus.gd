extends Node3D
const Fruit=preload("res://stadt/obst.gd")
const Craft=preload("res://kern/crafts.gd")
const Special=preload("res://spielsystem/winter.gd")
const Deli=preload("res://stadt/feinkost.gd")
const Stock=preload("res://spielsystem/sortiment.gd")
const Studio=preload("res://ausbau/wohnstudio.gd")
const Tag=preload("res://laden/arbeitsplatz.gd")
const SHOP=[[7,15,16,17,18,6,11,8,9,10,12,13,14,23,24,25],[19,20,21,22,26,27,28,31,29,30,32,33,34,35,36,37]]
const CENTRES=[11.6,36.4]
# Department per display row, ground floor first.
const AREAS=[["SITZEN","TISCHE  ·  HOCKER","PFLANZEN  ·  LICHT","REGALE  ·  VITRINEN","AUSSTATTUNG","GRÜN  ·  LEUCHTEN"],["WÄNDE  ·  TÜREN","THEKEN","KÜCHE  ·  VORRAT","KASSEN  ·  TRESEN","ECKEN  ·  AUFSÄTZE","GESCHIRR  ·  KRÄUTER"]]
const PAINT=[["6d978a","dcb79a","93a88a"],["d99a86","7f9a9c","e0c08c"]]
const WOOD="9b623e"
const GOLD="dcb674"
const DARK="182f31"
const Freezer=preload("res://stadt/tiefkuehlung.gd")
var freezer=Freezer.new()
var dough=Freezer.new()
var cooling
var displays=[]
var obstacles=[]
var tills=[]
const EXPRESS=Vector2(328.36,-29.22)
var receipt
var sb_timer=0.
var sb_paid=""
var paying_sb=false

func build_express():
	var kiosk=preload("res://stadt/markt/sbkasse.scn").instantiate()
	add_child(kiosk)
	kiosk.position=Vector3(EXPRESS.x-300,Deli.LEVEL,EXPRESS.y)
	kiosk.rotation.y=0.
	obstacles.append(Rect2(EXPRESS-Vector2(.93,.59),Vector2(1.86,1.18)))
	Tag.label(kiosk,"DEPOT    /    SB-KASSE",Vector3(.18,1.586,-.057),.048)
	Tag.label(kiosk,"KARTENZAHLUNG",Vector3(.18,1.247,-.056),.033)
	receipt=Tag.label(kiosk,"Willkommen",Vector3(.18,1.402,-.056),.063)

static func near_express(p):
	return p.y>EXPRESS.y+.56 and p.distance_squared_to(EXPRESS)<4.5796

func update_express(dt):
	sb_timer=maxf(0.,sb_timer-dt)
	if game.pos.distance_squared_to(EXPRESS)>36.: return
	var text="Willkommen"
	if paying_sb: text="Zahlung läuft …"
	elif active_store==2 and !cart.is_empty():
		text="%d Artikel    ·    %d €"%[cart.size(),total(cart)]
		var discount=saving(game.state.day,cart)
		if discount: text+="\n−%d €  Tagesrabatt"%discount
	elif sb_timer>0.: text=sb_paid
	if receipt.text!=text: receipt.text=text

var basket
var goods=[]
var previous_cart=[]
var models={}
var boards=[]
var board_status=[]
var showrooms=[]
var van
var shutters=[]
var hazard=[]
var cashiers=[]
# Wohnwerk, Bauhof, depot. Same order as cashiers.
var last_checkout=[-100.,-100.,-100.]
var city
var game
var cart=[]
var pending=false
var selected=-1
var counter=-1
var grocery=-1
var benefits=[]
var active_store=-1

func label(text,p,size,angle=PI):
	var sign=Tag.label(self,text,p,size)
	sign.rotation.y=angle
	sign.visibility_range_end=32.
	return sign

func build(c):
	city=c
	if ResourceLoader.exists("res://spielsystem/werkstatt.gd"):
		benefits=load("res://spielsystem/werkstatt.gd").EFFECTS
	game=c.get_parent()
	c.add_child(self)
	for shop in 2: hall(shop)
	Deli.build(self)
	build_express()
	cooling=preload("res://stadt/kuehlung.gd").new()
	cooling.setup(self)
	freezer.setup(self)
	dough.setup(self,true)
	var roast=preload("res://stadt/markt/roesterei.scn").instantiate()
	add_child(roast)
	roast.position=Vector3(21.09,5.51,-29.62)
	obstacles.append(Rect2(318.99,-29.89,4.2,.84))
	label("R Ö S T E R E I",Vector3(21.09,6.65,-29.49),.17,0.)
	for spot in [Vector3(23.1,5.88,-29.57),Vector3(27.47,1.91,-29.48)]:
		var frame=preload("res://stadt/markt/angebot.scn").instantiate()
		add_child(frame)
		frame.position=spot
		boards.append(label("",spot+Vector3(0,.134,.066),.111,0.))
		label("HEUTE   /   −2 € JE PAAR",spot+Vector3(0,-.418,.066),.097,0.)
	van=preload("res://stadt/markt/lieferwagen.scn").instantiate()
	add_child(van)
	van.rotation.y=PI
	van.hide()
	var cargo=Craft.new(van,true)
	for j in [-1,0,1]:
		for y in [1.01,1.6]:
			var p=Vector3(-2.772,y,j*.54+.134)
			cargo.box(p,Vector3(.013,.154,.18),"eee9dc")
			for line in 10:
				cargo.box(p+Vector3(-.008,.02,(line-4.5)*.013),Vector3(.005,.073,.003 if line%3 else .009),DARK)
			cargo.box(p+Vector3(-.008,-.047,0),Vector3(.005,.014,.12),DARK)
	for side in [-1,1]:
		cargo.rod(Vector3(-2.739,.78,side*.859),Vector3(-2.739,2.46,side*.859),.036,"a1aaa8")
	cargo.finish()
	for side in [-1,1]:
		var hinge=Node3D.new()
		van.add_child(hinge)
		hinge.position=Vector3(-2.78,1.63,side*.901)
		var d=Craft.new(hinge,true)
		d.box(Vector3(0,0,-side*.445),Vector3(.06,1.77,.886),"e6e3d6")
		d.box(Vector3(-.034,0,-side*.445),Vector3(.016,.86,.886),"20504a")
		d.rod(Vector3(-.071,-.26,-side*.78),Vector3(-.071,.26,-side*.78),.037,GOLD)
		for h in [-.63,.63]:
			d.box(Vector3(.036,h,-side*.445),Vector3(.016,.047,.816),"8c9596")
		d.box(Vector3(.035,0,-side*.443),Vector3(.013,1.21,.045),"8c9596")
		d.finish()
		shutters.append(hinge)
		var flash=Node3D.new()
		van.add_child(flash)
		var lens=Craft.new(flash,true)
		lens.box(Vector3(-2.81,2.486,side*.886),Vector3(.084,.082,.164),"ffa736",Vector3.ZERO,true)
		lens.box(Vector3(2.746,.86,side*.827),Vector3(.038,.085,.174),"ffa736",Vector3.ZERO,true)
		lens.finish()
		hazard.append(flash)
	basket=preload("res://stadt/markt/korb.scn").instantiate()
	game.cam.add_child(basket)
	basket.position=Vector3(.236,-.292,-.518)
	basket.scale=Vector3.ONE*.59
	basket.hide()
	for i in 12:
		var packet=preload("res://stadt/markt/abholung.scn").instantiate()
		basket.add_child(packet)
		packet.position=Vector3((i%3-1)*.142,.022,(int((i%6)/3)-.5)*.136)
		packet.hide()
		var slot=[packet]
		slot.resize(Freezer.DOUGH-98)
		goods.append(slot)
	for x in [22.42,25.58]:
		for i in 3:
			var n=preload("res://stadt/markt/korb.scn").instantiate()
			add_child(n)
			n.position=Vector3(x,.01+.083*i,-20.47)
			n.scale=Vector3.ONE*1.28
		obstacles.append(Rect2(x-.56,-20.96,1.12,.95))

func hall(shop):
	var x=CENTRES[shop]
	var tone=["194844","934329"][shop]
	var a=Craft.new(self,true)
	var base=Vector3(x,0,23)
	var room=Node3D.new()
	add_child(room)
	showrooms.append(room)
	if shop==1:
		var tools=preload("res://stadt/markt/werkzeug.scn").instantiate()
		room.add_child(tools)
		tools.position=base+Vector3(-.84,2.09,10.86)
		tools.rotation.y=PI
		obstacles.append(Rect2(x-2.94,33.34,4.2,.66))
		label("WERKZEUG   /   FARBEN",base+Vector3(-.84,3.09,10.77),.154)
	a.box(base+Vector3(2.84,2.43,10.87),Vector3(2.44,1.18,.08),DARK)
	a.box(base+Vector3(2.84,3.,10.82),Vector3(2.44,.04,.05),GOLD)
	boards.append(label("",base+Vector3(2.84,2.43,10.79),.117))
	var shell=Node3D.new()
	add_child(shell)
	shell.position=base
	var b=Craft.new(shell,true)
	b.box(Vector3(0,-.044,5.5),Vector3(9.2,.09,11),"bc9e7c")
	b.box(Vector3(0,7.37,5.5),Vector3(9.46,.22,11.38),tone)
	for y in [3.44,7.25]: b.box(Vector3(1. if y<4. else 0.,y,5.5),Vector3(7.06 if y<4. else 8.94,.02,10.9),"efe8da")
	b.box(Vector3(0,3.61,11),Vector3(9.2,7.29,.16),PAINT[shop][0])
	for side in [-1,1]:
		b.box(Vector3(side*4.55,3.65,5.5),Vector3(.16,7.3,11),"e2d5bd")
		for j in 17:
			b.box(Vector3(side*(2.61+.118*j),3.64,-.145),Vector3(.066,7.3,.275),WOOD)
		for level in 2:
			var h=3.65*level
			city.glass(x+side*1.86,h+1.53,23.,1.43,3.06,.023)
			if side<0:
				for i in 19: b.box(Vector3(side*4.45,h+1.55,.47+i*.55),Vector3(.07,3.13,.061),WOOD)
			else:
				# Oak wainscot, a painted bay and a named department for each row.
				for i in 40: b.box(Vector3(4.45,h+.5,.38+i*.262),Vector3(.05,1.,.236),WOOD)
				b.box(Vector3(4.43,h+1.03,5.5),Vector3(.1,.05,10.8),GOLD)
				for row in 3:
					var z=4.14+row*2.48
					b.box(Vector3(4.452,h+2.05,z),Vector3(.036,1.9,2.2),PAINT[shop][row])
					b.box(Vector3(4.415,h+2.62,z),Vector3(.05,.36,1.9),DARK)
					label(AREAS[shop][3*level+row],base+Vector3(4.385,h+2.62,z),.15,-PI/2)
			b.box(Vector3(side*2.85,h+1.48,0),Vector3(3.43,.31,.16),tone)
			for i in 3:
				b.box(Vector3(side*(1.12+i*.67),h+1.54,0),Vector3(.052,3.12,.11),DARK)
			for z in [2.,5.,8.,10.]:
				var light=preload("res://stadt/markt/Lichtband.scn").instantiate()
				room.add_child(light)
				var short_run=level==0 and side<0 and z<=8.
				light.position=base+Vector3(side*(1.34 if short_run else 2.12),h+3.26,z)
				if short_run: light.scale.x=.56

	for h in [3.32,6.99]:
		b.box(Vector3(0,h,-.14),Vector3(9.38,.66,.46),tone)
		b.box(Vector3(0,h-.3,-.38),Vector3(9.42,.03,.046),GOLD)
	label(["WOHNWERK    /    MÖBEL","BAUHOF    /    CAFÉBAU"][shop],base+Vector3(0,3.32,-.395),.338)
	label(["LICHT    •    LOUNGE    •    EINRICHTUNG","THEKEN    •    HOLZ    •    TECHNIK"][shop],base+Vector3(0,7.,-.395),.207)
	b.box(Vector3(0,4.96,0),Vector3(2.35,2.77,.142),tone)
	# Landing above a real opening in the floor.
	b.box(Vector3(1.,3.55,5.5),Vector3(7.1,.2,11),WOOD)
	for z in [1.,10.]: b.box(Vector3(-3.55,3.55,z),Vector3(2.,.2,2),WOOD)
	for i in 22:
		var y=(i+1)*3.65/22.
		var z=2.+(i+.5)*7./22.
		b.box(Vector3(-3.5,y-.108,z),Vector3(1.86,.216,.325),WOOD)
		b.box(Vector3(-3.5,y,z-.145),Vector3(1.82,.017,.032),GOLD)
		if i%2==0:
			b.rod(Vector3(-2.61,y,z),Vector3(-2.61,y+1,z),.045,DARK)
			b.rod(Vector3(-2.54,3.65,z),Vector3(-2.54,4.66,z),.045,DARK)
	b.rod(Vector3(-2.61,1.08,2),Vector3(-2.61,4.73,9),.076,GOLD)
	b.rod(Vector3(-2.54,4.66,2),Vector3(-2.54,4.66,9),.076,GOLD)
	b.box(Vector3(-3.54,4.14,2),Vector3(1.99,1.,.092),DARK)
	label("1. OG   ↑",base+Vector3(-3.51,2.71,2),.185)
	b.box(Vector3(-3.51,2.71,2.06),Vector3(1.51,.363,.085),tone)
	b.finish()
	for level in 2:
		var h=3.65*level
		for i in 8:
			var kind=SHOP[shop][8*level+i]
			if kind>=7+Studio.ITEMS.size(): continue
			var p=base+Vector3([-1.18,.92,3.02][i%3],h,4.14+floori(i/3.)*2.48)
			var art=Studio.make(kind) if kind>6 else game.build.model(game,6).duplicate(0)
			if kind==6:
				art.transform=Transform3D.IDENTITY
				var holder=Node3D.new()
				holder.add_child(art)
				art.position=-game.build.origin(0)
				art=holder
			room.add_child(art)
			art.position=p+Vector3.UP*.097
			art.rotation.y=PI
			var half=game.build.extent_for(kind,0)
			var scale_factor=minf(1.,minf(.62/half.x,.60/half.y))
			art.scale=Vector3.ONE*scale_factor
			var r=Vector2(.66,.64)
			var stand=preload("res://stadt/markt/Sockel.scn").instantiate()
			room.add_child(stand)
			stand.position=p
			if kind in PAINTABLE:
				var rail=preload("res://stadt/markt/farbkarte.scn").instantiate()
				room.add_child(rail)
				rail.position=p+Vector3(0,.287,-r.y)
				samples[kind]=art
				label(game.build.title(kind)+"\n%d €  /  R · Farbe"%game.build.price(kind),p+Vector3(0,.33,-r.y-.042),.061)
			else:
				var plate=preload("res://stadt/markt/Preistafel.scn").instantiate()
				room.add_child(plate)
				plate.position=p+Vector3(0,.205,-r.y)
				label(game.build.title(kind)+"\n%d €"%game.build.price(kind),p+Vector3(0,.205,-r.y-.027),.061)
			var logical=Vector2(p.x+300*level,p.z)
			obstacles.append(Rect2(logical-r-Vector2.ONE*.185,(r+Vector2.ONE*.185)*2))
			displays.append([logical,kind,shop])
		var centre=base+Vector3(1,h+3.01,6)
		var lamp=OmniLight3D.new()
		add_child(lamp)
		lamp.position=centre
		lamp.omni_range=8.
		lamp.light_energy=1.15
		lamp.light_color=Color("ffe7c2")
	var pay=base+Vector3(2.95,0,1.48)
	tills.append(Vector2(pay.x,pay.z))
	obstacles.append(Rect2(pay.x-1.08,pay.z-.68,2.16,1.36))
	if Studio.ITEMS.size()>=24:
		var till=Studio.make(29+shop)
		add_child(till)
		till.position=pay
		till.rotation.y=PI
	var clerk=preload("res://npc/person.gd").new()
	add_child(clerk)
	clerk.build(9+shop,9 if shop==0 else 6)
	clerk.fabric.set_shader_parameter("coat",Color(tone))
	var equipment=preload("res://stadt/markt/Bonstation.scn").instantiate()
	add_child(equipment)
	equipment.position=pay+Vector3(.51,1.,-.08)
	clerk.position=pay+Vector3(0,0,-.84)
	obstacles.append(Rect2(pay.x-.37,pay.z-1.19,.74,.75))
	cashiers.append(clerk)
	a.box(pay+Vector3(0,2.34,0),Vector3(1.59,.37,.09),tone)
	for d in [-.62,.62]: a.rod(pay+Vector3(d,2.51,0),pay+Vector3(d,3.5,0),.018,GOLD)
	label("KASSE   /   01",pay+Vector3(0,2.34,.056),.13,0.)
	a.finish()

func clear(p):
	if p.y>8 and p.y<15 and city!=null and city.transit.blocks(p): return false
	if p.x<300 and p.y> -20. and p.y<22.7: return true
	var up=p.x>300
	var x=p.x-(300 if up else 0)
	if up and p.y<0:
		if p.y< -29.49 or p.y> -20.41 or x<16.45 or x>29.56: return false
		if x<18.36 and p.y> -28.02: return false
		for r in obstacles:
			if r.has_point(p): return false
		return true
	if !up and x<18. and x>16.28 and p.y< -20.34:
		if x<16.53 or x>17.62 or p.y< -27.82: return false
	if up and absf(x-CENTRES[0])>4.21 and absf(x-CENTRES[1])>4.21: return false
	if up and (p.y<23.33 or p.y>33.66): return false
	for centre in CENTRES:
		var dx=x-centre
		if absf(dx)>4.86: continue
		if p.y<22.7 or p.y>34.3: continue
		if absf(dx)>4.21 or p.y>33.66: return false
		if p.y<23.33 and (up or absf(dx)>.88): return false
		if dx< -2.37 and p.y>=24.78 and p.y<32.:
			if up or dx> -2.79: return false
		if !up and dx< -2.37 and p.y>=32.: return false
	for r in obstacles:
		if r.has_point(p): return false
	return true

func walk(p,d):
	var q=p+d
	if p.x>=16.53 and p.x<=17.62 and p.y>=-27.7 and q.y< -27.7:
		return Vector2(clampf(q.x,16.53,17.62)+300,q.y)
	if p.x>=316.53 and p.x<=317.62 and p.y< -27.7 and q.y>=-27.7:
		return Vector2(clampf(q.x-300,16.53,17.62),q.y)
	if p.x>=316.53 and p.x<=317.62 and q.x>=316.53 and q.x<=317.62 and q.y>=-28.03 and q.y< -27.7:
		return q
	for x in CENTRES:
		if p.x>x-4.3 and p.x<x-2.78 and p.y<32 and q.y>=32:
			q.x+=300
			return q
		if p.x>x+295.7 and p.x<x+297.22 and p.y>=32 and q.y<32:
			q.x-=300
			return q
	return q if city.allowed(q) else p

const PAINTABLE=[7,9,15,16,17,18,19,22,28,32,33,35,36,37]
var samples={}
var finishes={}

# Only basket keys carry the finish. Saves keep their existing catalogue
# indices and the scanner's finishes dictionary. -1 stays the empty slot.
static func base_kind(key):
	return (-key)%100 if key<=-100 else key

static func shade(key):
	return int(-key/100) if key<=-100 else 0

func variant(kind):
	var paint=finishes.get(kind,0)
	return -100*paint-kind if paint else kind

func at_limit(key):
	var kind=base_kind(key)
	if kind>=100: return false
	var count=game.build.count(game.state,kind)
	for item in cart:
		if base_kind(item)==kind: count+=1
	return count>=game.build.limit(game.state)

func _input(event):
	if !(event is InputEventKey and event.pressed and !event.echo and event.keycode==KEY_R): return
	if !game or !game.playing or game.page!="" or game.lesson.active or game.build.active or pending: return
	if game.target!=-11 or counter>=0 or !samples.has(selected): return
	var paint=(finishes.get(selected,0)+1)%game.build.FINISHES.size()
	finishes[selected]=paint
	game.build.stain(samples[selected],paint)
	game.message(game.build.FINISHES[paint]+" · E zum Einpacken")
	get_viewport().set_input_as_handled()

func reset():
	paying_sb=false
	sb_timer=0.
	for kind in finishes: game.build.stain(samples[kind],0)
	finishes.clear()
	if cooling: cooling.reset()
	cart.clear()
	pending=false
	selected=-1
	counter=-1
	basket.hide()

func title(key):
	if key<=-100:
		return game.build.title(base_kind(key)).split(" · ")[0]+" · "+game.build.FINISHES[shade(key)]
	if key==Freezer.DOUGH: return "16 × Backteig"
	if key>=Fruit.FIRST: return Fruit.NAMES[key-Fruit.FIRST]
	if key>=104: return "10 × "+Special.ING[key-100]
	return ["8 × Bohnen","6 × Milch","10 × Teig","8 × Käse"][key-100] if key>=100 else game.build.title(key)

func cost(key):
	if key==Freezer.DOUGH: return 11
	if key>=Fruit.FIRST: return Fruit.PRICE[key-Fruit.FIRST]
	if key>=104: return Special.SUPPLY[key-100]
	return Stock.COSTS[key-97] if key>=100 else game.build.price(base_kind(key))

# Only complete pairs on one receipt earn the discount. Market stamps
# can still be collected across separate visits on the same day.
static func daily_pair(day):
	return [100+(day-1)%4,104+int((day-1)/2)%4]

static func saving(day,items):
	var deal=daily_pair(day)
	return 2*mini(items.count(deal[0]),items.count(deal[1]))

func total(items):
	var price=0
	for key in items: price+=cost(key)
	return price-saving(game.state.day,items)

func checkout(peer,pos,items):
	if !game.host or !game.can_manage(1) or !game.allowed_role(peer,1): return "Einkaufsrecht fehlt"
	if items.is_empty() or items.size()>12: return "Korb prüfen"
	var food=pos.distance_to(Vector2(24,-28.41))<=2.25 or pos.distance_to(Deli.TILL)<=2.25 or near_express(pos)
	var shop=-1
	for j in 2:
		if pos.distance_to(tills[j])<=2.25: shop=j
	if !food and shop<0: return "Zur Kasse gehen"
	var s=game.state
	var units=[0,0,0,0]
	var special=[0,0,0,0]
	var fruit=s.get("fruit",[0,0,0]).duplicate()
	var kinds=[]
	var b=game.build
	if b.active: return "Baumodus beenden"
	for key in items:
		if typeof(key)!=TYPE_INT: return "Artikel ungültig"
		if food:
			if key==Freezer.DOUGH:
				units[2]+=16
				continue
			if key<100 or key>=Fruit.FIRST+3: return "Möbel im Fachmarkt bezahlen"
			if key>=Fruit.FIRST: fruit[key-Fruit.FIRST]+=1
			elif key>=104: special[key-104]+=10
			else:
				for j in 4: units[j]+=Stock.BUNDLES[key-97][j]
		else:
			if key<=-100*b.FINISHES.size(): return "Farbe ungültig"
			var kind=base_kind(key)
			if key<0 and kind not in PAINTABLE: return "Farbe ungültig"
			if kind not in SHOP[shop] or kind>=7+Studio.ITEMS.size(): return "Artikel im anderen Laden bezahlen"
			if kind==14 and game.Progress.rank(s)<game.Lounge.LEVEL: return "Terminal erst ab Level 30"
			kinds.append(kind)
			if b.count(s,kind)+kinds.count(kind)>b.limit(s): return "Limit erreicht · "+title(kind)
	var price=total(items)
	if s.money<price: return "Zu wenig Guthaben"
	if food:
		if !game.biz.fits(s,units): return "Zu wenig Lagerplatz"
		for j in 4:
			if special[j]>Special.space(s,j+4): return "Lager voll · "+Special.ING[j+4]
		for j in 3:
			if fruit[j]>Special.capacity(s) and items.has(Fruit.FIRST+j): return "Lager voll · "+Fruit.NAMES[j]
		s.fruit=fruit
		game.biz.charge(s,price)
		game.biz.add_stock(s,units)
		for j in 4:
			if special[j]>0: Special.add(s,j+4,special[j])
		if !near_express(pos): last_checkout[2]=game.tick
	else:
		var first=s.extra.size()
		for i in items.size():
			var paint=shade(items[i])
			if paint:
				if !s.has("finishes"): s.finishes={}
				s.finishes[str(first+i)]=paint
		b.buy_cart(game,kinds)
		last_checkout[shop]=game.tick
	stamp(s,items,2 if food else shop)
	game.save()
	return ""

func answer(result):
	if paying_sb and result=="" and !cart.is_empty():
		sb_timer=4.
		sb_paid="Bezahlt   ·   %d €\nVielen Dank!"%total(cart)
	paying_sb=false
	pending=false
	if result!="":
		game.message(result)
		return
	game.message("Bezahlt · %d € · %s"%[total(cart),"Im Lager" if cart[0]>=100 else "Im Möbelinventar"])
	cart.clear()
	game.sound.play("click",.65)

func take():
	if pending: return
	if selected==-2:
		game.menu("machines")
		return
	if counter>=0:
		if cart.is_empty(): return
		paying_sb=counter==4
		pending=true
		game.shop_pay(cart.duplicate())
	elif selected>=0 and cooling.closed():
		if game.can_manage(1): cooling.open()
		else: game.message("Einkaufsrecht fehlt")
	elif selected>=0:
		if !game.can_manage(1): game.message("Einkaufsrecht fehlt")
		elif cart.size()>=12: game.message("Korb voll")
		elif !cart.is_empty() and active_store!=grocery: game.message("Zuerst den anderen Einkauf abschließen · G zurücklegen")
		elif at_limit(selected): game.message("Modelllimit erreicht")
		elif selected==14 and game.Progress.rank(game.state)<30: game.message("Terminal erst ab Level 30")
		else:
			active_store=grocery
			cart.append(variant(selected))
			game.sound.play("click",.45)

func remove_last():
	if !pending and !cart.is_empty(): game.message(title(cart.pop_back())+" zurückgelegt")

# One team stamp per store and day. Food pairs can span two receipts.
func stamp(s,items,store):
	var passbook=s.get("marktpass",{})

	if passbook.get("day",0)!=s.day:
		passbook={"day":s.day,"bits":0,"pair":0,"count":passbook.get("count",0)}
	s.marktpass=passbook
	var flag=1<<store
	if passbook.bits & flag: return
	if store==2:
		var deal=daily_pair(s.day)
		if deal[0] in items: passbook.pair|=1
		if deal[1] in items: passbook.pair|=2
		if passbook.pair!=3: return
	passbook.bits|=flag
	passbook.count+=1
	s.xp_credit+=12 if passbook.count%5==0 else 3

func refresh_boards(s):
	var book=s.get("marktpass",{})
	var bits=book.get("bits",0) if book.get("day",0)==s.day else 0
	var pair=book.get("pair",0) if book.get("day",0)==s.day else 0
	var count=book.get("count",0)
	if board_status==[s.day,bits,pair,count]: return
	board_status=[s.day,bits,pair,count]
	for j in 3:
		var task="1 Artikel kaufen"
		if j==2:
			var deal=daily_pair(s.day)
			task=("✓ " if pair&1 else "")+title(deal[0])+"\n"+("✓ " if pair&2 else "")+title(deal[1])
			var reward="Stempel erhalten" if bits&4 else "+%d XP"%(12 if count%5==4 else 3)
			boards[j].text="MARKTPASS  ·  %d/5\n"%[count%5]+task+"\n"+reward
			continue
		boards[j].text="MARKTPASS  ·  %d/5\n"%[count%5]+("Heute erledigt" if bits&(1<<j) else task+"\n+%d XP"%(12 if count%5==4 else 3))

	boards[3].text=boards[2].text

func sync_basket():
	if previous_cart==cart: return
	for i in goods.size():
		var key=cart[i] if i<cart.size() else -1
		if i<previous_cart.size() and key==previous_cart[i]: continue
		var slot=goods[i]
		slot[0].visible=key!=-1 and key<100
		if i<previous_cart.size() and previous_cart[i]>=100:
			var old=previous_cart[i]-99
			slot[old].hide()
			slot[old].queue_free()
			slot[old]=null
		if key>=100:
			if !models.has(key):
				var file="obst%d"%(key-Fruit.FIRST) if key>=Fruit.FIRST else "ware%d"%(key-100)
				if key==Freezer.DOUGH: file="teigpaket"
				models[key]=load("res://stadt/markt/"+file+".scn")
			var pack=preload("res://stadt/markt/ware7b.scn").instantiate() if key==107 and i%2==1 else models[key].instantiate()
			basket.add_child(pack)
			pack.position=slot[0].position
			pack.scale=Vector3.ONE*(1. if Fruit.FIRST<=key and key<Freezer.DOUGH else .61)
			slot[key-99]=pack
	# Rest the upper layer on the real surface below it, even when items
	# change height (e.g. milk, a fruit or the flat frozen dough tray).
	for i in range(6,cart.size()):
		var lower=goods[i-6][maxi(0,cart[i-6]-99)]
		var upper=goods[i][maxi(0,cart[i]-99)]
		var top=.022
		for mesh in lower.find_children("*","MeshInstance3D",true,false):
			var bounds=(lower.transform*mesh.transform)*mesh.get_aabb()
			top=maxf(top,bounds.end.y)
		upper.position.y=top
	previous_cart=cart.duplicate()

func update(dt):
	cooling.step(dt)
	freezer.step(game,dt)
	dough.step(game,dt)
	var s=game.state
	var eta=s.get("courier_until",-100.)-s.time-9.
	van.visible=eta<12. and eta> -9. and s.get("cargo",[]).reduce(func(n,v): return n+v,0)>=20
	if van.visible:
		for light in hazard: light.visible=fmod(s.time,.82)<.39
		var off=maxf(0.,eta-5.4)
		var away=maxf(0.,-eta-5.2)
		van.position=Vector3(-8.66+off*off*1.41-away*away*3.65,0,11.06+2.28*smoothstep(0.,2.8,off+away))
		for j in 2: shutters[j].rotation.y=(-1 if j==0 else 1)*1.76*(1.-smoothstep(4.32,5.25,absf(eta)))
	update_express(dt)
	refresh_boards(s)
	for j in showrooms.size():
		var near=game.cam.global_position.distance_squared_to(Vector3(CENTRES[j],2,28))<900.
		if showrooms[j].visible!=near: showrooms[j].visible=near
	for index in cashiers.size():
		var clerk=cashiers[index]
		if clerk.global_position.distance_squared_to(game.cam.global_position)>256.: continue
		var age=game.tick-last_checkout[index]
		var scan=smoothstep(0.,.26,age)*(1.-smoothstep(.59,1.1,age)) if age>=0. else 0.
		var hand=Vector3(.17,1.03,.31).lerp(Vector3(.5,1.16,.52),scan)
		clerk.pose_hand(Vector4(hand.x,hand.y,hand.z,.34+.66*scan))
	basket.visible=game.playing and game.page=="" and !cart.is_empty() and !game.build.active
	if basket.visible:
		basket.rotation.z=sin(game.tick*3.)*.017
		sync_basket()
	if !game.playing or game.page!="" or game.build.active or game.lesson.active: return
	selected=-1
	counter=-1
	var p=game.pos
	if cart.is_empty() and p.y<20 and p.y> -18: return
	var dir=Vector2(-sin(game.yaw),-cos(game.yaw))
	var tools=Vector2(CENTRES[1],33.86)-p
	if tools.length_squared()<4.84 and dir.dot(tools.normalized())>.76:
		selected=-2
		game.target=-11
		game.hint.show()
		game.hint.text="E · Maschinenpark   /   Besen, Sauger & Geräte"
		return
	var beans=Vector2(321.09,-29.62)-p
	if beans.length_squared()<4.84 and dir.dot(beans.normalized())>.72 and (cart.is_empty() or active_store==2):
		selected=100
		grocery=2
	var chest=dough if dir.x<0 else freezer
	if chest.near(p) and absf(dir.x)>.65 and (cart.is_empty() or active_store==2):
		if chest.amount<.92:
			game.hint.text="Tiefkühltruhe öffnet …"
			game.hint.show()
			game.target=-11
			return
		selected=Freezer.DOUGH if chest==dough else 107
		grocery=2
	var best=.72
	for j in 4:
		var spot=tills[j] if j<2 else (Deli.TILL if j==3 else Vector2(24,-28.41))
		var d=spot-p
		if !cart.is_empty() and mini(j,2)==active_store and d.length_squared()<4.5796 and d.normalized().dot(dir)>.66: counter=j
	if active_store==2 and !cart.is_empty() and near_express(p) and (EXPRESS-p).normalized().dot(dir)>.66:
		counter=4
	for item in displays:
		var delta=item[0]-p
		if delta.length_squared()>=5.76: continue
		var score=dir.dot(delta.normalized())-.072*delta.length()
		if score>best and delta.length()<2.4 and (cart.is_empty() or active_store==item[2]):
			best=score
			selected=item[1]
			grocery=item[2]
	if (cart.is_empty() or active_store==2) and p.y< -20 and p.y> -29. and p.x>18 and p.x<30:
		var ray=Vector3(dir.x*cos(game.pitch),sin(game.pitch),dir.y*cos(game.pitch))
		var eye=Vector3(p.x,1.64,p.y)
		var nearest=2.15
		for x in [19.1,21.95,26.05,28.9]:
			var face=AABB(Vector3(x-.44,.065,-27.56),Vector3(.88,1.79,5.94))
			var hit=face.intersects_ray(eye,ray)
			if hit==null or eye.distance_to(hit)>nearest: continue
			nearest=eye.distance_to(hit)
			selected=100+clampi(floori((hit.y-.074)/.449),0,3)
			grocery=2
		var pane=cooling.aim(eye,ray,nearest)
		if pane!=null:
			selected=100+clampi(floori((pane.y-.074)/.449),0,3)
			grocery=2
		var fruit=Fruit.aim(eye,ray,nearest)
		if fruit>=0:
			selected=fruit
			grocery=2
			counter=-1
	if counter>=0 or selected>=0:
		game.target=-11
		game.hint.show()
		game.hint.text=("E · Bezahlen    %d €"%total(cart) if counter>=0 else "E · %s   %d €"%[title(selected),cost(selected)])
		if counter<0 and selected>=0 and selected<100:
			var owned=game.build.count(s,selected)
			var stored=0
			var pending=0
			for piece in s.extra:
				if piece[0]==selected and piece[1]==null: stored+=1
			for key in cart:
				if base_kind(key)==selected: pending+=1
			game.hint.text+="\nAufgestellt %d · Lager %d · Korb %d · Limit %d"%[owned-stored,stored,pending,game.build.limit(s)]
		var deal=daily_pair(s.day)
		if counter==4: game.hint.text="E · SB-Kasse   /   Karte   %d €"%total(cart)
		if counter>=0 and active_store==2 and saving(s.day,cart)>0:
			game.hint.text+="\nTagesangebot · %d € gespart"%saving(s.day,cart)
		if counter<0 and selected==Freezer.DOUGH:
			game.hint.text+="\nLager %d · 16 Portionen · 0,69 € pro Portion"%game.state.pantry[2]
		elif counter<0 and selected>=Fruit.FIRST:
			var i=selected-Fruit.FIRST
			var usage=0
			for dish in 20+Special.MENU.size():
				if game.biz.fruit_for(s,dish)==i: usage+=1
			var note="%d Rezepte · +3 €"%usage if usage else "In der Obstkarte zuweisen"
			note+=" · %d Tage"%game.biz.Sides.shelf_life(s,i)
			game.hint.text+="\nLager %d · Korb %d · %s"%[s.get("fruit",[0,0,0])[i],cart.count(selected),note]
		if counter<0 and cooling.closed():
			game.hint.text="Kühlfach öffnet …" if cooling.opening() else "E · Kühlfach öffnen   /   "+title(selected)
		if counter<0 and samples.has(selected):
			game.hint.text+="\nR · Farbe wechseln   /   "+game.build.FINISHES[finishes.get(selected,0)]
		if counter<0 and selected in deal:
			var partner=deal[1-deal.find(selected)]
			game.hint.text+="\nMit "+title(partner)+" im selben Korb 2 € sparen"
		if counter<0 and selected>=26 and selected<26+benefits.size():
			game.hint.text+="\n"+benefits[selected-26]+" · einmalig"
	elif !cart.is_empty() and game.target==-1:
		game.hint.show()
		game.hint.text="Zur Kasse   ·   "+["Wohnwerk","Bauhof","Supermarkt"][active_store]
