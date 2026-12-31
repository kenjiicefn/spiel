extends SceneTree
# Every storey is lit by its own lamps and the renderer has room for all of them.
const Light=preload("res://laden/etagenlicht.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	for i in 5:
		await process_frame
		g._process(.02)
	var c=g.city
	var lamps=c.find_children("*","Light3D",true,false).filter(func(l): return !(l is DirectionalLight3D))
	for name in ["Waende","Decke","Boden","Ziegelwand"]: assert(c.get_node(name).layers==Light.LOWER,name)
	var upper=c.find_children("Galerie","MeshInstance3D",true,false)[0]
	assert(upper.layers==Light.UPPER)
	var count=[0,0]
	for lamp in lamps:
		var at=lamp.global_position
		if !Light.HOUSE.has_point(Vector2(at.x,at.z)): continue
		var low=bool(lamp.light_cull_mask&Light.LOWER)
		var high=bool(lamp.light_cull_mask&Light.UPPER)
		assert(!(low and high),str(lamp.get_path()))
		assert(!high or at.y>4.)
		# People and trays meet the lamps of every storey.
		assert(lamp.light_cull_mask&1 or !(low or high))
		count[0]+=int(low)
		count[1]+=int(high)
	assert(count[0]>10 and count[1]>5,str(count))
	for person in g.people+g.passers:
		for part in person.find_children("*","MeshInstance3D",true,false): assert(part.layers==1)
	assert(Light.storey(AABB(Vector3(0,0,0),Vector3(.4,1,.4)))==0)
	assert(Light.storey(AABB(Vector3(11,0,-3),Vector3(3,8,6)))==0,"Treppe")
	# With fewer slots lamps go out while the player turns around.
	var limit=ProjectSettings.get_setting("rendering/limits/opengl/max_renderable_lights",32)
	if limit!=32: assert(limit>=lamps.size()+16,str(limit," ",lamps.size()))
	print("ETAGENLICHT OK ",lamps.size()," Lampen, unten ",count[0],", oben ",count[1])
	quit()
