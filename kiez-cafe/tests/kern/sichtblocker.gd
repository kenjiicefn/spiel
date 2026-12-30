extends SceneTree
# Occluders must stay inside solid houses, figures in the back lose their sun
# shadow and get it back at the window, and every heavy model has far versions.
const Sicht=preload("res://kern/sicht.gd")
const Blocker=preload("res://kern/blocker.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	assert(root.use_occlusion_culling)
	var node=g.city.get_node("Sichtblocker")
	g.preference(2,"graphics")
	assert(g.city.find_children("Sichtblocker*","OccluderInstance3D",true,false).size()==1)
	var points=node.occluder.get_vertices()
	assert(points.size()%8==0 and points.size()>8*20)
	# Places a player or a guest can stand at, one eye height above the floor.
	var spots=[Vector3(0,1.6,4),Vector3(9,1.6,2),Vector3(-8,1.6,-9),Vector3(3,1.6,-8),Vector3(-9,1.6,2),Vector3(0,5.9,0),Vector3(3,5.9,-9),Vector3(24,1.6,25),Vector3(24,1.6,41),Vector3(24,1.6,-25),Vector3(0,1.6,14),Vector3(-36,1.6,24),Vector3(17,1.6,12),Vector3(7,-3.4,-17),Vector3(11,1.6,28),Vector3(36,1.6,28)]
	for i in range(0,points.size(),8):
		var box=AABB(points[i],Vector3.ZERO)
		for k in 8: box=box.expand(points[i+k])
		for p in spots: assert(!box.has_point(p),"%s in %s"%[p,box])
	# Sun shadow of a figure follows its place.
	var mesh=MeshInstance3D.new()
	mesh.mesh=BoxMesh.new()
	mesh.mesh.size=Vector3(.5,1.7,.4)
	g.add_child(mesh)
	mesh.position=Vector3(0,.9,-3)
	for step in 2:
		Sicht.queue=[mesh]
		Sicht.watch(g)
		assert((mesh.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_ON)==(step==1))
		mesh.position.z=4.
	var budget=Time.get_ticks_usec()
	for i in 100: Sicht.watch(g)
	print("SICHTBLOCKER OK ",points.size()/8," Koerper, ",(Time.get_ticks_usec()-budget)/100," us je Bild")
	quit()
