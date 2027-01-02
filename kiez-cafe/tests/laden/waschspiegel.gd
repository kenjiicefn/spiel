extends SceneTree
# Guest washroom mirrors: drawn only when needed, the picture fits the panes.
# The depot lamps hang from the ceiling and do not pierce the floor above.
const Mirror=preload("res://laden/waschspiegel.gd")
func _initialize(): run.call_deferred()
func run():
	var mirror=Mirror.new()
	root.add_child(mirror)
	var cam=Camera3D.new()
	root.add_child(cam)
	cam.make_current()
	for look in [[Vector3(-9.9,1.65,2.6),PI,true,true],[Vector3(-9.9,1.65,2.6),0.,true,false],[Vector3(-3,1.65,2.6),PI,false,false],[Vector3(-9.9,5.8,2.6),PI,false,false]]:
		cam.position=look[0]
		cam.rotation.y=look[1]
		mirror._process(0.)
		assert(mirror.inside==look[2],str(look))
		assert((mirror.view.render_target_update_mode==SubViewport.UPDATE_ALWAYS)==look[3],str(look))
	# From the cafe only through the doorway, and never with the back to it.
	for look in [[Vector3(-4.2,1.65,1.2),2.2,true],[Vector3(-4.2,1.65,1.2),-PI/2.,false],[Vector3(-4.2,1.65,-3.),2.2,false],[Vector3(5.,1.65,1.2),2.2,false]]:
		cam.position=look[0]
		cam.rotation.y=look[1]
		mirror._process(0.)
		assert(!mirror.inside and (mirror.view.render_target_update_mode==SubViewport.UPDATE_ALWAYS)==look[2],str(look))
	# A point on the glass sits at the same place in the reflected picture.
	cam.position=Vector3(-10.6,1.65,3.1)
	cam.rotation.y=PI
	mirror._process(0.)
	assert(absf(mirror.eye.position.z-(2*mirror.wall-3.1))<.001)
	assert(absf(mirror.eye.near-(mirror.wall-3.1))<.001)
	assert(absf(mirror.view.size.x*Mirror.SIZE.y/mirror.wide-mirror.view.size.y)<1.)
	var left=mirror.eye.position.x+mirror.eye.frustum_offset.x-mirror.wide*.5
	assert(absf(left-(mirror.panes[0]-Mirror.SIZE.x*.5))<.001)
	# The staff washroom lies in a moved node.
	var room=Node3D.new()
	root.add_child(room)
	room.position=Vector3(3.65,-5,-9.37)
	Mirror.build(room,true)
	var team=room.get_node("Waschspiegel")
	cam.position=room.position+Vector3(8.2,1.65,-7.)
	mirror._process(0.)
	team._process(0.)
	assert(team.inside and !mirror.inside)
	assert(absf(team.eye.global_position.x-cam.position.x)<.001 and absf(team.eye.global_position.y-cam.position.y)<.001)
	assert(absf(team.eye.global_position.z-cam.position.z-2*(team.wall+7.))<.001)
	var lamp=load("res://laden/modelle/Depotleuchte.res").get_aabb()
	assert(3.71+lamp.end.y>3.9 and 3.71+lamp.end.y<4.1,str(lamp))
	print("WASCHSPIEGEL OK")
	quit()
