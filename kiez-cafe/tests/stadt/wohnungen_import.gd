extends SceneTree
# Adds the plan of each home to the mesh made by laden/einbau_import.gd, see wohnungen.py.
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	for h in 5:
		var path="res://stadt/wohnungen/Wohnung%d.res"%h
		var json=src.path_join("Wohnung%d.json"%h)
		if !FileAccess.file_exists(json): continue
		var mesh=load(path)
		mesh.set_meta("plan",JSON.parse_string(FileAccess.get_file_as_string(json)))
		assert(ResourceSaver.save(mesh,path,ResourceSaver.FLAG_COMPRESS)==OK)
		print(path," ",mesh.get_aabb())
	quit()
