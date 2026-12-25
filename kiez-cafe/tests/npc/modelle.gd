extends SceneTree
# Visible parts of this area come from Blender, soft floor shadows excepted.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","TorusMesh","QuadMesh","PlaneMesh","casing(",".turn(","crafts.gd\").new(n,true)","Craft.new(actor","a.rod(","a.ball(","a.shape("]
func _initialize():
	var used={}
	for file in DirAccess.get_files_at("res://npc"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://npc/"+file)
		for word in SHAPES: assert(word not in text or file=="barista.gd" or file=="bauen.gd",file+" "+word)
	var Modell=load("res://npc/modell.gd")
	for file in DirAccess.get_files_at("res://npc/modelle"):
		var kind=file.get_slice(".",0)
		var mesh=Modell.mesh(kind)
		assert(mesh.get_surface_count()==1 and mesh.get_aabb().size.length()>0.,kind)
		used[kind]=mesh.get_aabb()
	# Hands follow the handle of the vacuum at 0.99 m, the mop at 0.82 m.
	assert(used.Sauger.end.y>1.02 and used.Wischmopp.end.y>1.2)
	assert(absf(used.Balken.size.x-.27)<.001)
	print("MODELLE npc OK %d"%used.size())
	quit()
