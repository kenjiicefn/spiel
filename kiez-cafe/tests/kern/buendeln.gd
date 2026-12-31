extends SceneTree
# Packs all plain one-colour surfaces of a model into a single one, so the card
# draws a coffee grinder once instead of nine times. The look stays the same,
# see kern/lack.gdshader. Run it after importing a model:
#   godot --headless -s ../tests/kern/buendeln.gd -- res://produkte/bar/Muehle.scn ...
const LACK=preload("res://kern/lack_offen.tres")
# These get their materials exchanged by name while playing.
const NAMED=["4d6470","ffd890","cbe6ed","a4543b","lack"]
const SKIP=["res://npc/blender/Schirm.scn","res://produkte/bar/Kaesetoast.scn"]
static var bare=StandardMaterial3D.new()

static func plain(paint):
	if !(paint is StandardMaterial3D): return false
	for tone in NAMED: if paint.resource_name.begins_with(tone): return false
	for one in paint.get_property_list():
		if !(one.usage&PROPERTY_USAGE_STORAGE): continue
		if one.name in ["resource_name","resource_path","resource_scene_unique_id","resource_local_to_scene","script","albedo_color","roughness","metallic"] or one.name.begins_with("metadata/"): continue
		if one.name=="cull_mode": continue
		var usual=bare.get(one.name)
		if paint.get(one.name)!=usual: return false
	return paint.albedo_color.a>=1.

static func candidates(mesh):
	var list=[]
	if mesh is ArrayMesh and mesh.get_blend_shape_count()==0:
		for i in mesh.get_surface_count():
			if mesh.surface_get_primitive_type(i)==Mesh.PRIMITIVE_TRIANGLES and !(mesh.surface_get_format(i)&Mesh.ARRAY_FORMAT_BONES) and plain(mesh.surface_get_material(i)): list.append(i)
	return list

static func meshes(resource):
	if resource is ArrayMesh: return [resource]
	var found=[]
	if resource is PackedScene:
		var state=resource.get_state()
		for i in state.get_node_count():
			for k in state.get_node_property_count(i):
				var value=state.get_node_property_value(i,k)
				if value is ArrayMesh and value not in found: found.append(value)
	return found

static func bundle(mesh):
	var picks=candidates(mesh)
	if picks.size()<2: return false
	var points=PackedVector3Array()
	var normals=PackedVector3Array()
	var tones=PackedColorArray()
	var extra=PackedVector2Array()
	var order=PackedInt32Array()
	var small=true
	for i in picks:
		small=small and mesh.surface_get_format(i)&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES!=0
		var data=mesh.surface_get_arrays(i)
		var paint=mesh.surface_get_material(i)
		var start=points.size()
		var count=data[Mesh.ARRAY_VERTEX].size()
		points.append_array(data[Mesh.ARRAY_VERTEX])
		normals.append_array(data[Mesh.ARRAY_NORMAL])
		var fill=PackedColorArray()
		fill.resize(count)
		fill.fill(Color(paint.albedo_color,paint.roughness))
		tones.append_array(fill)
		var pair=PackedVector2Array()
		pair.resize(count)
		pair.fill(Vector2(paint.metallic,i))
		extra.append_array(pair)
		if data[Mesh.ARRAY_INDEX]==null or data[Mesh.ARRAY_INDEX].is_empty():
			for k in count: order.append(start+k)
		else:
			for k in data[Mesh.ARRAY_INDEX]: order.append(start+k)
	var made=ImporterMesh.new()
	var arrays=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=points
	arrays[Mesh.ARRAY_NORMAL]=normals
	arrays[Mesh.ARRAY_COLOR]=tones
	arrays[Mesh.ARRAY_TEX_UV]=extra
	arrays[Mesh.ARRAY_INDEX]=order
	made.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},LACK,"lack",Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES if small else 0)
	for i in mesh.get_surface_count():
		if i in picks: continue
		made.add_surface(mesh.surface_get_primitive_type(i),mesh.surface_get_arrays(i),[],{},mesh.surface_get_material(i),mesh.surface_get_name(i),mesh.surface_get_format(i)&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	made.generate_lods(60.,-1.,[])
	mesh.shadow_mesh=null
	# get_mesh() adds to what is there.
	mesh.clear_surfaces()
	made.get_mesh(mesh)
	return true

func _initialize():
	for path in OS.get_cmdline_user_args():
		if path in SKIP: continue
		var resource=load(path)
		var before=0
		var after=0
		var changed=false
		for mesh in meshes(resource):
			before+=mesh.get_surface_count()
			if bundle(mesh): changed=true
			after+=mesh.get_surface_count()
		if !changed: continue
		var fault=ResourceSaver.save(resource,path,ResourceSaver.FLAG_COMPRESS)
		print("BUENDEL ",path," ",before," -> ",after,"" if fault==OK else " FEHLER %d"%fault)
	quit()
