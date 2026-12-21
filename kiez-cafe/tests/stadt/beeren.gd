extends SceneTree
# Rebuild from projekt with Blender 4.3, then Godot 4.7.2.
# blender -b -P ../tests/stadt/beeren.py
# KIEZ_BEEREN=2 blender -b -P ../tests/stadt/beeren.py
# blender -b -P ../tests/stadt/tiefkuehlung.py
# godot --headless --script ../tests/stadt/tiefkuehlung.gd
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var shop=g.shops
	shop.cart=[107,107]
	shop.active_store=2
	shop.update(.016)
	var meshes=[]
	for i in 2:
		var mesh=shop.goods[i][8].find_children("*","MeshInstance3D",true,false)[0].mesh
		assert(mesh not in meshes)
		meshes.append(mesh)
		assert(mesh.surface_get_material(0).vertex_color_use_as_albedo)
		var colors=mesh.surface_get_arrays(0)[Mesh.ARRAY_COLOR]
		assert(Array(colors).any(func(c): return c.r>.35 and c.b<.15))
		assert(Array(colors).any(func(c): return c.b>.15 and c.r<.15))
		var count=0
		for group in shop.find_children("*","MultiMeshInstance3D",true,false):
			if group.multimesh.mesh==mesh: count+=group.multimesh.instance_count
		assert(count==28)
	print("BEEREN OK")
	quit()
