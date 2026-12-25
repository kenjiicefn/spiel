extends SceneTree
# Repairs npc/atelier/*.scn in place: jacket hem vertices that atelier.py's source
# mesh assigned to the arm follow the torso again. UV.y stores 1 - arm weight.
# From projekt: godot --headless -s ../tests/npc/saum.gd
# Edits only the UV bytes, so LODs, palette and all other parts stay identical.
const HEM=1.1

func _initialize():
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		var mesh=scene.get_node("Body").mesh
		var arrays=mesh.surface_get_arrays(0)
		var wrong=loose(arrays)
		if wrong.is_empty():
			scene.free()
			continue
		var surfaces=mesh.get("_surfaces")
		var data=surfaces[0].attribute_data
		var count=surfaces[0].vertex_count
		var stride=data.size()/count
		# Colour precedes the float UV pair.
		var offset=stride-4
		for k in wrong:
			assert(is_equal_approx(data.decode_float(k*stride+offset),arrays[Mesh.ARRAY_TEX_UV][k].y))
			data.encode_float(k*stride+offset,1.)
		surfaces[0].attribute_data=data
		mesh.set("_surfaces",surfaces)
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		print(path,"  ",wrong.size()," Punkte")
		scene.free()
	quit()

# Arm vertices without a surface connection to a complete sleeve or hand.
func loose(arrays):
	var v=arrays[Mesh.ARRAY_VERTEX]
	var uv=arrays[Mesh.ARRAY_TEX_UV]
	var index=arrays[Mesh.ARRAY_INDEX]
	var weld={}
	var parent=[]
	var point=[]
	for p in v:
		var key=p.snapped(Vector3.ONE*.0001)
		if !weld.has(key):
			weld[key]=parent.size()
			parent.append(parent.size())
		point.append(weld[key])
	for t in range(0,index.size(),3):
		if uv[index[t]].y>.98 or uv[index[t+1]].y>.98 or uv[index[t+2]].y>.98: continue
		var a=find(parent,point[index[t]])
		for k in 2:
			parent[find(parent,point[index[t+k+1]])]=a
	var size={}
	for k in v.size():
		if uv[k].y<=.98:
			var r=find(parent,point[k])
			size[r]=size.get(r,0)+1
	var result=[]
	for k in v.size():
		if uv[k].y<=.98 and v[k].y<HEM and size[find(parent,point[k])]<40: result.append(k)
	return result

func find(parent,x):
	while parent[x]!=x: x=parent[x]
	return x
