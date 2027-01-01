extends SceneTree
# City edge: train timetable, traffic turns out of sight, evening light, shop
# displays, the bus route stays continuous and the lane fronts leave the way free.
const Edge=preload("res://stadt/stadtrand.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var edge=g.city.get_node("Stadtrand")
	for kind in ["Osttor","Hochbahn"]: assert(edge.find_child(kind,true,false)!=null)
	assert(g.city.displays.size()>=12)
	for trade in g.city.displays: assert(ResourceLoader.exists(Edge.FOLDER%("Auslage"+trade)),trade)
	# One train per headway, continuous motion and gone in between.
	var hidden=false
	var last=null
	for i in 400:
		edge.step(i*.1)
		if !edge.train.visible:
			hidden=true
			last=null
			continue
		if last!=null: assert(absf(edge.train.position.z-last)<Edge.SPEED*.1+.01)
		last=edge.train.position.z
	assert(hidden)
	# Cars vanish beyond both landmarks only.
	assert(g.city.LOOP*.5>absf(Edge.WEST)+8. and g.city.LOOP*.5>Edge.EAST+8.)
	# Bus: no jump within sight, over two full rounds for both timetables.
	var bus=g.city.transit
	for flags in [16,80]:
		g.state.district=flags
		var before=null
		for i in 3600:
			g.state.time=1000.+i*.05
			bus.step(g,.05)
			var x=bus.bus.position.x
			if before!=null and absf(x-before)>2.: assert(absf(x)>75. and absf(before)>75.,"Bus springt %s nach %s"%[before,x])
			before=x
	# Gate and bridge clocks show the time of the game: a quarter past three.
	assert(g.city.hands.size()>=6 and g.city.hands.size()%2==0)
	g.state.minute=915.
	g.city.business(g.state,g.biz,g.wanted(),g.FOOD,g.order_name(),g.offer())
	for j in g.city.hands.size():
		var turned=-TAU*g.state.minute/[720.,60.][j%2]
		assert(absf(angle_difference(g.city.hands[j].rotation.z,turned))<.05,"hand %d"%j)
	# Evening switches lights, flats and headlights.
	for dark in [true,false]:
		g.state.evening=dark
		edge._process(0.)
		assert(edge.night.visible==dark)
		assert(edge.glowing.size()>4 and edge.glowing.all(func(m): return m.emission_enabled==dark))
		assert(edge.beams.size()==g.city.cars.size() and edge.beams[0].visible==dark)
		assert(edge.tails.size()>=6 and edge.tails.all(func(m): return (m.get_shader_parameter("tail")>0.)==dark))
	# The pavement in front of the new bays stays walkable.
	for z in range(-19,5):
		assert(g.city.allowed(Vector2(16.75,z)),"%d"%z)
	# The yard gates stand where the walkable ground ends, so nobody looks past the last house.
	for gate in load("res://stadt/strassenraum.gd").GATES:
		var out=Vector3.BACK.rotated(Vector3.UP,gate[1])
		for far in [0.,-.5,-1.,-2.]:
			var at=gate[0]+out*far
			assert(!g.city.allowed(Vector2(at.x,at.z)))
	print("STADTRAND OK")
	quit()
