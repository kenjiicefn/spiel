extends SceneTree
# The inner layer of the fringe ends behind the forehead, before it showed as a
# dark speck below the brow of the small figures.
# From projekt, last step: godot --headless -s ../tests/npc/pony_import.gd
const DEPTH=.008

# Height of the forehead towards the front at a point, or -1 beside it.
static func forehead(faces,x,y):
	var best=-1.
	for i in range(0,faces.size(),3):
		var a=faces[i]; var b=faces[i+1]; var c=faces[i+2]
		if maxf(a.x,maxf(b.x,c.x))<x or minf(a.x,minf(b.x,c.x))>x or maxf(a.y,maxf(b.y,c.y))<y or minf(a.y,minf(b.y,c.y))>y: continue
		var hit=Geometry3D.ray_intersects_triangle(Vector3(x,y,.3),Vector3.FORWARD,a,b,c)
		if hit!=null: best=maxf(best,hit.z)
	return best

static func skin(scene):
	var a=scene.get_node("Body").mesh.surface_get_arrays(0)
	var v=a[Mesh.ARRAY_VERTEX]
	var out=PackedVector3Array()
	var idx=a[Mesh.ARRAY_INDEX]
	for t in range(0,idx.size(),3):
		var p=v[idx[t]]
		if p.z>.05 and p.y>1.47 and p.y<1.57 and absf(p.x)<.07: out.append_array([p,v[idx[t+1]],v[idx[t+2]]])
	return out

static func inner(p):
	return p.z>.06 and absf(p.x)<.05 and p.y>1.485 and p.y<1.5225

func _initialize():
	for id in range(1,19,2):
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var hair=scene.get_node("Hair")
		var faces=skin(scene)
		var v=hair.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
		var surfaces=hair.mesh.get("_surfaces")
		assert(!(surfaces[0].format&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES))
		var bytes=surfaces[0].vertex_data
		var moved=0
		for i in v.size():
			if !inner(v[i]): continue
			var z=forehead(faces,v[i].x,v[i].y)
			if z<0. or v[i].z>z+.0025 or v[i].z<=z-DEPTH: continue
			bytes.encode_float(i*12+8,z-DEPTH)
			moved+=1
		surfaces[0].vertex_data=bytes
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		for key in hair.mesh.get_meta_list(): mesh.set_meta(key,hair.mesh.get_meta(key))
		hair.mesh=mesh
		print("%d Punkte %d"%[id,moved])
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	quit()
