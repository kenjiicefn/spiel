extends SceneTree
# Presses random enabled buttons on every page while days pass. Any script error
# is printed by the engine, broken state values stop the run here.
static var PAGES=(["zuhause","zuhause"] if ResourceLoader.exists("res://interface/zuhause.gd") else [])+["kaffee","netz","richtung","eigenschaften","market","desk","buy","team","finance","recipes","expand","board","projects","atelier","layout","decor","journal","phone","ereignis","erfolge","abgaben","hausrezept","karriere","stamm","winter","wartung","schichten","leitung","machines","estate","bath","production","moebel","viertel","security","technik","teamroom","rechte","baking","depot","coffee","oven","pay","terminal","table_menu","marktkorb","finden","handbook","stellplan","desktop","","pause","options","figur"]
const SKIP=["Hauptmenü","Beenden","Löschen","Spiel beenden","Vollbild","Speichern & Hauptmenü","Zum Hauptmenü"]
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	var number=int(OS.get_environment("KIEZ_SEED")) if OS.has_environment("KIEZ_SEED") else 1
	seed(number)
	if number%2: g.Service.admin(g)
	else:
		g.shot=true
		g.start(false)
		g.lesson.active=false
		g.state.money=5000
	g.menu("")
	var rounds=int(OS.get_environment("KIEZ_ROUNDS")) if OS.has_environment("KIEZ_ROUNDS") else 160
	var pressed=0
	for i in rounds:
		var page=PAGES[randi()%PAGES.size()]
		if page=="production": g.target=50+randi()%4
		g.menu(page)
		g._process(.05)
		for n in randi_range(1,4):
			var options=[]
			for b in g.screens.root.find_children("*","Button",true,false):
				if b.disabled or b.is_queued_for_deletion() or !b.is_visible_in_tree(): continue
				if SKIP.any(func(t): return b.text.contains(t)): continue
				options.append(b)
			if options.is_empty(): break
			var b=options[randi()%options.size()]
			if OS.has_environment("KIEZ_LAUT"): print(i," ",g.page," → ",b.text)
			b.pressed.emit()
			pressed+=1
			if !g.playing: break
			g._process(.05)
		if !g.playing:
			g.start(false)
			g.lesson.active=false
		if g.build.active: g.build.finish(g)
		if randf()<.3: g.menu("")
		for k in 6: g._process(.1)
		var s=g.state
		if randf()<.05: s.minute=1199.
		if s.minute>=1200. and !s.open and randf()<.4: g.send(11)
		if s.minute>=1200. and s.open: g.send(11)
		if i%25==0: await process_frame
		assert(typeof(s.money)==TYPE_INT,"Geld ist keine Ganzzahl")
		for v in s.pantry+s.stock: assert(v>=0 and typeof(v)==TYPE_INT,"Bestand %s"%[v])
		assert(s.debt>=0 and s.debt<=500)
		assert(is_finite(s.time) and g.pos.is_finite())
	print("ZUFALL OK   %d Klicks, Tag %d"%[pressed,g.state.day])
	quit()
