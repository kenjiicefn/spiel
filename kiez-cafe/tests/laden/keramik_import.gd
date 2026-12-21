extends SceneTree

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://laden/keramik/"
	DirAccess.make_dir_recursive_absolute(dest)
	for tier in [1,2,3]:
		var wc=Node3D.new()
		wc.name="WC%d"%tier
		var parts=["Porzellan","Wasser","Deckel","Sitz","Armaturen"]
		if tier==1: parts.append("Sockel")
		if tier==3: parts.append_array(["Messingband","Lichtring","Intarsie"])
		for key in parts:
			var doc=GLTFDocument.new()
			var state=GLTFState.new()
			if doc.append_from_file(src.path_join(key+str(tier)+".glb"),state)!=OK:
				quit(1)
				return
			var model=doc.generate_scene(state)
			var part=model.find_children("*","MeshInstance3D",true,false)[0]
			var mesh=ImporterMesh.new()
			for i in part.mesh.get_surface_count():
				var mat=part.mesh.surface_get_material(i)
				mat.cull_mode=BaseMaterial3D.CULL_DISABLED
				mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,part.mesh.surface_get_arrays(i),[],{},mat)
			mesh.generate_lods(25.,60.,[])
			part.mesh=mesh.get_mesh()
			part.owner=null
			part.reparent(wc,false)
			part.owner=wc
			part.name=key
			if key in ["Deckel","Intarsie"]:
				part.position=Vector3(0,.794,-.354)
				part.rotation.x=1.69
			model.free()
		var scene=PackedScene.new()
		if scene.pack(wc)!=OK or ResourceSaver.save(scene,dest+wc.name+".scn",ResourceSaver.FLAG_COMPRESS)!=OK:
			quit(1)
			return
		wc.free()
	quit()
