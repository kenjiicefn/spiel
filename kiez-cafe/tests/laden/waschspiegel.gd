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
	# A point on the glass sits at the same place in the reflected picture.
	cam.position=Vector3(-10.6,1.65,3.1)
	cam.rotation.y=PI
	mirror._process(0.)
	assert(absf(mirror.eye.position.z-(2*Mirror.WALL-3.1))<.001)
	assert(absf(mirror.eye.near-(Mirror.WALL-3.1))<.001)
	assert(absf(mirror.view.size.x*Mirror.SIZE.y/Mirror.WIDE-mirror.view.size.y)<1.)
	var left=mirror.eye.position.x+mirror.eye.frustum_offset.x-Mirror.WIDE*.5
	assert(absf(left-(Mirror.AT[0]-Mirror.SIZE.x*.5))<.001)
	var lamp=load("res://laden/modelle/Depotleuchte.res").get_aabb()
	assert(3.71+lamp.end.y>3.9 and 3.71+lamp.end.y<4.1,str(lamp))
	print("WASCHSPIEGEL OK")
	quit()
