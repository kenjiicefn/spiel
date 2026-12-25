extends RefCounted
# Folds all plain paints into one surface with vertex colours, alpha 0 is metal.
# Brick, lamps, panes and glass stay separate because the game treats them apart.
const APART=["a4543b","ffd890","4d6470","cbe6ed"]
const METAL=["c6d1d1","d8aa62","c99b55"]

static func merge(source):
	var mesh=ImporterMesh.new()
	var all=[PackedVector3Array(),PackedVector3Array(),PackedColorArray(),PackedInt32Array()]
	for i in source.get_surface_count():
		var paint=source.surface_get_material(i)
		var tone=paint.resource_name.substr(0,6)
		var data=source.surface_get_arrays(i)
		if tone in APART:
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,data,[],{},paint)
			continue
		var start=all[0].size()
		all[0].append_array(data[Mesh.ARRAY_VERTEX])
		all[1].append_array(data[Mesh.ARRAY_NORMAL])
		var color=Color(tone)
		color.a=0. if tone in METAL else 1.
		for k in data[Mesh.ARRAY_VERTEX].size(): all[2].append(color)
		for k in data[Mesh.ARRAY_INDEX]: all[3].append(start+k)
	if all[0].size():
		var arrays=[]
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX]=all[0]
		arrays[Mesh.ARRAY_NORMAL]=all[1]
		arrays[Mesh.ARRAY_COLOR]=all[2]
		arrays[Mesh.ARRAY_INDEX]=all[3]
		var paint=ShaderMaterial.new()
		paint.shader=load("res://stadt/lack.gdshader")
		paint.resource_name="lack"
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},paint)
	return mesh
