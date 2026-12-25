extends SceneTree
# Shelf bays and pallets can be picked up, turned, moved and saved with their boxes.
func _initialize(): run.call_deferred()
func bounds(node):
	var box=null
	for m in node.find_children("*","MeshInstance3D",true,false):
		var part=node.global_transform.affine_inverse()*m.global_transform*m.get_aabb()
		box=part if box==null else box.merge(part)
	return box
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	g._process(.02)
	var s=g.state
	var b=g.build
	var bays=g.city.wing.salon.bays
	assert(g.city.wing.salon.store_extension.is_visible_in_tree())
	# The blocked footprint matches the visible model.
	for k in bays.pieces.size():
		var box=bounds(bays.pieces[k])
		var half=bays.span(k,0)
		assert(absf(box.position.x)<half.x+.14 and box.end.x<half.x+.14 and absf(box.position.z)<half.y+.14 and box.end.z<half.y+.14,str([k,box]))
		assert(!g.city.allowed(bays.placements[k][0]))
		assert(bays.placement_error(k,bays.HOMES[k],0,[])=="",str(k)+bays.placement_error(k,bays.HOMES[k],0,[]))
	# Aim at the middle bay on the left and move it into the empty front room.
	g.pos=Vector2(2.6,-16.31)
	g.yaw=PI/2.
	g.pitch=-.3
	b.active=true
	b.step(g)
	assert(b.focus==b.HALL+1,str(b.focus))
	b.begin(g,b.focus)
	assert(b.held==b.HALL+1)
	g.pos=Vector2(3.4,-12.6)
	b.reach=2.75
	b.step(g)
	assert(b.reason=="",b.reason)
	assert(is_equal_approx(b.point.x,.62),str(b.point))
	var spot=b.point
	b.place(g)
	b.finish(g)
	g._process(.02)
	assert(bays.pieces[1].position.is_equal_approx(Vector3(spot.x,0,spot.y)))
	assert(!g.city.allowed(spot) and g.city.allowed(Vector2(.9,-16.31)))
	# Boxes and labels moved along with it.
	for entry in g.city.wing.salon.cartons:
		if entry[2] in [2,3] and entry[1]<4: assert(entry[0].global_position.distance_to(Vector3(spot.x,entry[0].global_position.y,spot.y))<.9)
	# Doors, ramp and the walkway stay open.
	for bad in [[Vector2(4.6,-10.9),0],[Vector2(5.38,-12.2),0],[Vector2(3,-22),0],[Vector2(8,-14),0],[Vector2(5.38,-16.31),0]]:
		assert(bays.placement_error(1,bad[0],bad[1],[])!="",str(bad))
	assert(bays.placement_error(1,Vector2(3.,-13.5),0,[Vector2(3.2,-13.)])=="Jemand steht im Weg")
	seed(5)
	var way=preload("res://npc/wege.gd").new()
	way.city=g.city
	var moved=0
	for attempt in 2000:
		var k=randi()%10
		var turn=randi()%4
		var at=Vector2(randf_range(.5,5.5),randf_range(-22.,-11.))
		if bays.placement_error(k,at,turn,[])!="": continue
		s.fixtures[bays.FIRST+k]=[at,turn]
		bays.refresh(s)
		moved+=1
		for goal in bays.GOALS: assert(g.city.allowed(goal),str(goal))
		if moved>=60: break
	assert(moved>=30,str(moved))
	var kept=s.fixtures.duplicate(true)
	var copy=str_to_var(var_to_str(s))
	assert(copy.fixtures==kept)
	# Back to the original order without a saved placement.
	for k in 10: s.fixtures.erase(bays.FIRST+k)
	bays.refresh(s)
	for k in 10: assert(bays.pieces[k].position.is_equal_approx(Vector3(bays.HOMES[k].x,0,bays.HOMES[k].y)))
	print("REGALE OK ",moved)
	quit()
