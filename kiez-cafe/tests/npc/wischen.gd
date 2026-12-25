extends SceneTree
# Jule bends over the table, keeps the cloth on the top and stands up again.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.menu("")
	var s=g.state
	var team=g.team
	s.time=200.
	s.arrive=9999.
	s.open=true
	s.care=1
	s.crumbs=[]
	s.sweep=1e9
	s.tables.fill(-1.)
	s.tables[0]=s.time-30.
	var table=g.guests.TABLES[0]
	var wiped=0
	var before=s.care_count
	var turned=0.
	var last=team.jule.rotation.y
	for i in 1200:
		g._process(.04)
		if i>2: turned=maxf(turned,absf(angle_difference(last,team.jule.rotation.y)))
		last=team.jule.rotation.y
		if team.wiping>.98:
			wiped+=1
			var p=team.cloth.global_position
			assert(Vector2(p.x,p.z).distance_to(table)<.6 and absf(p.y-team.TABLE_TOP)<.01)
			assert(!team.mop.visible and !team.vacuum.visible)
			var hand=team.jule.fabric.get_shader_parameter("reach")
			var palm=team.jule.global_transform*Vector3(hand.x,hand.y,hand.z)
			assert(palm.distance_to(p)<.09)
			assert(absf((team.jule.global_transform*team.jule.shadow.position).y)<.03)
		if s.care_count>before and team.wiping==0.: break
	assert(wiped>8 and s.tables[0]<0. and team.wiping==0. and absf(team.jule.rotation.x)<.03 and !team.cloth.visible)
	assert(turned<1.2)
	print("WISCHEN OK")
	quit()
