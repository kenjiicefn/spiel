extends SceneTree
# Plays the trial shift with nothing but looking, E and the buttons on screen,
# following the texts in the panel on the left.
var g

func _initialize(): run.call_deferred()

func tick(t):
	for i in ceili(t/.05): g._process(.05)

func press(code):
	var e=InputEventKey.new()
	e.keycode=code
	e.physical_keycode=code
	e.pressed=true
	g._input(e)
	tick(.1)

func look(at):
	tick(.05)
	var to=at-g.cam.global_position
	g.yaw=atan2(-to.x,-to.z)
	g.pitch=atan2(to.y,Vector2(to.x,to.z).length())
	tick(.1)

func click(word):
	for b in g.screens.root.find_children("*","Button",true,false):
		if word=="" and b.text!="": continue
		if !b.is_queued_for_deletion() and !b.disabled and (b.text.begins_with(word) or (word!="" and b.tooltip_text.begins_with(word))):
			b.pressed.emit()
			tick(.1)
			return true
	return false

func names(): return g.screens.root.find_children("*","Button",true,false).filter(func(b): return !b.is_queued_for_deletion()).map(func(b): return b.text)

func run():
	g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	await process_frame
	g.lesson.begin(g,true)
	assert(click("Probeschicht starten"))
	var s=g.state
	assert(g.lesson.stage==0)
	look(Vector3(g.FRONT[0].x,1.3,-4.4))
	press(KEY_E)
	assert(g.page=="coffee" and click("1 × "))
	g.resume()
	tick(14.)
	assert(g.lesson.stage==1 and s.stock[0]==1)
	# Pick the cup up, where the marker shows it.
	var cup=g.lesson.cup(g)
	g.pos=Vector2(cup.x,-3.05)
	look(cup-Vector3.UP*.2)
	press(KEY_E)
	assert(s.hands.get(1)==0)
	g.pos=g.POINTS[3]+Vector2(0,-1.3)
	look(Vector3(g.POINTS[3].x,1.2,g.POINTS[3].y))
	press(KEY_E)
	assert(s.hands.is_empty() and g.pass_desk.ready(g))
	press(KEY_E)
	assert(g.page=="pay")
	assert(!click("Bar kassieren"))
	assert(click(""))
	assert(click("Bar kassieren"))
	tick(.5)
	print("Verkauft ",s.sold," Seite ",g.page," Stufe ",g.lesson.stage)
	assert(s.sold==1 and g.lesson.stage==2)
	# Office, purchasing, one box of house blend.
	press(KEY_M)
	assert(click("Einkauf"))
	assert(click("+"))
	assert(click("Bestellen"))
	assert(s.shipment>=0 and g.lesson.stage==3 and g.page=="")
	tick(s.arrival-s.time+8.)
	g.pos=g.POINTS[12]+Vector2(0,1.2)
	look(Vector3(g.POINTS[12].x,.4,g.POINTS[12].y))
	press(KEY_E)
	assert(s.carrier==1 and g.lesson.stage==4)
	g.pos=g.POINTS[13]+Vector2(-1.1,0)
	look(Vector3(g.POINTS[13].x,1.2,g.POINTS[13].y))
	press(KEY_E)
	assert(s.delivery_count==1 and g.page=="graduation")
	assert(click("Café eröffnen"))
	assert(!g.lesson.active and g.playing and g.state.sold==0)
	print("PROBESCHICHT OK")
	quit()
