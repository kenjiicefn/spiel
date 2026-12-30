extends SceneTree
# The oven with the grill and the milk bar can stand at any wall of the rear
# kitchen. Staff, pass and recipes follow, doors and walkways stay open.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var b=g.build
	var P=g.Ausbau
	var K=g.city.kitchen
	# The front kitchen keeps the oven in its row.
	g.city.arrange(s,g.guests)
	assert(g.city.appliances.transform==Transform3D.IDENTITY)
	assert(K.placement_error(g,0,K.HOMES[0][0],3,[])!="")
	s.level=true
	s.machines.fill(true)
	P.install_kitchen(s)
	g.city.wing.refresh(s)
	g._process(.02)
	# Nothing moves for existing cafes.
	assert(g.city.appliances.transform.is_equal_approx(Transform3D(Basis(Vector3.UP,-PI/2),Vector3(-5.06,0,-10.51))))
	assert(K.counter.global_transform.is_equal_approx(Transform3D(Basis(Vector3.UP,PI),Vector3(5.92,0,-5.86))),str(K.counter.global_transform))
	for k in 2:
		assert(K.placement_error(g,k,K.HOMES[k][0],K.HOMES[k][1],[])=="",K.placement_error(g,k,K.HOMES[k][0],K.HOMES[k][1],[]))
		assert(P.block_error(g,k,K.HOMES[k])=="",P.block_error(g,k,K.HOMES[k]))
		assert(!g.city.allowed(K.HOMES[k][0]))
	# Aim at the oven and pick it up.
	b.active=true
	g.pos=Vector2(-2.6,-7.5)
	g.yaw=-PI/2.
	g.pitch=-.3
	b.step(g)
	assert(b.focus==b.BLOCKS,str(b.focus))
	b.begin(g,b.focus)
	assert(b.held==b.BLOCKS and !g.city.appliances.visible and !g.team.line.visible)
	# In front of the storage cupboards beside the door.
	g.pos=Vector2(-7.5,-8.5)
	g.yaw=PI
	b.reach=2.3
	b.step(g)
	assert(b.turns==2 and b.reason=="",str([b.point,b.turns,b.reason]))
	var spot=[b.point,b.turns]
	b.place(g)
	b.finish(g)
	g._process(.02)
	assert(g.city.appliances.visible and g.team.line.visible)
	assert(s.fixtures[24]==spot)
	assert(!g.city.allowed(spot[0]) and g.city.allowed(Vector2(-1.2,-7.5)))
	# Work place, grill, pass and the grill of the crew came along.
	assert(g.POINTS[2].distance_to(spot[0])<.7 and g.grill_point.distance_to(spot[0])<1.2)
	assert(g.team.line.global_transform.is_equal_approx(g.city.appliances.global_transform))
	var pickup=g.dispatch.source(g,2)
	assert(pickup.y<spot[0].y and g.city.allowed(pickup),str(pickup))
	var plate=g.dispatch.plate_point(g,2)
	assert(Vector2(plate.x,plate.z).distance_to(pickup)<1.2,str([plate,pickup]))
	# Walls, door, corners, shelves, people and running work are protected.
	var wrong=[[0,Vector2(-4.,-10.),0],[0,Vector2(-5.2,-6.1),2],[0,Vector2(-.3,-14.2),0],[0,Vector2(-.76,-11.9),3],[0,Vector2(-.76,-6.),3],[1,Vector2(-7.,-5.64),2],[1,Vector2(-5.,-5.64),2]]
	for bad in wrong: assert(K.placement_error(g,bad[0],bad[1],bad[2],[])!="",str(bad))
	assert(K.placement_error(g,0,spot[0],spot[1],[spot[0]+Vector2(0,-.8)])=="Jemand steht im Weg")
	s.jobs[3]=3.
	assert(K.placement_error(g,0,K.HOMES[0][0],3,[])=="Gerät arbeitet noch")
	s.jobs[3]=0.
	# The place survives saving.
	g.save()
	g.start(false)
	s=g.state
	g._process(.02)
	assert(K.places[0]==spot and s.fixtures[24]==spot)
	# Whatever is accepted, staff reach every device and the oven.
	var way=preload("res://npc/wege.gd").new()
	way.city=g.city
	way.service=true
	seed(11)
	var moved=0
	var walls={}
	for attempt in 900:
		var k=randi()%2
		var place=K.snap(k,Vector2(randf_range(-8.9,-.1),randf_range(-14.8,-5.5)))
		if K.placement_error(g,k,place[0],place[1],[])!="": continue
		if P.block_error(g,k,place)!="": continue
		s.fixtures[24+k]=place
		g.city.arrange(s,g.guests)
		moved+=1
		walls[[k,place[1]]]=true
		if moved%4==0:
			way.routes.clear()
			way.floor_cells.clear()
			for goal in s.sites.map(func(p): return p+Vector2(0,.9))+[g.city.station_point(Vector2(2.72,-3.1)),g.city.station_point(Vector2(3.8,-3.18)),g.dispatch.source(g,2)]:
				assert(!way.path([P.DOOR,goal]).is_empty(),str([goal,K.places,s.sites]))
		if moved>=60: break
	assert(moved>=40 and walls.size()>=6,str([moved,walls]))
	print("KUECHENBLOCK OK ",moved," ",walls.size())
	quit()
