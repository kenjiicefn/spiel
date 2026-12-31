extends SceneTree
# The title shows the café that was played last and leads straight back to it.
func _initialize(): run.call_deferred()
func find(g,title):
	for b in g.panel.find_children("*","Button",true,false):
		if b.get_meta("titel","")==title: return b
	return null
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	for i in g.Profiles.SLOT_COUNT: g.Profiles.erase_slot(i)
	g.menu("home")
	g._process(.02)
	assert(g.staged and !g.playing and g.Titel.latest(g.Profiles)==-1)
	assert(find(g,"Café eröffnen") and !find(g,"Weiterspielen"))
	# The picture never becomes a save.
	g.save()
	assert(g.Titel.latest(g.Profiles)==-1)
	g.lesson.seen=true
	g.slot=4
	g.start(false)
	assert(!g.state.terrace and g.state.minute<DUSK_LIMIT)
	g.state.money=777
	g.state.day=9
	g.state.brand="Zur Linde"
	g.leave()
	assert(g.Titel.latest(g.Profiles)==4)
	var before=FileAccess.get_file_as_bytes(g.Profiles.filename(4))
	g._process(.02)
	assert(g.state.brand=="Zur Linde" and g.state.evening and g.state.day==9)
	for i in 60: g._process(.1)
	assert(g.people.all(func(p): return p.position.distance_to(Vector3.ZERO)<200.))
	assert(before==FileAccess.get_file_as_bytes(g.Profiles.filename(4)))
	assert(g.cam.position.z>10.,"von der Straße")
	g.menu("home")
	var on=find(g,"Weiterspielen")
	assert(on)
	on.pressed.emit()
	assert(g.playing and g.slot==4 and g.state.money==777 and g.state.day==9 and !g.state.evening)
	g.leave()
	# Every page of the title leads back.
	for page in ["slots","freunde","lobby","join","options","figur","handbook"]:
		g.menu(page)
		g._process(.02)
		var texts=g.panel.find_children("*","Button",true,false).map(func(b): return b.text)
		assert(texts.any(func(t): return "Zurück" in t or "Verwerfen" in t or t in ["×","✕"]),str(page,texts))
	g.Profiles.erase_slot(4)
	print("STARTMENUE OK")
	g.queue_free()
	quit()
const DUSK_LIMIT=700
