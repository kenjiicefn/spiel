extends SceneTree
# Adds the missing distance versions to finished models. The model itself, its
# materials and names stay as Blender made them, only lighter index lists for
# far views are stored next to the full one.
#   aus projekt/:  xvfb-run -a godot --rendering-driver opengl3 -s ../tests/kern/fernstufen_import.gd
# Needs a real renderer, the headless one keeps no distance versions.
# Trees keep their own far model, thin leaves do not survive a reduction.
const SMALLEST=300
const WORTH=800
const NEAR=.006
const KEEP=["res://stadt/modelle/Baum"]
# Attribute compression and the layout of custom channels.
const FLAGS=0x7FFFF<<13

func walk(folder,out):
	for file in DirAccess.get_files_at(folder):
		if file.get_extension() in ["scn","res"]: out.append(folder.path_join(file))
	for sub in DirAccess.get_directories_at(folder):
		if !sub.begins_with("."): walk(folder.path_join(sub),out)

static func meshes(source):
	if source is ArrayMesh: return [source]
	var found=[]
	if source is PackedScene:
		var state=source.get_state()
		for i in state.get_node_count():
			for k in state.get_node_property_count(i):
				var value=state.get_node_property_value(i,k)
				if value is ArrayMesh and !(value in found): found.append(value)
	return found

static func missing(mesh):
	var count=0
	for i in mesh.get_surface_count():
		var tris=mesh.surface_get_array_index_len(i)/3
		if tris>SMALLEST and !RenderingServer.mesh_get_surface(mesh.get_rid(),i).has("lods"): count+=tris
	return count

static func refine(mesh):
	var parts=[]
	for i in mesh.get_surface_count():
		var arrays=mesh.surface_get_arrays(i)
		var work=ImporterMesh.new()
		work.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays)
		work.generate_lods(25.,60.,[])
		var lods={}
		# Flat panels reduce without any error in shape, but their shading shifts.
		# A floor for the error keeps every reduced version some metres away.
		var floor_=mesh.get_aabb().size.length()*NEAR
		for k in work.get_surface_lod_count(0): lods[maxf(work.get_surface_lod_size(0,k),floor_*(k+1))]=work.get_surface_lod_indices(0,k)
		parts.append([mesh.surface_get_primitive_type(i),arrays,lods,mesh.surface_get_format(i)&FLAGS,mesh.surface_get_material(i),mesh.surface_get_name(i)])
	mesh.clear_surfaces()
	for i in parts.size():
		var p=parts[i]
		mesh.add_surface_from_arrays(p[0],p[1],[],p[2],p[3])
		mesh.surface_set_material(i,p[4])
		mesh.surface_set_name(i,p[5])

func _initialize():
	if DisplayServer.get_name()=="headless":
		print("Braucht einen echten Renderer")
		quit(1)
		return
	var files=[]
	walk("res://",files)
	var done=0
	for path in files:
		if KEEP.any(func(k): return path.begins_with(k)): continue
		var source=load(path)
		var heavy=meshes(source).filter(func(m): return m.resource_path.is_empty() or m.resource_path.begins_with(path))
		heavy=heavy.filter(func(m): return m.get_blend_shape_count()==0 and range(m.get_surface_count()).all(func(i): return m.surface_get_primitive_type(i)==Mesh.PRIMITIVE_TRIANGLES))
		var count=0
		for m in heavy: count+=missing(m)
		if count<WORTH: continue
		for m in heavy:
			if missing(m)>0: refine(m)
		var err=ResourceSaver.save(source,path,ResourceSaver.FLAG_COMPRESS)
		assert(err==OK,path)
		done+=1
	print("FERNSTUFEN ",done," Modelle ergaenzt")
	quit()
