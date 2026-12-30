extends SceneTree
# Sleeves are cloth down to their real end, hands are skin all the way up.
# Before, a level line cut through both and left a skin coloured rim at the
# wrist. Only the material number per vertex changes, never the Blender shape.
# From projekt: godot --headless -s ../tests/npc/aermel_import.gd
static func pieces(mesh):
	var a=mesh.surface_get_arrays(0)
	var v=a[Mesh.ARRAY_VERTEX]
	var idx=a[Mesh.ARRAY_INDEX]
	var up=range(v.size())
	var weld={}
	var rep=[]
	for i in v.size():
		var k=Vector3i((v[i]*20000.).round())
		if !weld.has(k): weld[k]=i
		rep.append(weld[k])
	var find=func(x):
		while up[x]!=x:
			up[x]=up[up[x]]
			x=up[x]
		return x
	for t in range(0,idx.size(),3):
		var r=find.call(rep[idx[t]])
		for e in [1,2]: up[find.call(rep[idx[t+e]])]=r
	var found={}
	for i in v.size():
		var r=find.call(rep[i])
		if !found.has(r): found[r]=[]
		found[r].append(i)
	return found.values()

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var body=scene.get_node("Body")
		var uv=body.mesh.surface_get_arrays(0)[Mesh.ARRAY_TEX_UV]
		var surfaces=body.mesh.get("_surfaces")
		var bytes=surfaces[0].attribute_data
		assert(bytes.size()==uv.size()*8)
		var changed=0
		for piece in pieces(body.mesh):
			var arm=piece.filter(func(i): return uv[i].y<.5)
			if arm.is_empty(): continue
			# The hands are pieces of their own, the sleeves belong to the garment.
			var hand=arm.size()==piece.size()
			for i in arm:
				var kind=0 if hand else 1
				if roundi(uv[i].x*12.)==kind: continue
				bytes.encode_float(i*8,kind/12.)
				changed+=1
		surfaces[0].attribute_data=bytes
		var mesh=ArrayMesh.new()
		mesh.set("_surfaces",surfaces)
		mesh.set_meta("kleidung",1)
		scene.get_node("Body").mesh=mesh
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		print(path," ",changed," Punkte")
		scene.free()
	quit()
