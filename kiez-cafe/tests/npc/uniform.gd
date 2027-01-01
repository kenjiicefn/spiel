extends SceneTree
# The team wears one soft apron. It gets every step of the legs and nothing of
# the old stiff one is left on the figures.
func _initialize(): run.call_deferred()
func run():
	var Human=load("res://npc/person.gd")
	for id in range(12,17):
		var a=Human.new()
		root.add_child(a)
		a.build(5,id)
		assert(a.apron and a.has_node("Uniformschuerze"),"%d has no apron"%id)
		for part in ["Base","Metal"]:
			if a.has_node(part): assert(a.get_node(part).get_aabb().position.y>1.35,"%d still wears the old %s"%[id,part])
		for k in 20:
			a.position.x+=.05
			a.walk(.05,1.)
			if k>4: assert(a.previous_stride.length()>.1)
			assert(a.apron.get_shader_parameter("stride")==a.previous_stride)
		a.queue_free()
	for id in 12:
		var guest=Human.new()
		root.add_child(guest)
		guest.build(id)
		assert(!guest.apron and !guest.has_node("Uniformschuerze"))
		guest.queue_free()
	# Helpers without a name are dressed like the team.
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	for k in 80: g._process(.05)
	assert(g.team.express_people.is_empty() or g.team.express_people[2].apron)
	assert(!g.team.runner or g.team.runner.apron)
	print("UNIFORM OK")
	quit()
