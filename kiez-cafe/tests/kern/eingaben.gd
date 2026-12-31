extends SceneTree
# Random keys, clicks and places for two short sessions, one new and one fully
# built. Nothing may break and the state has to stay plausible and storable.
# SEED and STEPS allow longer runs by hand.
const KEYS=[KEY_E,KEY_E,KEY_E,KEY_Q,KEY_F,KEY_G,KEY_R,KEY_T,KEY_X,KEY_Z,KEY_C,KEY_K,KEY_B,KEY_V,KEY_L,KEY_M,KEY_TAB,KEY_H,KEY_P,KEY_F1,KEY_F2,KEY_F3,KEY_ESCAPE,KEY_ESCAPE,KEY_SPACE,KEY_UP,KEY_DOWN,KEY_LEFT,KEY_RIGHT,KEY_ENTER]
# Leaves the session, the machine or the network alone.
const SKIP=["beenden","verlassen","update","hosten","beitreten","koop","mehrspieler","netz","laden","ordner","hauptmen","neues spiel","neu anfangen","löschen"]
var rng=RandomNumberGenerator.new()

func _initialize(): run.call_deferred()

func press(code):
	for down in [true,false]:
		var e=InputEventKey.new()
		e.keycode=code
		e.physical_keycode=code
		e.pressed=down
		root.push_input(e)
		await process_frame

func lowest(value):
	var least=0.
	if value is Array:
		for v in value: least=minf(least,lowest(v))
	elif value is int or value is float:
		assert(is_finite(value))
		least=value
	return least

func run():
	var steps=int(OS.get_environment("STEPS")) if OS.has_environment("STEPS") else 260
	var start=int(OS.get_environment("SEED")) if OS.has_environment("SEED") else 20
	for round_ in 2:
		rng.seed=start+round_
		var g=load("res://game.tscn").instantiate()
		root.add_child(g)
		for i in 3: await process_frame
		if round_: g.Service.admin(g)
		else:
			g.start(false)
			g.lesson.active=false
			g.menu("")
		var clicks=0
		for step in steps:
			var what=rng.randi()%10
			if what<3: await press(KEYS[rng.randi()%KEYS.size()])
			elif what<8 and g.page!="":
				var list=g.ui.find_children("*","BaseButton",true,false).filter(func(b):
					var title=(str(b.get("text"))+b.tooltip_text).to_lower()
					return b.is_visible_in_tree() and !b.disabled and !SKIP.any(func(w):return w in title))
				if list.is_empty(): await press(KEY_ESCAPE)
				else:
					clicks+=1
					list[rng.randi()%list.size()].pressed.emit()
			elif what==8:
				for t in 40:
					var p=Vector2(rng.randf_range(-12,40),rng.randf_range(-29,38))
					if rng.randi()%4==0: p=Vector2(rng.randf_range(94,112),rng.randf_range(-14,6))
					elif rng.randi()%4==0: p=Vector2(rng.randf_range(-206,-186),rng.randf_range(-20,0))
					if g.city.allowed(p):
						g.pos=p
						break
			else: g.state.money+=200
			for i in rng.randi_range(1,6): await process_frame
		assert(clicks>steps/10)
		var s=g.state
		for key in ["money","stock","pantry","skills","machines","minute","day","level","sold","lost","fruit"]:
			if s.has(key): assert(lowest(s[key])>=0,key+" "+str(s[key]))
		assert(g.Profiles.valid(s))
		# The state survives its way through the save format.
		var copy=bytes_to_var(var_to_bytes(s))
		assert(copy.hash()==s.duplicate(true).hash())
		print("EINGABEN ",round_," Klicks ",clicks," Tag ",s.day)
		g.queue_free()
		for i in 3: await process_frame
	print("EINGABEN OK")
	quit()
