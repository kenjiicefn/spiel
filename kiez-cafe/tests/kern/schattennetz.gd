extends SceneTree
# Gives heavy models a plain mesh that is only used for casting shadows. It is
# one of the detail levels the model already has, at most three centimetres off,
# and holds nothing but positions. Run it after importing or bundling a model:
#   godot --headless -s ../tests/kern/schattennetz.gd -- res://laden/modelle/Tisch0.res ...
const Bundle=preload("buendeln.gd")
const HEAVY=1200
const OFF=.03
# Rooms and houses are one mesh with every hook and book in it. Loose parts
# below this size cast nothing there, as sicht.gd does with single models.
const ROOM=4.
const CRUMB=.45

static func count(mesh):
	var sum=0
	for i in mesh.get_surface_count(): sum+=maxi(mesh.surface_get_array_index_len(i),0)/3
	return sum

static func indices(info,bytes):
	var list=PackedInt32Array()
	if info.vertex_count>65535: return bytes.to_int32_array()
	list.resize(bytes.size()/2)
	for k in list.size(): list[k]=bytes.decode_u16(k*2)
	return list

static func root(link,k):
	while link[k]!=k:
		link[k]=link[link[k]]
		k=link[k]
	return k

# Only the triangles of parts that are big enough to matter.
static func sifted(corners,order):
	var ids={}
	var link=[]
	var at=PackedInt32Array()
	for k in order:
		var p=Vector3i((corners[k]*2000.).round())
		if !ids.has(p):
			ids[p]=link.size()
			link.append(link.size())
		at.append(ids[p])
	for t in range(0,at.size(),3):
		var a=root(link,at[t])
		link[root(link,at[t+1])]=a
		link[root(link,at[t+2])]=a
	var boxes={}
	for p in ids:
		var r=root(link,ids[p])
		var point=Vector3(p)/2000.
		boxes[r]=boxes[r].expand(point) if boxes.has(r) else AABB(point,Vector3.ZERO)
	var list=PackedInt32Array()
	for t in range(0,at.size(),3):
		if boxes[root(link,at[t])].size.length()>=CRUMB: list.append_array([order[t],order[t+1],order[t+2]])
	return list

static func compact(corners,order,points,spots):
	var list=PackedInt32Array()
	for k in order:
		var p=corners[k]
		if !spots.has(p):
			spots[p]=points.size()
			points.append(p)
		list.append(spots[p])
	return list

# Shadows know no edges, colours or normals. Welded together a shape can be
# told with far fewer triangles for the same outline.
static func welded(corners,order,off):
	var points=PackedVector3Array()
	var spots={}
	var list=PackedInt32Array()
	var close={}
	for k in order:
		var key=Vector3i((corners[k]*2000.).round())
		if !close.has(key): close[key]=corners[k]
		var p=close[key]
		if !spots.has(p):
			spots[p]=points.size()
			points.append(p)
		list.append(spots[p])
	var up=PackedVector3Array()
	up.resize(points.size())
	up.fill(Vector3.UP)
	var arrays=[]
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX]=points
	arrays[Mesh.ARRAY_NORMAL]=up
	arrays[Mesh.ARRAY_INDEX]=list
	var tool=ImporterMesh.new()
	tool.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays)
	tool.generate_lods(60.,-1.,[])
	for k in tool.get_surface_lod_count(0):
		if tool.get_surface_lod_size(0,k)<=off and tool.get_surface_lod_indices(0,k).size()>0: list=tool.get_surface_lod_indices(0,k)
	return [points,list]

static func build(mesh):
	var made=ArrayMesh.new()
	for i in mesh.get_surface_count():
		if mesh.surface_get_primitive_type(i)!=Mesh.PRIMITIVE_TRIANGLES or mesh.surface_get_format(i)&Mesh.ARRAY_FORMAT_BONES: return null
		var info=RenderingServer.mesh_get_surface(mesh.get_rid(),i)
		var data=mesh.surface_get_arrays(i)
		if data[Mesh.ARRAY_INDEX]==null: return null
		var levels=info.get("lods",[])
		var corners=data[Mesh.ARRAY_VERTEX]
		var room=mesh.get_aabb().size.length()>ROOM
		var order=sifted(corners,data[Mesh.ARRAY_INDEX]) if room else data[Mesh.ARRAY_INDEX]
		if data[Mesh.ARRAY_INDEX].is_empty(): return null
		# A surface of crumbs only still has to be there, as an empty triangle.
		var k0=data[Mesh.ARRAY_INDEX][0]
		var lean=[corners,PackedInt32Array([k0,k0,k0])] if order.is_empty() else welded(corners,order,OFF*2. if room else OFF)
		var points=PackedVector3Array()
		var spots={}
		var base=compact(lean[0],lean[1],points,spots)
		# The renderer picks the same level number for both meshes, so there have
		# to be equally many. It crashes otherwise.
		var steps={}
		for k in levels.size():
			var far=indices(info,levels[k].index_data)
			steps[levels[k].edge_length]=base if far.size()>=base.size() else compact(corners,far,points,spots)
		if steps.size()!=levels.size(): return null
		var arrays=[]
		arrays.resize(Mesh.ARRAY_MAX)
		arrays[Mesh.ARRAY_VERTEX]=points
		# Every level must be shorter than the first one: add an empty triangle.
		var first=base.duplicate()
		first.append_array([base[0],base[0],base[0]])
		arrays[Mesh.ARRAY_INDEX]=first
		made.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],steps)
		if RenderingServer.mesh_get_surface(made.get_rid(),i).get("lods",[]).size()!=levels.size(): return null
	return made

func _initialize():
	for path in OS.get_cmdline_user_args():
		var resource=load(path)
		if resource==null: continue
		var full=0
		var cheap=0
		var stale=false
		for mesh in Bundle.meshes(resource):
			var own=count(mesh)
			stale=stale or mesh.shadow_mesh!=null
			mesh.shadow_mesh=null
			if own<HEAVY or mesh.get_blend_shape_count()>0: continue
			var plain=build(mesh)
			if plain==null or count(plain)>own*.75: continue
			mesh.shadow_mesh=plain
			full+=own
			cheap+=count(plain)
		if full==0 and !stale: continue
		var fault=ResourceSaver.save(resource,path,ResourceSaver.FLAG_COMPRESS)
		print("SCHATTENNETZ ",path," ",full," -> ",cheap,"" if fault==OK else " FEHLER %d"%fault)
	quit()
