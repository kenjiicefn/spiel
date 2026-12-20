extends SceneTree
func _initialize():
	var device=preload("res://produkte/geraete.gd").new()
	var grill=Node3D.new()
	device.make_grill(grill)
	var s={"jobs":[0,0,0,3.8],"lengths":[0,0,0,4.]}
	device.heat(s)
	assert(device.cooler.drawer.position.z>.35 and device.bread.position.y<-.4)
	s.jobs[3]=2.
	device.heat(s)
	assert(device.bread.position.is_zero_approx() and device.lid.rotation.x>-.2)
	for id in [12,13]:
		var plate=preload("res://produkte/teller.gd").make(id)
		assert(plate.find_child("Eis",true,false)!=null)
		plate.free()
	grill.free()
	device.scanner.free()
	print("KALT OK")
	quit()
