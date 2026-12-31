extends SceneTree
# Every visible part of the cafe rooms comes from Blender. Only the soft ground
# shadows are flat quads.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","QuadMesh","PlaneMesh","SurfaceTool","casing(",".turn(","g.box(","g.rod(","g.ball(","g.shape("," pole("," box("]
func _initialize(): run.call_deferred()
func run():
	var models={}
	for file in DirAccess.get_files_at("res://laden/modelle"): models[file.get_slice(".",0)]=true
	for file in DirAccess.get_files_at("res://laden"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://laden/"+file)
		for word in SHAPES: assert(word not in text,file+" "+word)
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.05)
	var Fit=load("res://laden/einbau.gd")
	for part in ["Boden","Decke","Waende","Ziegelwand","Front","Pendel","Arbeitszeile","Lagertafel","Papiertonne","Waschraum"]:
		assert(models.has(part) and g.city.has_node(part),part)
	assert(g.city.service_bar.has_node("Vitrine") and g.city.express_bar.has_node("Theke1"))
	assert(g.city.passage.seal.get_child_count()==1 and g.city.divider.get_child_count()==1)
	# Wall paint, floor and venue reach the room shell, not the furniture.
	assert(Fit.coats(true).all(func(m): return m in g.city.shop_mats) and !Fit.coats(false).any(func(m): return m in g.city.shop_mats))
	assert(g.city.get_node("Boden").material_override in Fit.coats(true))
	# Heights that guests, dishes and tills rely on.
	assert(absf(Fit.mesh("Theke0").get_aabb().end.y-1.043)<.003)
	for side in 2:
		var table=Fit.mesh("Tisch%d"%side).get_aabb()
		assert(table.position.y>=-.005 and table.size.z>2.05 and table.size.z<2.35 and table.size.x<1.1)
	assert(absf(Fit.mesh("Arbeitszeile").get_aabb().end.y-1.11)<.01)
	print("EINBAU TEST OK %d Modelle"%models.size())
	quit()
