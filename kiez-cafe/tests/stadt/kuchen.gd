extends SceneTree

func _initialize():
	for j in 4:
		var plate=Node3D.new()
		preload("res://stadt/viertel.gd").pastry(plate,j)
		assert(plate.get_child_count()==2)
		assert(plate.get_child(0).scene_file_path.ends_with("/Tortenteller.scn"))
		var pastry=plate.get_child(1)
		assert(pastry.scene_file_path.ends_with(["Donut","Muffin","Beere","Mokka"][j]+".scn"))
		assert(is_equal_approx(pastry.position.y,.009))
		plate.free()
	print("KUCHEN OK")
	quit()
