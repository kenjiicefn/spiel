extends SceneTree
# The way from the stairs into the delicatessen stays clear and the neighbour's
# windows stay out of the staircase.
func _initialize(): run.call_deferred()
func run():
	var mesh=load("res://stadt/modelle/Feinkost.res")
	var way=AABB(Vector3(17.7,4.3,-29.6),Vector3(.8,2.1,1.6))
	var faces=mesh.get_faces()
	assert(faces.size()>3000)
	var blocked=0
	for i in range(0,faces.size(),3):
		var box=AABB(faces[i],Vector3.ZERO).expand(faces[i+1]).expand(faces[i+2])
		if way.intersects(box): blocked+=1
	print("Dreiecke im Eingang: ",blocked)
	assert(blocked==0)
	var game=load("res://game.tscn").instantiate()
	root.add_child(game)
	game.set_process(false)
	game.start(false)
	var edge=game.find_child("Stadtrand",true,false)
	assert(edge!=null)
	var seen=0
	var total=0
	for row in edge.find_children("*","MultiMeshInstance3D",true,false):
		for place in row.get_meta("places",[]):
			total+=1
			var p=place.origin
			if p.x>15. and p.x<17. and p.y<7. and p.z< -19.: seen+=1
	print("Fenster im Treppenhaus: ",seen)
	assert(total>200)
	assert(seen==0)
	var light=load("res://stadt/markt/Lichtband.scn").instantiate()
	var glow=false
	for m in light.find_children("*","MeshInstance3D",true,false):
		for i in m.mesh.get_surface_count():
			if m.mesh.surface_get_material(i).emission_enabled: glow=true
	assert(glow)
	light.free()
	# The tasting island is solid and leaves a walkable ring around it that
	# reaches the shelves, the till and the freezer.
	var city=game.city
	var mid=preload("res://stadt/feinkost.gd").ISLAND
	assert(!city.allowed(mid))
	for a in 48:
		var d=Vector2.from_angle(a*TAU/48.)
		assert(city.allowed(mid+Vector2(d.x*1.95,d.y*1.2)),str(a))
	for x in [320.2,322.72,325.24,327.76,325.2]: assert(city.allowed(Vector2(x,-23.4)) and city.allowed(Vector2(x,-26.6)),str(x))
	print("FEINKOSTEINGANG OK")
	quit()
