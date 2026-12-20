extends SceneTree
func _initialize():
	for id in 15:
		var model=preload("res://produkte/spezial.gd").make(id)
		assert(model.get_child_count()>3)
		model.free()
	print("KOLLEKTION OK")
	quit()
