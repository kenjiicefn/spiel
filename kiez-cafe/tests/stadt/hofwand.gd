extends SceneTree
# The dressed court walls touch the stores, block the planters and stay clear of routes.
const Wall=preload("res://stadt/hofwand.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var many=root.find_children("Hoffenster","MultiMeshInstance3D",true,false)
	assert(many.size()==1 and many[0].multimesh.instance_count==8)
	var centres=load("res://stadt/kaufhaus.gd").CENTRES
	for i in 2:
		var w=Wall.WALLS[i]
		assert(absf(absf(w[0]-centres[i])-4.63)<.02)
		assert(!g.city.allowed(Vector2(w[0]+w[1]*.2,Wall.DEPTH[1])))
		assert(g.city.allowed(Vector2(w[0]+w[1]*1.2,Wall.DEPTH[1])))
	var inside=0
	for frame in 1500:
		g._process(.05)
		for person in root.find_children("*","Node3D",true,false) if frame%100==0 else []:
			if person.get_script()!=load("res://npc/person.gd") or !person.is_visible_in_tree(): continue
			var p=person.global_position
			for w in Wall.WALLS:
				if absf(p.x-(w[0]+w[1]*.2))<.25 and absf(p.z-Wall.DEPTH[1])<.75 and p.y<1.: inside+=1
	assert(inside==0)
	print("HOFWAND OK")
	quit()
