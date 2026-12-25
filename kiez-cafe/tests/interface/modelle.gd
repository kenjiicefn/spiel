extends SceneTree
# Visible parts of this area come from Blender, soft floor shadows excepted.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","TorusMesh","QuadMesh","PlaneMesh","casing(",".turn(","crafts.gd\").new(n,true)","Craft.new(actor","a.rod(","a.ball(","a.shape("]
func _initialize():
	var used={}
	for file in DirAccess.get_files_at("res://interface"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://interface/"+file)
		for word in SHAPES: assert(word not in text or file=="barista.gd" or file=="bauen.gd",file+" "+word)
	var Modell=load("res://interface/modell.gd")
	for file in DirAccess.get_files_at("res://interface/modelle"):
		var kind=file.get_slice(".",0)
		var mesh=Modell.mesh(kind)
		assert(mesh.get_surface_count()==1 and mesh.get_aabb().size.length()>0.,kind)
		used[kind]=mesh.get_aabb()
	assert(is_equal_approx(used.Kamerarohr.size.y,1.))
	for k in 6: assert(used.has(["Brille01","Brille02","Brille03","Brille11","Brille12","Brille13"][k]))
	print("MODELLE interface OK %d"%used.size())
	quit()
