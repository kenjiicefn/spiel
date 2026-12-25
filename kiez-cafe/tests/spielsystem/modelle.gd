extends SceneTree
# Visible parts of this area come from Blender, soft floor shadows excepted.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","TorusMesh","QuadMesh","PlaneMesh","casing(",".turn(","crafts.gd\").new(n,true)","Craft.new(actor","a.rod(","a.ball(","a.shape("]
func _initialize():
	var used={}
	for file in DirAccess.get_files_at("res://spielsystem"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://spielsystem/"+file)
		for word in SHAPES: assert(word not in text or file=="barista.gd" or file=="bauen.gd",file+" "+word)
	var Modell=load("res://spielsystem/modell.gd")
	for file in DirAccess.get_files_at("res://spielsystem/modelle"):
		var kind=file.get_slice(".",0)
		var mesh=Modell.mesh(kind)
		assert(mesh.get_surface_count()==1 and mesh.get_aabb().size.length()>0.,kind)
		used[kind]=mesh.get_aabb()
	for kind in ["Sofa15","Sofa16","Couchtisch","Polsterhocker"]: assert(absf(used[kind].position.y)<.02,kind)
	assert(used.Sofa16.size.x>used.Sofa15.size.x)
	print("MODELLE spielsystem OK %d"%used.size())
	quit()
