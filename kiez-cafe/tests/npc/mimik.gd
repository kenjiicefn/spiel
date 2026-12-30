extends SceneTree
# Faces react: smile with the meal, frown while waiting too long, table talk in turns.
# Clothes hang free of the legs and every figure keeps its head and hands.
func _initialize(): run.call_deferred()
func run():
	var P=load("res://npc/person.gd")
	for j in 5:
		var both=0
		var spoken=[0,0]
		for k in 400:
			var s={"time":k*.1}
			var a=P.chat(s,j,true)
			var b=P.chat(s,j,false)
			spoken[0]+=int(a>0.)
			spoken[1]+=int(b>0.)
			both+=int(a>0. and b>0.)
		assert(both==0 and spoken.min()>100)
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var a=g.people[0]
	a.walk_step=.1
	for i in 30: a.interact(s,0,g.guests)
	assert(is_equal_approx(a.feeling,a.calm) and a.speaking==0.)
	s.open=true
	s.sold=0
	s.lost=0
	s.time=100.
	s.arrive=90.
	s.waiting=40.
	for i in 30: a.interact(s,0,g.guests)
	assert(a.feeling<-.5 and a.fabric.get_shader_parameter("mood")==a.feeling)
	s.arrive=99.
	s.waiting=0.
	for i in 30: a.interact(s,0,g.guests)
	assert(a.feeling>=.45 and a.speaking==1.)
	for id in 19:
		var model=load("res://npc/atelier/%d.scn"%id).instantiate()
		var mesh=model.get_node("Body").mesh
		assert(mesh.has_meta("kleidung"))
		var arrays=mesh.surface_get_arrays(0)
		var small=model.get_node("Cloth").get_aabb().position.y<1.36
		var knee=.435 if small else .47
		var ankle=.088 if small else .092
		var wide=[INF,-INF]
		var shoe=[INF,-INF]
		var hands=0
		for k in arrays[Mesh.ARRAY_VERTEX].size():
			var v=arrays[Mesh.ARRAY_VERTEX][k]
			assert(v.is_finite() and absf(arrays[Mesh.ARRAY_NORMAL][k].length()-1.)<.02)
			if arrays[Mesh.ARRAY_TEX_UV][k].y<.5:
				hands+=int(v.y<(.86 if small else .9))
				continue
			if v.x>0. and v.y>ankle+.03 and v.y<knee-.1: wide=[minf(wide[0],v.x),maxf(wide[1],v.x)]
			if v.x>0. and v.y<.03: shoe=[minf(shoe[0],v.x),maxf(shoe[1],v.x)]
		assert(wide[0]>=0. and wide[1]-wide[0]>.13 and shoe[0]<INF and hands>1000,str(id,wide,hands))
		model.free()
	print("MIMIK OK")
	g.queue_free()
	quit()
