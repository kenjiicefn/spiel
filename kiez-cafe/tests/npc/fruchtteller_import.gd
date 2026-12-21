extends SceneTree
func _initialize():
	for name in ["obstteller","apfel","orange","birne"]:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		assert(doc.append_from_file("/tmp/kiezwerk/"+name+".glb",state)==OK)
		var root_node=doc.generate_scene(state)
		var scene=PackedScene.new()
		assert(scene.pack(root_node)==OK)
		var dir="npc/atelier"
		assert(ResourceSaver.save(scene,"res://"+dir+"/"+name+".scn",ResourceSaver.FLAG_COMPRESS)==OK)
		root_node.free()
	quit()
