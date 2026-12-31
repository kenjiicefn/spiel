extends SceneTree
# Turns the GLBs of filialen.py into scenes. Usage, from projekt:
# KIEZ_OUT=... godot --headless -s ../tests/stadt/filialen_import.gd
const KEYS=["Westend","Bahnhof","Universitaet","Buero","Stadtpark","Altstadt","Kaffeewerk"]
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/barista"
	var dest="res://stadt/filialen/"
	DirAccess.make_dir_recursive_absolute(dest)
	for key in KEYS:
		var doc=GLTFDocument.new()
		var state=GLTFState.new()
		state.create_animations=false
		assert(doc.append_from_file(src.path_join(key+".glb"),state)==OK,key)
		var model=doc.generate_scene(state)
		var item=model.find_children("*","MeshInstance3D",true,false)[0]
		# They only appear as pictures in the office.
		item.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		var scene=PackedScene.new()
		assert(scene.pack(model)==OK and ResourceSaver.save(scene,dest+key+".scn",ResourceSaver.FLAG_COMPRESS)==OK)
		print(key," ",item.get_aabb())
		model.free()
	quit()
