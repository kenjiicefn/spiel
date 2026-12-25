extends SceneTree
# Turns the GLBs of the cafe fittings into single-surface meshes with vertex colours.
# Usage: KIEZ_OUT=... godot --headless -s ../tests/laden/einbau_import.gd -- Name ...
# KIEZ_DEST names another area, e.g. res://npc/modelle/.
# Finish in the vertex alpha, read by sight.gdshader. Base lets it guess.
const KINDS={"base":0.,"metal":.1,"enamel":.2,"cloth":.3,"wood":.4,"stone":.5,"plain":.6,"lamp":.8}
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest=OS.get_environment("KIEZ_DEST")
	if dest.is_empty(): dest="res://laden/modelle/"
	DirAccess.make_dir_recursive_absolute(dest)
	var size=0
	for key in OS.get_cmdline_user_args():
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		state.create_animations=false
		if doc.append_from_file(src.path_join(key+".glb"),state)!=OK:
			push_error(key)
			quit(1)
			return
		var model=doc.generate_scene(state)
		var source=model.find_children("*","MeshInstance3D",true,false)[0].mesh
		var all=[PackedVector3Array(),PackedVector3Array(),PackedColorArray(),PackedInt32Array()]
		# A mesh holds 256 materials, Godot drops the rest of a richer model.
		assert(source.get_surface_count()==state.materials.size(),key+" too many tones")
		for i in source.get_surface_count():
			var label=source.surface_get_material(i).resource_name.split("/")
			var tone=Color(label[0])
			assert(label[1] in KINDS,key+" "+label[1])
			tone.a=KINDS[label[1]]
			var data=source.surface_get_arrays(i)
			var start=all[0].size()
			all[0].append_array(data[Mesh.ARRAY_VERTEX])
			all[1].append_array(data[Mesh.ARRAY_NORMAL])
			var colors=PackedColorArray()
			colors.resize(data[Mesh.ARRAY_VERTEX].size())
			colors.fill(tone)
			all[2].append_array(colors)
			for k in data[Mesh.ARRAY_INDEX]: all[3].append(start+k)
		# Crusts are coloured face by face, shared corners get the mean tone.
		if key.begins_with("Gebaeck"):
			var sums={}
			for k in all[0].size():
				var spot=Vector3i((all[0][k]*1e5).round())
				var c=all[2][k].srgb_to_linear()
				sums[spot]=sums.get(spot,Vector4.ZERO)+Vector4(c.r,c.g,c.b,1.)
			for k in all[0].size():
				var v=sums[Vector3i((all[0][k]*1e5).round())]
				var c=Color(v.x/v.w,v.y/v.w,v.z/v.w).linear_to_srgb()
				c.a=all[2][k].a
				all[2][k]=c
		var arrays=[]
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX]=all[0]
		arrays[Mesh.ARRAY_NORMAL]=all[1]
		arrays[Mesh.ARRAY_COLOR]=all[2]
		arrays[Mesh.ARRAY_INDEX]=all[3]
		# Screens show pictures, the panel is one metre square.
		if key=="Bildflaeche":
			var uv=PackedVector2Array()
			for v in all[0]: uv.append(Vector2(v.x+.5,.5-v.y))
			arrays[Mesh.ARRAY_TEX_UV]=uv
		var mesh=ImporterMesh.new()
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays)
		mesh.generate_lods(25.,60.,[])
		assert(ResourceSaver.save(mesh.get_mesh(),dest+key+".res",ResourceSaver.FLAG_COMPRESS)==OK)
		size+=all[3].size()/3
		model.free()
	print("EINBAU ",OS.get_cmdline_user_args().size()," Modelle ",size," Dreiecke")
	quit()
