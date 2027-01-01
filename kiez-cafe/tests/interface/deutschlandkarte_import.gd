extends SceneTree
# Adds the place on the map to each landmark, see deutschlandkarte.py.
func _initialize():
	var places=JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("KIEZ_OUT").path_join("Karten.json")))
	for name in places:
		var path="res://interface/modelle/%s.res"%name
		var mesh=load(path)
		mesh.set_meta("at",Vector3(places[name][0],places[name][1],places[name][2]))
		assert(ResourceSaver.save(mesh,path,ResourceSaver.FLAG_COMPRESS)==OK)
	quit()
