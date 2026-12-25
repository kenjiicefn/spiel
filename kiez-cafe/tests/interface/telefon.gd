extends SceneTree
# Opens every phone app, sends real orders from it and checks messages, keys and layout.
func _initialize(): run.call_deferred()
var g
func press(code):
	var e=InputEventKey.new()
	e.keycode=code
	e.pressed=true
	g._input(e) if g.has_method("_input") else g._unhandled_input(e)
func click(text):
	for b in g.screens.root.get_children():
		if b is Button and b.text==text and !b.is_queued_for_deletion() and !b.disabled:
			b.pressed.emit()
			return true
	return false
func inside():
	var P=g.screens.phone
	var frame=Rect2(P.X-12,P.Y-12,P.W+24,P.H+24)
	for c in g.screens.root.get_children():
		if c.is_queued_for_deletion() or !(c is Label or c is Button): continue
		assert(frame.encloses(Rect2(c.position,c.size)),"%s %s"%[c.text,c.position])
		var width=c.get_theme_font("font").get_string_size(c.text,HORIZONTAL_ALIGNMENT_LEFT,-1,c.get_theme_font_size("font_size")).x
		if c is Label and (c.autowrap_mode or c.clip_text): continue
		assert(width<=c.size.x+1.,"zu breit: %s"%c.text)
func keys():
	press(KEY_ESCAPE)
	assert(g.page=="phone" and g.screens.phone.app=="")
	press(KEY_ESCAPE)
	assert(g.page=="")
	press(KEY_H)
	press(KEY_H)
	assert(g.page=="")
	# A movement key on H keeps its meaning.
	var old=g.controls.keys.duplicate()
	g.controls.keys[0]=KEY_H
	press(KEY_H)
	assert(g.page=="")
	g.controls.keys=old
func run():
	g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	var u=g.screens
	var phone=u.phone
	var s=g.state
	phone.toggle(g)
	assert(g.page=="phone" and phone.app=="")
	inside()
	for app in phone.APPS:
		phone.show(u,app[0])
		assert(phone.app==app[0] and u.root.get_child_count()>8)
		inside()
	# The key itself lives in main.gd and arrives with the kern category.
	if FileAccess.get_file_as_string("res://main.gd").contains("==KEY_H"): keys()
	else: g.menu("")
	# Order milk with one tap.
	s.money=500
	s.pantry=[9,1,6,3]
	s.crew=[1,2,0]
	s.care=1
	s.minute=600.
	phone.seen.clear()
	assert(phone.messages(g).any(func(m): return m[1]=="Lager" and m[4]))
	assert(phone.unread(g)>0)
	g.menu("phone")
	phone.show(u,"nachrichten")
	inside()
	assert(phone.unread(g)==0)
	phone.show(u,"einkauf")
	var price=g.biz.unit_price(2)
	price+=g.biz.delivery_fee(price)
	assert(click("%d €"%price))
	assert(s.shipment==2 and s.money==500-price)
	phone.show(u,"einkauf")
	inside()
	assert(click("Weg zur Warenannahme zeigen") and g.page=="" and g.destination==12)
	# Credit and repayment.
	g.menu("phone")
	phone.show(u,"bank")
	var money=s.money
	assert(click("100 € leihen") and s.debt==100 and s.money==money+100)
	phone.show(u,"bank")
	assert(click("100 € tilgen") and s.debt==0 and s.money==money)
	# Roster and holiday.
	phone.show(u,"team")
	inside()
	assert(click(g.biz.M.SHIFTS[0]+"  ›") and s.roster[0]==1)
	phone.show(u,"team")
	assert(click("Urlaub  12 €") and s.leave_until[0]==s.day+1)
	assert(phone.entries(g,s.day+1).any(func(e): return e[0]=="Mika im Urlaub"))
	# Forecast equals the weather the game really picks.
	for day in range(1,60):
		var copy={"day":day}
		assert(phone.forecast(day)==posmod(day*7+g.biz.M.season(copy),3))
	# Event decision, long values and full state stay inside the frame.
	var E=phone.events(g)
	if E!=null:
		for id in E.LIST.size():
			E.announce(s,id,s.day+1)
			assert(phone.messages(g)[0][6]=="ereignis")
			phone.show(u,"nachrichten")
			inside()
			phone.show(u,"kalender")
			inside()
	s.money=-1234567
	s.debt=500
	s.sales=99999
	s.expenses=99999
	s.payroll=99999
	s.ratings=123456
	s.stars_total=500000
	s.complaints=99
	s.lost_today=99
	s.refund=999
	s.wear=100
	s.morale=[10,10,10,10]
	s.pantry=[900,900,900,900]
	for app in [""]+phone.APPS.map(func(a): return a[0]):
		phone.show(u,app)
		inside()
	# Guests without rights only read.
	s.sick=1
	for i in 40:
		phone.turn(u,1)
	phone.show(u,"nachrichten")
	inside()
	assert(phone.key(g)!="")
	# Only shared state is read, nothing new is stored.
	assert(!s.has("phone"))
	print("TELEFON OK")
	quit()
