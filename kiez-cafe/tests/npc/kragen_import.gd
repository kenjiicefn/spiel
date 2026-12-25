extends SceneTree
# Swaps the collar in the "Cloth" mesh of every figure, caps in the same mesh stay.
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	var collars=[]
	for name in ["KragenM","KragenF"]:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file(src.path_join(name+".glb"),state)==OK)
		var model=doc.generate_scene(state)
		var item=model.find_children("*","MeshInstance3D",true,false)[0]
		var arrays=item.mesh.surface_get_arrays(0)
		assert(is_equal_approx(arrays[Mesh.ARRAY_TEX_UV][0].y,1.))
		collars.append(arrays)
		model.free()
	for id in 19:
		var path="res://npc/atelier/%d.scn"%id
		var scene=load(path).instantiate()
		# Neck height tells the body shape apart.
		var tall=scene.get_node("Cloth").get_aabb().position.y>1.36
		scene.get_node("Cloth").mesh=join(collars[0 if tall else 1],scene.get_node("Cloth").mesh.surface_get_arrays(0),1.55 if tall else 1.41,id)
		var pack=PackedScene.new()
		assert(pack.pack(scene)==OK)
		assert(ResourceSaver.save(pack,path,ResourceSaver.FLAG_COMPRESS)==OK)
		scene.free()
	print("KRAGEN OK")
	quit()

func join(collar,old,limit,id):
	var tool=SurfaceTool.new()
	tool.begin(Mesh.PRIMITIVE_TRIANGLES)
	for k in collar[Mesh.ARRAY_INDEX]:
		tool.set_uv(collar[Mesh.ARRAY_TEX_UV][k])
		tool.set_normal(collar[Mesh.ARRAY_NORMAL][k])
		tool.add_vertex(collar[Mesh.ARRAY_VERTEX][k])
	var cap=0
	for t in range(0,old[Mesh.ARRAY_INDEX].size(),3):
		var tri=[old[Mesh.ARRAY_INDEX][t],old[Mesh.ARRAY_INDEX][t+1],old[Mesh.ARRAY_INDEX][t+2]]
		if tri.any(func(k):return old[Mesh.ARRAY_VERTEX][k].y<limit): continue
		cap+=1
		for k in tri:
			tool.set_uv(collar[Mesh.ARRAY_TEX_UV][0])
			tool.set_normal(old[Mesh.ARRAY_NORMAL][k])
			tool.add_vertex(old[Mesh.ARRAY_VERTEX][k])
	if cap: print(id," Mütze ",cap)
	tool.index()
	return tool.commit()
