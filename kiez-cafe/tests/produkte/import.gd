extends SceneTree

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://produkte/bar/"
	DirAccess.make_dir_recursive_absolute(dest)
	var keys=["Zeiger","Porzellan","Bruehkopf","Siebtraeger","Muehle","Dampf","Milchsorten"]
	if "--bakery" in OS.get_cmdline_user_args():
		keys=["Croissant","Beere","Mokka","Donut","Muffin","Beutel","Tortenteller"]
	if "--technik" in OS.get_cmdline_user_args():
		keys=["Presse","Deckel","Linse","Kaesetoast","Grillspuren","Kuehlfach","Auszug","Brotstapel","Ladeschale","Handscanner"]
	for key in keys:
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
		var scene=PackedScene.new()
		if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+key+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		model.free()
	quit()
