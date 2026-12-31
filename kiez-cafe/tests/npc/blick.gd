extends SceneTree
# Heads turn to whoever is near, within what a neck can do, and rest otherwise.
func _initialize(): run.call_deferred()
func settle(p,frames,spot=null):
	for k in frames:
		if spot!=null: p.notice=spot
		p.walk(1./60.,0.)
func run():
	var world=Node3D.new()
	root.add_child(world)
	var cam=Camera3D.new()
	world.add_child(cam)
	cam.make_current()
	var p=preload("res://npc/person.gd").new()
	world.add_child(p)
	p.build(6)
	# Someone at the table, to the left and a little lower.
	cam.position=Vector3(0.,1.6,6.)
	settle(p,90,Vector3(1.,1.2,1.))
	assert(p.head.x>.4 and p.head.x<.79 and p.head.y>.05,str(p.head))
	assert(absf(p.eyes.x)<=.0035 and absf(p.eyes.y)<=.0017)
	# Hair, brows and cap move as one piece with the head.
	var brows=[p.get_node("Brow0"),p.get_node("Brow1")]
	var gap=p.face_parts[brows[0]].distance_to(p.face_parts[brows[1]])
	assert(absf(brows[0].position.distance_to(brows[1].position)-gap)<.0005)
	assert(brows[0].position.distance_to(p.face_parts[brows[0]])>.02)
	assert(is_equal_approx(p.fabric.get_shader_parameter("look_yaw"),p.head.x))
	# Nobody looks behind their own back.
	settle(p,240,Vector3(.3,1.6,-2.))
	assert(absf(p.head.x)<.79)
	# A working hand keeps the eyes on the work.
	p.pose_hand(Vector4(.1,1.1,.3,1.))
	settle(p,120,Vector3(1.,1.2,1.))
	assert(p.head.length()<.02,str(p.head))
	p.pose_hand(Vector4.ZERO)
	# Far away nothing is computed and the head comes back to the middle.
	settle(p,60,Vector3(1.,1.2,1.))
	cam.position=Vector3(0.,1.6,30.)
	settle(p,120,Vector3(1.,1.2,1.))
	assert(p.head.length()<.003 and absf(p.poise)<.0005)
	print("BLICK OK")
	quit()
