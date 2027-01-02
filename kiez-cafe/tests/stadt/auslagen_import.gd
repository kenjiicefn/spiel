extends SceneTree

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://stadt/rand/"
	DirAccess.make_dir_recursive_absolute(dest)
	for trade in OS.get_cmdline_user_args() if !OS.get_cmdline_user_args().is_empty() else ["Buch","Platten","Blumen","Papier","Lampen","Werkzeug","Bilder","Lobby","Mode","Pakete","Kino","Rad","Markt","Rathaus","Leer","Miete","Filiale","Kaffeewerk","Rueck","Raum0","Raum1","Raum2","Mode2","Buch2","Platten2","Blumen2","Papier2","Lampen2","Werkzeug2","Bilder2","Lobby2","Pakete2","Kino2","Rad2","Rathaus2"]:
		var key="Auslage"+trade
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
		var mesh=preload("res://../tests/stadt/verschmelzen.gd").merge(item.mesh)
		mesh.generate_lods(25.,60.,[])
		item.mesh=mesh.get_mesh()
		var scene=PackedScene.new()
		if scene.pack(model)!=OK or ResourceSaver.save(scene,dest+key+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		model.free()
	quit()
