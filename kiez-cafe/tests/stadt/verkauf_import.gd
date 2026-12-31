extends SceneTree

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://stadt/markt/"
	DirAccess.make_dir_recursive_absolute(dest)
	for key in ["Sockel","Preistafel","Lichtband","Busbank"]:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		state.create_animations=false
		if doc.append_from_file(src.path_join(key+".glb"),state)!=OK:
			quit(1)
			return
		var model=doc.generate_scene(state)
		var nodes=model.find_children("*","MeshInstance3D",true,false)
		assert(nodes.size()==1)
		var item=nodes[0]
		print(key," ",item.transform*item.get_aabb())
		# Bake distance LODs once, preserving material boundaries and UVs.
		var mesh=ImporterMesh.new()
		for i in item.mesh.get_surface_count():
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,item.mesh.surface_get_arrays(i),[],{},item.mesh.surface_get_material(i))
		mesh.generate_lods(25.,60.,[])
		item.mesh=mesh.get_mesh()
		if key=="Lichtband":
			# The diffuser is the only pale part and shines by itself.
			for i in item.mesh.get_surface_count():
				var paint=item.mesh.surface_get_material(i)
				if paint.albedo_color.r>.8 and paint.albedo_color.b>.7 and paint.metallic<.5:
					paint.emission_enabled=true
					paint.emission=Color("ffefcf")
					paint.emission_energy_multiplier=.75
		var scene=PackedScene.new()
		if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+key+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		model.free()
	quit()
