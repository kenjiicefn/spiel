extends SceneTree
# Walks to random places in every room, presses random keys there and clicks
# through whatever opens. Script errors are printed by the engine. KIEZ_SEED,
# KIEZ_ROUNDS and KIEZ_LAUT as in zufall.gd.
const SKIP=["Hauptmenü","Beenden","Löschen","Spiel beenden","Vollbild","Speichern & Hauptmenü","Zum Hauptmenü"]
const BOX=[[-210,-10,-190,10],[88,-14,112,8],[300,22,345,46],[300,-36,345,-20],[0,-40,45,-20],[-12,-20,0,-5],[-60,8,-12,46],[45,-20,90,46],[0,20,48,60],[-6,-5,12,10],[-6,-5,12,10],[595,-8,606,8],[655,-8,666,8],[715,-8,726,8],[775,-8,786,8],[835,-8,846,8],[895,-8,906,8],[955,-8,966,8],[1015,-8,1026,8],[1075,-8,1086,8],[1135,-8,1146,8]]
func _initialize(): run.call_deferred()
func key(g,c):
	var e=InputEventKey.new(); e.keycode=c; e.physical_keycode=c; e.pressed=true; g._input(e)
func run():
	var number=int(OS.get_environment("KIEZ_SEED")) if OS.has_environment("KIEZ_SEED") else 1; seed(number)
	var g=load("res://game.tscn").instantiate(); root.add_child(g); g.set_process(false); g.shot=true; g.start(false); g.lesson.active=false
	if number%2: g.Service.admin(g)
	else: g.state.money=60000
	g.menu("")
	for q in g.state.net.places.size(): if number%2: g.state.net.places[q].merge({"kind":1,"size":3,"staff":2,"lead":-1,"ready":0,"rep":50},true)
	var keys=[KEY_E,KEY_E,KEY_E,KEY_E,KEY_E,KEY_F,KEY_G,KEY_Q,KEY_B,KEY_H,KEY_V,KEY_TAB,KEY_L,KEY_M,KEY_R,KEY_SPACE,KEY_ESCAPE,KEY_X,KEY_C]
	var hits={}
	for i in (int(OS.get_environment("KIEZ_ROUNDS")) if OS.has_environment("KIEZ_ROUNDS") else 160):
		var box=BOX[randi()%BOX.size()]
		for k in 60:
			var p=Vector2(randf_range(box[0],box[2]),randf_range(box[1],box[3]))
			if g.city.allowed(p): g.pos=p; break
		g.yaw=randf()*TAU; g.pitch=randf_range(-.9,.2)
		for k in 24:
			g._process(.02)
			if g.target!=-1 and (hits.get(g.target,0)<40 or k>20): break
			g.yaw=randf()*TAU; g.pitch=randf_range(-.9,.1)
			if k%4==3:
				for z in 30:
					var p=Vector2(randf_range(box[0],box[2]),randf_range(box[1],box[3]))
					if g.city.allowed(p): g.pos=p; break
		for n in randi_range(1,5):
			var c=keys[randi()%keys.size()]
			if c==KEY_E: hits[g.target]=hits.get(g.target,0)+1
			if OS.has_environment("KIEZ_LAUT"): print(i," ",g.pos," ziel ",g.target," ",OS.get_keycode_string(c)," ",g.page)
			key(g,c)
			g._process(.05)
			if g.page!="" and randf()<.6:
				var options=[]
				for b in g.screens.root.find_children("*","Button",true,false):
					if b.disabled or b.is_queued_for_deletion() or !b.is_visible_in_tree(): continue
					if SKIP.any(func(t): return b.text.contains(t)): continue
					options.append(b)
				if options:
					var b=options[randi()%options.size()]
					if OS.has_environment("KIEZ_LAUT"): print("   klick ",g.page," ",b.text)
					b.pressed.emit(); g._process(.05)
			if !g.playing: g.start(false); g.lesson.active=false
		if g.build.active and randf()<.7: g.build.finish(g)
		if randf()<.7: g.menu("")
		if g.seat_camera!=null and randf()<.5: g.toggle_seat("")
		for k in 4: g._process(.1)
		var s=g.state
		if randf()<.03: s.minute=1199.
		if s.minute>=1200.: g.send(11)
		if s.money<300: s.money+=5000
		if i%20==0: await process_frame
		assert(is_finite(s.time) and g.pos.is_finite())
		for v in s.pantry+s.stock: assert(v>=0 and typeof(v)==TYPE_INT,"Bestand %s"%[v])
	assert(hits.size()>6,str(hits))
	print("WELTKLICK OK   Tag %d, %d verschiedene Ziele"%[g.state.day,hits.size()])
	quit()
