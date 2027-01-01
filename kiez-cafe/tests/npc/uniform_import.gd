extends SceneTree
# The team wears the apron model of ausruestung.py. This takes the old stiff
# one out of the figures 12 to 16, glasses and jewellery stay.
func _initialize():
	for id in range(12,17):
		var path="res://npc/atelier/%d.scn"%id
		var figure=load(path).instantiate()
		var line=(1.22 if id%2 else 1.33)+.17
		for part in ["Base","Metal"]:
			var node=figure.get_node_or_null(part)
			if !node: continue
			var a=node.mesh.surface_get_arrays(0)
			var tool=SurfaceTool.new()
			tool.begin(Mesh.PRIMITIVE_TRIANGLES)
			var kept=0
			for i in range(0,a[Mesh.ARRAY_INDEX].size(),3):
				var t=[0,1,2].map(func(k): return a[Mesh.ARRAY_INDEX][i+k])
				if t.any(func(v): return a[0][v].y<line): continue
				kept+=1
				for v in t:
					tool.set_normal(a[Mesh.ARRAY_NORMAL][v])
					tool.set_color(a[Mesh.ARRAY_COLOR][v])
					if a[Mesh.ARRAY_TEX_UV]: tool.set_uv(a[Mesh.ARRAY_TEX_UV][v])
					tool.add_vertex(a[0][v])
			print(id," ",part," ",a[Mesh.ARRAY_INDEX].size()/3," -> ",kept)
			if kept==a[Mesh.ARRAY_INDEX].size()/3: continue
			if !kept:
				figure.remove_child(node)
				node.free()
				continue
			tool.index()
			var source=ImporterMesh.new()
			source.add_surface(Mesh.PRIMITIVE_TRIANGLES,tool.commit_to_arrays(),[],{},node.mesh.surface_get_material(0))
			source.generate_lods(25.,60.,[])
			node.mesh=source.get_mesh()
		var scene=PackedScene.new()
		if scene.pack(figure)!=OK or ResourceSaver.save(scene,path,ResourceSaver.FLAG_COMPRESS)!=OK: quit(1)
		figure.free()
	quit()
