extends SceneTree
# Armchairs and reading tables can be picked up, turned, moved and saved.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	g.state.open=true
	g._process(.02)
	var salon=g.city.wing.salon
	var b=g.build
	assert(salon.pieces.all(func(p): return p!=null))
	for k in [0,3]: assert(salon.approach(k).size()>2,str(k))
	# Every step to the outer chairs stays on the walkable floor.
	for k in [0,3]:
		var route=salon.approach(k)
		for i in range(1,route.size()-1): assert(g.guests.paths.clear_line(route[i-1],route[i]))
	# Aim at the right player chair from behind.
	g.pos=Vector2(102.07,-10.)
	g.yaw=0.
	g.pitch=-.4
	b.active=true
	b.step(g)
	assert(b.focus==b.SALON+2,str(b.focus))
	b.begin(g,b.focus)
	b.turns=1
	b.point=Vector2(104,-10.05)
	assert(b.validate(g)=="Zu nah an der Wand",b.validate(g))
	b.point=Vector2(102.5,-10.75)
	var error=b.validate(g)
	b.point=Vector2(104,-12)
	assert("im Weg" in b.validate(g))
	b.point=Vector2(98,-7)
	assert(b.validate(g)!="")
	# Move the table back to the wall, then turn the chair beside it.
	b.finish(g)
	g.pos=Vector2(101.2,-10.2)
	b.begin(g,b.SALON+5)
	b.turns=0
	b.point=Vector2(103.25,-12.5)
	assert(b.validate(g)=="",b.validate(g))
	b.finish(g)
	if !g.state.has("fixtures"): g.state.fixtures={}
	g.state.fixtures[35]=[Vector2(103.25,-12.5),0]
	g.state.fixtures[32]=[Vector2(102.,-10.9),1]
	g._process(.02)
	assert(salon.pieces[5].position.is_equal_approx(Vector3(3.25,0,-12.5)))
	assert(is_equal_approx(salon.pieces[2].rotation.y,PI/2.))
	assert(!g.city.allowed(Vector2(103.25,-12.5)) and !g.city.allowed(Vector2(102,-10.9)))
	assert(g.city.allowed(Vector2(102.9,-11.4)))
	var seat=g.Seating.seats(g)["salon1"]
	# Seats follow the chair once the kern branch with movable seats is merged.
	if load("res://kern/sitzplaetze.gd").source_code.contains("placements"):
		assert(seat[0]==Vector2(102,-10.9) and is_equal_approx(seat[1],PI/2.))
	# Placements survive a save file.
	var copy=str_to_var(var_to_str(g.state))
	assert(copy.fixtures[35][0]==Vector2(103.25,-12.5) and copy.fixtures[32][1]==1)
	# A guest cannot be moved together with the chair.
	g.state.sitting[7]="salon1"
	assert(b.occupied(g.state,b.SALON+2) and !b.occupied(g.state,b.SALON+1))
	g.state.sitting.erase(7)
	for frame in 700: g._process(.1)
	g.state.fixtures.erase(35)
	g.state.fixtures.erase(32)
	g._process(.02)
	assert(salon.pieces[5].position.is_equal_approx(Vector3(3,0,-12)))
	print("SALONMOEBEL OK ",error)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
