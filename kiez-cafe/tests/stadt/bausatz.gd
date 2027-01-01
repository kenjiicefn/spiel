extends SceneTree
# Everything visible in the city comes from Blender. Only flat light decals on
# the ground and printed pictures may still be plain quads.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","CapsuleMesh","PrismMesh","TorusMesh","SurfaceTool","ImmediateMesh","Craft.new"]
func _initialize(): run.call_deferred()
func run():
	for file in DirAccess.get_files_at("res://stadt"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://stadt/"+file)
		for word in SHAPES: assert(word not in text,file+" "+word)
	# Every model the scripts name exists and is painted by the shared material.
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.05)
	var Kit=load("res://stadt/bausatz.gd")
	var kinds={}
	for node in g.city.kit.get_children():
		assert(node.material_override in [Kit.material(0),Kit.material(1),Kit.material(2)])
		assert(node.multimesh.use_colors and node.multimesh.instance_count>0)
		kinds[str(node.name).get_slice("_",0)]=true
	for kind in ["Fahrbahn","Gully","Muelleimer","Laterne","Ampel","Baum0","Marktladen0","Depot","Poller"]: assert(kinds.has(kind),kind)
	# Seated guests, the counter and the plates keep their heights.
	var table=Kit.mesh("Terrassentisch").get_aabb()
	assert(table.size.z>1.9 and table.size.z<2.4)
	print("BAUSATZ TEST OK %d Modellarten"%kinds.size())
	quit()
