extends SceneTree
# Slivers in the cloth left single points with a wrong normal, seen as small
# dark triangles. They take the direction of the faces around them.
# From projekt, last step: godot --headless -s ../tests/npc/normalen_import.gd
const LIMIT=.72

# Points of the garment and its sleeves whose normal leaves the surface: index to normal.
static func wrong(mesh):
	var a=mesh.surface_get_arrays(0)
	var v=a[Mesh.ARRAY_VERTEX]
	var stored=a[Mesh.ARRAY_NORMAL]
	var idx=a[Mesh.ARRAY_INDEX]
	var sum={}
	var size={}
	var key=func(i): return Vector3i((v[i]*20000.).round())
	for t in range(0,idx.size(),3):
		var p=v[idx[t]]
		var face=(v[idx[t+2]]-p).cross(v[idx[t+1]]-p)
		for e in 3:
			var k=key.call(idx[t+e])
			sum[k]=sum.get(k,Vector3.ZERO)+face
			size[k]=size.get(k,0.)+face.length()
	var out={}
	for i in v.size():
		if roundi(a[Mesh.ARRAY_TEX_UV][i].x*12.) not in [1,8]: continue
		var k=key.call(i)
		# Real edges such as the hem have faces in many directions.
		if !size.get(k,0.) or sum[k].length()<size[k]*.75: continue
		var n=sum[k].normalized()
		if n.dot(stored[i])<LIMIT: out[i]=n
	return out

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var body=scene.get_node("Body")
		var fix=wrong(body.mesh)
		var surfaces=body.mesh.get("_surfaces")
		var bytes=surfaces[0].vertex_data
		var count=surfaces[0].vertex_count
		assert(!(surfaces[0].format&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
		var stride=(bytes.size()-count*12)/count
		for i in fix:
			var o=fix[i].octahedron_encode()
			bytes.encode_u16(count*12+i*stride,roundi(o.x*65535.))
			bytes.encode_u16(count*12+i*stride+2,roundi(o.y*65535.))
		surfaces[0].vertex_data=bytes
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		mesh.set_meta("kleidung",1)
		print(id," ",fix.size()," Punkte, danach ",wrong(mesh).size())
		body.mesh=mesh
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	quit()
