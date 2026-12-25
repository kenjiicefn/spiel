extends SceneTree
# Zeichen.glb and Zeichen.png from zeichen.py become one scene and one texture.
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var doc=GLTFDocument.new()
	var state=GLTFState.new()
	state.create_animations=false
	assert(doc.append_from_file(src.path_join("Zeichen.glb"),state)==OK)
	var model=doc.generate_scene(state)
	assert(model.find_children("*","MeshInstance3D",true,false).size()==7)
	for item in model.find_children("*","MeshInstance3D",true,false):
		var mesh=ImporterMesh.new()
		for i in item.mesh.get_surface_count():
			mesh.add_surface(Mesh.PRIMITIVE_TRIANGLES,item.mesh.surface_get_arrays(i),[],{},item.mesh.surface_get_material(i))
		mesh.generate_lods(25.,60.,[])
		item.mesh=mesh.get_mesh()
		print(item.name," ",item.get_aabb())
	var scene=PackedScene.new()
	assert(scene.pack(model)==OK)
	assert(ResourceSaver.save(scene,"res://laden/blender/Zeichen.scn",ResourceSaver.FLAG_COMPRESS)==OK)
	model.free()
	var icon=PortableCompressedTexture2D.new()
	icon.keep_compressed_buffer=true
	icon.create_from_image(Image.load_from_file(src.path_join("Zeichen.png")),PortableCompressedTexture2D.COMPRESSION_MODE_LOSSLESS)
	assert(ResourceSaver.save(icon,"res://laden/blender/zeichen.res")==OK)
	quit()
