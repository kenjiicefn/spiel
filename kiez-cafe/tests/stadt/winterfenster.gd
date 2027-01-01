extends SceneTree
# Winter dress of the court windows: fir green and red berries in the flower box.
# Run after hofwand_import.gd and the bundling: godot --headless --path projekt -s ../tests/stadt/winterfenster.gd -- bake
const SOURCE="res://stadt/markt/Hoffenster.scn"
const DEST="res://stadt/markt/Hoffenster_winter.res"
const SWAP={"c54337":"a8201c","da5f4a":"2c4f38","e9a18f":"24452f","5c8b4c":"2f5a3e","4a7a43":"2a5038","396636":"234733"}

func _initialize(): run.call_deferred()
func run():
	if "bake" in OS.get_cmdline_user_args(): bake()
	else: check()

func bake():
	var model=load(SOURCE).instantiate()
	var old=model.find_children("*","MeshInstance3D",true,false)[0].mesh
	var fresh=ImporterMesh.new()
	for i in old.get_surface_count():
		var arrays=old.surface_get_arrays(i)
		if arrays[Mesh.ARRAY_COLOR]:
			var tones=arrays[Mesh.ARRAY_COLOR]
			for k in tones.size():
				var key=tones[k].to_html(false)
				if SWAP.has(key): tones[k]=Color(Color(SWAP[key]),tones[k].a)
			arrays[Mesh.ARRAY_COLOR]=tones
		fresh.add_surface(Mesh.PRIMITIVE_TRIANGLES,arrays,[],{},old.surface_get_material(i),"",old.surface_get_format(i)&Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
	fresh.generate_lods(25.,60.,[])
	assert(ResourceSaver.save(fresh.get_mesh(),DEST,ResourceSaver.FLAG_COMPRESS)==OK)
	model.free()
	print("WINTERFENSTER GEBACKEN")
	quit()

func check():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var winter=load(DEST)
	var sky=root.find_children("*","Node3D",true,false).filter(func(n): return n.get_script()==load("res://stadt/witterung.gd"))[0]
	for day in [23,2]:
		g.state.day=day
		sky.refresh(g.state)
		var many=root.find_children("Hoffenster","MultiMeshInstance3D",true,false)[0]
		assert((many.multimesh.mesh==winter)==(day==23))
		var windows=get_nodes_in_group("hoffenster")
		assert(windows.size()>=5)
		for item in windows: assert(((item.multimesh if item is MultiMeshInstance3D else item).mesh==winter)==(day==23))
	print("WINTERFENSTER OK")
	quit()
