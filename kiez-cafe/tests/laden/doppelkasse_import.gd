extends SceneTree
# Every till shares this model: shop A and B, office counter, both gallery tills.

func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var doc=GLTFDocument.new()
	var state=GLTFState.new()
	if doc.append_from_file(src.path_join("Doppelkasse.glb"),state)!=OK: return quit(1)
	var imported=doc.generate_scene(state)
	var model=Node3D.new()
	model.name="Doppelkasse"
	for item in imported.find_children("*","MeshInstance3D",true,false):
		var mesh=ImporterMesh.new()
		for i in item.mesh.get_surface_count():
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,item.mesh.surface_get_arrays(i),[],{},item.mesh.surface_get_material(i))
		if item.name=="Gehaeuse": mesh.generate_lods(25.,60.,[])
		var part=MeshInstance3D.new()
		part.name=item.name
		part.mesh=mesh.get_mesh()
		part.transform=item.transform
		part.visibility_range_end=32.
		model.add_child(part)
		part.owner=model
		print(part.name," ",part.transform*part.get_aabb())
	assert(model.has_node("LCD") and model.has_node("LCDKunde"))
	var scene=PackedScene.new()
	if scene.pack(model)!=OK or ResourceSaver.save(scene,"res://laden/atelier/2.scn",ResourceSaver.FLAG_COMPRESS)!=OK: return quit(1)
	imported.free()
	model.free()
	print("DOPPELKASSE OK")
	quit()
