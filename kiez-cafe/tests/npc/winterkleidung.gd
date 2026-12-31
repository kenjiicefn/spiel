extends SceneTree
# Guests and passers-by wrap up in winter and put it all away in spring.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var figures=g.passers+g.people
	var wrapped=func(): return figures.filter(func(a): return "knitwear" in a and !a.knitwear.is_empty()).size()
	g.state.day=15
	g._process(.02)
	assert(wrapped.call()==0)
	g.state.day=22
	for i in 3: g._process(.02)
	assert(wrapped.call()>=g.passers.size())
	for a in figures:
		if !("knitwear" in a): continue
		var hats=a.knitwear.filter(func(piece): return piece.name.begins_with("Strickmuetze"))
		assert(hats.size()<=1 and a.knitwear.size()<=2)
		for hat in hats: assert(a.face_parts.has(hat))
	g.state.day=29
	for i in 3: g._process(.02)
	assert(wrapped.call()==0)
	# Named staff keep their work clothes.
	var staff=load("res://npc/person.gd").new()
	root.add_child(staff)
	staff.build(3,15)
	staff.bundle(true)
	assert(staff.knitwear.is_empty())
	print("WINTERKLEIDUNG OK")
	quit()
