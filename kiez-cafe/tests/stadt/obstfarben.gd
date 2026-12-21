extends SceneTree

func _initialize():
	for i in 3:
		var scene=load("res://stadt/markt/obst%d.scn"%i).instantiate()
		var mesh=scene.find_children("*","MeshInstance3D",true,false)[0].mesh
		var found=false
		for surface in mesh.get_surface_count():
			var material=mesh.surface_get_material(surface)
			if !material.resource_name.begins_with("Schale"): continue
			found=true
			assert(material.vertex_color_use_as_albedo)
			var colors=mesh.surface_get_arrays(surface)[Mesh.ARRAY_COLOR]
			assert(colors.size()>100 and colors[0]!=colors[50])
		assert(found)
		scene.free()
	print("OBSTFARBEN OK")
	quit()
