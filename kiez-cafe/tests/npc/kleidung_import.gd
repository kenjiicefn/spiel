extends SceneTree
# Moves the figures' body meshes to Blender and back, see kleidung.py.
# Head, hands, palette and every other part of the scene stay untouched.
func _initialize():
	var out=OS.get_environment("KIEZ_OUT")
	if "lesen" in OS.get_cmdline_user_args():
		for id in 19:
			var model=load("res://npc/atelier/%d.scn"%id).instantiate()
			var a=model.get_node("Body").mesh.surface_get_arrays(0)
			assert(!model.get_node("Body").mesh.has_meta("kleidung"),"Schon eingekleidet, Ausgangsfiguren aus dem Verlauf holen")
			var v=[]
			var n=[]
			var u=[]
			for k in a[Mesh.ARRAY_VERTEX].size():
				v.append_array([a[Mesh.ARRAY_VERTEX][k].x,a[Mesh.ARRAY_VERTEX][k].y,a[Mesh.ARRAY_VERTEX][k].z])
				n.append_array([a[Mesh.ARRAY_NORMAL][k].x,a[Mesh.ARRAY_NORMAL][k].y,a[Mesh.ARRAY_NORMAL][k].z])
				u.append_array([a[Mesh.ARRAY_TEX_UV][k].x,a[Mesh.ARRAY_TEX_UV][k].y])
			var file=FileAccess.open(out.path_join("%d.json"%id),FileAccess.WRITE)
			file.store_string(JSON.stringify({"small":model.get_node("Cloth").get_aabb().position.y<1.36,"v":v,"n":n,"u":u,"i":Array(a[Mesh.ARRAY_INDEX])}))
			model.free()
		quit()
		return
	assert(DisplayServer.get_name()!="headless","Braucht einen echten Renderer")
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		if !FileAccess.file_exists(out.path_join("%d_neu.json"%id)): continue
		var data=JSON.parse_string(FileAccess.get_file_as_string(out.path_join("%d_neu.json"%id)))
		var scene=load(path).instantiate()
		var arrays=[]
		arrays.resize(Mesh.ARRAY_MAX)
		var v=PackedVector3Array()
		var n=PackedVector3Array()
		var u=PackedVector2Array()
		for k in data.v.size()/3:
			v.append(Vector3(data.v[3*k],data.v[3*k+1],data.v[3*k+2]))
			n.append(Vector3(data.n[3*k],data.n[3*k+1],data.n[3*k+2]))
			u.append(Vector2(data.u[2*k],data.u[2*k+1]))
		arrays[Mesh.ARRAY_VERTEX]=v
		arrays[Mesh.ARRAY_NORMAL]=n
		arrays[Mesh.ARRAY_TEX_UV]=u
		arrays[Mesh.ARRAY_INDEX]=PackedInt32Array(data.i)
		var work=ImporterMesh.new()
		work.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays)
		work.generate_lods(25.,60.,[])
		var mesh=work.get_mesh()
		mesh.set_meta("kleidung",1)
		scene.get_node("Body").mesh=mesh
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		print(path," ",v.size()," Punkte ",data.i.size()/3," Dreiecke ",work.get_surface_lod_count(0)," Fernstufen")
		scene.free()
	quit()
