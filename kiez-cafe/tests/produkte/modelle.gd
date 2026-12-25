extends SceneTree
# Visible parts of this area come from Blender, soft floor shadows excepted.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","TorusMesh","QuadMesh","PlaneMesh","casing(",".turn(","crafts.gd\").new(n,true)","Craft.new(actor","a.rod(","a.ball(","a.shape("]
func _initialize():
	var used={}
	for file in DirAccess.get_files_at("res://produkte"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://produkte/"+file)
		for word in SHAPES: assert(word not in text or file=="barista.gd" or file=="bauen.gd",file+" "+word)
	var Modell=load("res://produkte/modell.gd")
	for file in DirAccess.get_files_at("res://produkte/modelle"):
		var kind=file.get_slice(".",0)
		var mesh=Modell.mesh(kind)
		assert(mesh.get_surface_count()==1 and mesh.get_aabb().size.length()>0.,kind)
		used[kind]=mesh.get_aabb()
	# Extraction scales a jet of one metre between spout and cup.
	assert(is_equal_approx(used.Strahl.size.y,1.) and absf(used.Strahl.position.y+.5)<.001)
	for id in [8,9,14,15]: assert(absf(used["Gebaeck%d"%id].size.x-.194)<.012 and used["Gebaeck%d"%id].position.y>=0.)
	print("MODELLE produkte OK %d"%used.size())
	quit()
