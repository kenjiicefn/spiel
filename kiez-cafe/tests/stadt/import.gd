extends SceneTree
func _initialize():
	for name in ["korb","lieferwagen","19","20","21","22","23","24","ware0","ware1","ware2","ware3","ware4","ware5","ware6","ware7","25","26","27","28","29","30"]:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file("/tmp/kiezwerk/"+name+".glb",state)==OK)
		var root_node=doc.generate_scene(state)
		var scene=PackedScene.new()
		assert(scene.pack(root_node)==OK)
		var dir="stadt/markt" if name.begins_with("ware") or name in ["korb","lieferwagen"] else "ausbau/atelier"
		assert(ResourceSaver.save(scene,"res://"+dir+"/"+name+".scn",ResourceSaver.FLAG_COMPRESS)==OK)
		root_node.free()
	quit()
