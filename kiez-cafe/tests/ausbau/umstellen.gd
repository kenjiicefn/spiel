extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.terrace=true
	s.level=true
	g._process(.01)
	var b=g.build
	assert(g.city.fixed_nodes.size()==7)
	for id in range(4,11):
		b.begin(g,10000+id)
		assert(b.held==10000+id)
		b.finish(g)
	s.tables[4]=s.time
	b.begin(g,10004)
	assert(!b.active)
	s.tables[4]=-1.
	for data in [[10004,Vector2(7.5,1.5),1],[10008,Vector2(3.75,7.5),0],[10019,Vector2(3.5,-1.25),0],[10011,Vector2(.25,-1.25),0],[10012,Vector2(1.,-3.5),0]]:
		g.pos=data[1]+Vector2(0,2.)
		g.yaw=0.
		b.begin(g,data[0])
		b.reach=2.
		b.turns=data[2]
		b.place(g)
		assert(b.held==-1,str([data[0],b.reason]))
		b.finish(g)
	assert(g.guests.TABLES[4]==Vector2(7.5,1.5))
	assert(g.guests.TABLES[8]==Vector2(3.75,7.5))
	assert(g.city.support(Vector2(3.75,7.5))==.86)
	g.refresh_stations()
	assert(g.POINTS[3].is_equal_approx(g.FRONT[3]+Vector2(.65,-.25)))
	assert(g.city.board_mount.position.is_equal_approx(Vector3(1.,2.88,-3.5)))
	g.pos=Vector2(4.,-7.5)
	b.begin(g,10013)
	var key=InputEventKey.new()
	key.keycode=KEY_X
	key.pressed=true
	b.handle(g,key)
	assert(!g.city.dry_rack.visible)
	b.begin(g,10013)
	g.yaw=PI/2
	b.reach=1.5
	b.turns=2
	b.place(g)
	assert(g.city.dry_rack.visible and g.city.rack_center==Vector2(2.5,-7.5))
	g.save()
	g.start(false)
	assert(g.state.fixtures.size()==6 and g.state.fixtures[19][0]==Vector2(3.5,-1.25))
	assert(g.state.fixtures[13][1]==2)
	print("UMSTELLEN OK")
	quit()
