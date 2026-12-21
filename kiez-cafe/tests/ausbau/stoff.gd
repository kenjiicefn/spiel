extends SceneTree
func _initialize():
	var builder=preload("res://ausbau/bauen.gd").new()
	for kind in [7,9,15,16,17,18,19,22,28,32,33,35,36,37]:
		var art=builder.Studio.make(kind)
		root.add_child(art)
		for color in [1,2,3,4,0]:
			builder.stain(art,color)
			var changed=false
			for mesh in art.find_children("*","MeshInstance3D",true,false):
				for i in mesh.mesh.get_surface_count():
					if mesh.get_surface_override_material(i): changed=true
			assert(changed==(color!=0),str(kind))
		art.free()
	print("STOFF OK")
	quit()
