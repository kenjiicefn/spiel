extends SceneTree
func _initialize():
	for id in 10:
		var n=preload("res://produkte/spezial.gd").make(id)
		assert(n.get_child_count()>2)
		n.free()
	print("SPEZIAL OK")
	quit()
