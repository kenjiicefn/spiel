extends SceneTree
# The cellar stairs meet their own five lamps and none from the storeys above,
# also after the bath below was opened later.
const Keller=preload("res://ausbau/keller.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	for full in [false,true]:
		if full: g.Service.admin(g)
		for i in 5:
			await process_frame
			g._process(.02)
		var bath=g.city.wing.bath
		var stairs=g.city.get_node("Kellertreppe")
		var box=stairs.global_transform*stairs.get_aabb()
		assert(stairs.layers==Keller.DEEP)
		var own=0
		var near=0
		for lamp in g.city.find_children("*","OmniLight3D",true,false):
			if !(lamp.light_cull_mask&Keller.DEEP) or !lamp.is_visible_in_tree(): continue
			assert(bath.stairs.is_ancestor_of(lamp) or bath.room.is_ancestor_of(lamp),str(lamp.get_path()))
			if box.grow(lamp.omni_range).has_point(lamp.global_position): near+=1
			if absf(lamp.global_position.x-7.05)<.01 and lamp.light_energy>1. and bath.stairs.is_ancestor_of(lamp): own+=1
		assert(own==5 and near<=8,str(own," ",near))
		if full:
			for mesh in bath.room.find_children("*","MeshInstance3D",true,false): assert(mesh.layers in [Keller.DEEP,1<<19],str(mesh.name))
	# Lamps that join later stay out as well.
	var late=OmniLight3D.new()
	g.city.add_child(late)
	assert(!(late.light_cull_mask&Keller.DEEP))
	print("KELLERLICHT OK")
	quit()
