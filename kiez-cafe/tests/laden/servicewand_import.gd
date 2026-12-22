extends SceneTree
func _initialize():
	for key in ["Servicewand","Abzug"]:
		if !import_model(key):
			quit(1)
			return
	quit()

func import_model(key):
	var doc=GLTFDocument.new()
	var state=GLTFState.new()
	var path=OS.get_environment("KIEZ_OUT")
	if path=="": path="/tmp/barista"
	if doc.append_from_file(path.path_join(key+".glb"),state)!=OK:
		return false
	var model=doc.generate_scene(state)
	var part=model.find_children("*","MeshInstance3D",true,false)[0]
	var mesh=ImporterMesh.new()
	for i in part.mesh.get_surface_count():
		mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,part.mesh.surface_get_arrays(i),[],{},part.mesh.surface_get_material(i))
	mesh.generate_lods(25.,60.,[])
	part.mesh=mesh.get_mesh()
	part.visibility_range_end=24.
	part.name=key
	var scene=PackedScene.new()
	var error=scene.pack(part)
	if error==OK: error=ResourceSaver.save(scene,"res://laden/"+key+".scn",ResourceSaver.FLAG_COMPRESS)
	model.free()
	return error==OK
