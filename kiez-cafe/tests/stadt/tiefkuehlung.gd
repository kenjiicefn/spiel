extends SceneTree
func _initialize():
	for name in ["eistruhe","schiebeglas","ware7","ware7b"]:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file("/tmp/kiezwerk/"+name+".glb",state)==OK)
		var root_node=doc.generate_scene(state)
		if name.begins_with("ware7"):
			var model=root_node.find_children("*","MeshInstance3D",true,false)[0]
			var source=model.mesh
			var levels=ImporterMesh.new()
			for i in source.get_surface_count():
				var material=source.surface_get_material(i)
				if material.resource_name=="Beeren":
					material.vertex_color_use_as_albedo=true
					material.albedo_color=Color.WHITE
				levels.add_surface(Mesh.PRIMITIVE_TRIANGLES,source.surface_get_arrays(i),[],{},material)
			levels.generate_lods(60.,25.,[])
			print("Berry LOD levels ",levels.get_surface_lod_count(0))
			model.mesh=levels.get_mesh()
		var scene=PackedScene.new()
		assert(scene.pack(root_node)==OK)
		var dir="stadt/markt"
		assert(ResourceSaver.save(scene,"res://"+dir+"/"+name+".scn",ResourceSaver.FLAG_COMPRESS)==OK)
		root_node.free()
	quit()
