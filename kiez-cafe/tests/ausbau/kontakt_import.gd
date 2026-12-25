extends SceneTree
func _init():
	for k in [0,1,2,3,4,5,6,8,9]:
		if OS.get_cmdline_user_args().size() and !OS.get_cmdline_user_args().has(str(k)): continue
		var path="res://ausbau/atelier/%d.scn"%k
		var art=load(path).instantiate()
		if art.has_node("Kontakt"):
			art.get_node("Kontakt").free()
		var base=art.get_node("Base")
		var arr=base.mesh.surface_get_arrays(0)
		var tri=arr[Mesh.ARRAY_INDEX]
		var points=arr[Mesh.ARRAY_VERTEX]
		var keep=PackedInt32Array()
		for j in range(0,tri.size(),3):
			var a=points[tri[j]]
			var b=points[tri[j+1]]
			var c=points[tri[j+2]]
			# Only the large horizontal preview quads at ground level.
			if maxf(a.y,maxf(b.y,c.y))<.01 and (b-a).cross(c-a).length()>.1 and arr[Mesh.ARRAY_NORMAL][tri[j]].y>-.5 and absf(b.y-a.y)+absf(c.y-a.y)<.001: continue
			keep.append_array(tri.slice(j,j+3))
		if keep.size()!=tri.size():
			assert(base.mesh.get_surface_count()==1)
			arr[Mesh.ARRAY_INDEX]=keep
			var mesh=ArrayMesh.new()
			mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arr)
			mesh.surface_set_material(0,base.mesh.surface_get_material(0))
			base.mesh=mesh
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		var f=ProjectSettings.globalize_path("res://../tests/ausbau/GLB/Kontakt%d.glb"%k)
		assert(doc.append_from_file(f,state)==OK)
		var plane=MeshInstance3D.new()
		plane.mesh=state.get_meshes()[0].mesh.get_mesh()
		plane.name="Kontakt"
		plane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var mat=ShaderMaterial.new()
		mat.shader=preload("res://shadow.gdshader")
		plane.material_override=mat
		art.add_child(plane)
		plane.owner=art
		var packed=PackedScene.new()
		assert(packed.pack(art)==OK)
		assert(ResourceSaver.save(packed,path,ResourceSaver.FLAG_COMPRESS)==OK)
		art.free()
	print("KONTAKT OK")
	quit()
