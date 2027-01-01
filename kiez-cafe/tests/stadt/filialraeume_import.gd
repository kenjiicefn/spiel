extends SceneTree
# Adds the walking plan to the branch rooms made by laden/einbau_import.gd.
# From projekt: KIEZ_OUT=... KIEZ_DEST=res://stadt/filialen/ godot --headless -s ../tests/laden/einbau_import.gd -- Raum0 ...
# then KIEZ_OUT=... godot --headless -s ../tests/stadt/filialraeume_import.gd
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	for p in 10:
		var path="res://stadt/filialen/Raum%d.res"%p
		# Only rooms that were built just now.
		if !FileAccess.file_exists(src.path_join("Raum%d.json"%p)): continue
		var mesh=load(path)
		mesh.set_meta("plan",JSON.parse_string(FileAccess.get_file_as_string(src.path_join("Raum%d.json"%p))))
		var failed=ResourceSaver.save(mesh,path,ResourceSaver.FLAG_COMPRESS)
		assert(failed==OK)
		print(path," ",mesh.get_aabb())
	quit()
