extends SceneTree
# The clerk stays visible above the low till, and shop sales stay in the café.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.01)
	var tills=g.city.find_children("*","Node3D",true,false).filter(func(n):return n.scene_file_path.ends_with("Marktkasse.scn"))
	assert(tills.size()==4,str(tills.size()))
	for i in 3:
		var clerk=g.neighbours[i].global_position
		var till=tills[i].global_position
		assert(absf(till.x-clerk.x)>.55)
		assert(till.y+.38<1.45)
		# Guest side of the panel points away from the clerk.
		assert((tills[i].global_basis*Vector3.FORWARD).dot(clerk-till)<0.)
		g.pos=Vector2(14+10*i,42.36)
		g.yaw=PI
		g._process(.01)
		assert(g.target==9+i and "Terminal" not in g.hint.text)
	print("MARKTKASSE OK")
	quit()
