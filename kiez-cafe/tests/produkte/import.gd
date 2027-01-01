extends SceneTree

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://produkte/bar/"
	DirAccess.make_dir_recursive_absolute(dest)
	var keys=["Zeiger","Porzellan","Bruehkopf","Siebtraeger","Muehle","Dampf","Milchsorten"]
	if "--bakery" in OS.get_cmdline_user_args():
		keys=["Croissant","Beere","Mokka","Donut","Muffin","Beutel","Tortenteller"]
	if "--karte" in OS.get_cmdline_user_args():
		keys=["Waffel0","Waffel1","Eis0","Eis1","Shake0","Shake1","Kruste0","Kruste1","Belag"]
	if "--technik" in OS.get_cmdline_user_args():
		keys=["Presse","Deckel","Linse","Kaesetoast","Grillspuren","Kuehlfach","Auszug","Brotstapel","Ladeschale","Handscanner"]
	if "--kaffeetechnik" in OS.get_cmdline_user_args():
		keys=["Siebtraeger1","Siebtraeger2","Siebtraeger3","Siebtraeger4","Siebtraeger5","Muehle1","Muehle2","Muehle3","Roester"]
	if "--richtung" in OS.get_cmdline_user_args(): keys=["Becherstation","Filterbar","Brotregal"]
	# Names after the switch import only those models.
	var only=Array(OS.get_cmdline_user_args()).filter(func(word): return word in keys)
	if only: keys=only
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
			var arrays=item.mesh.surface_get_arrays(i)
			var material=item.mesh.surface_get_material(i)
			if key.begins_with("Kruste"):
				var colors=PackedColorArray()
				colors.resize(arrays[Mesh.ARRAY_VERTEX].size())
				colors.fill(material.albedo_color.srgb_to_linear())
				arrays[Mesh.ARRAY_COLOR]=colors
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},material)
		mesh.generate_lods(25.,60.,[])
		item.mesh=mesh.get_mesh()
		var scene=PackedScene.new()
		if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+key+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		model.free()
	quit()
