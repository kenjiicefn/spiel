extends SceneTree
# Every visible part of the extension comes from Blender.
const SHAPES=["BoxMesh","CylinderMesh","SphereMesh","QuadMesh","PlaneMesh","SurfaceTool","casing(",".turn(","a.box(","a.rod(","a.ball(","a.shape(","bar.box(","Craft.new(bot"]
func _initialize(): run.call_deferred()
func run():
	var models={}
	for file in DirAccess.get_files_at("res://ausbau/modelle"): models[file.get_slice(".",0)]=true
	for file in DirAccess.get_files_at("res://ausbau"):
		if !file.ends_with(".gd"): continue
		var text=FileAccess.get_file_as_string("res://ausbau/"+file)
		for word in SHAPES: assert(word not in text,file+" "+word)
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g._process(.05)
	var wing=g.city.wing
	for pair in [[wing.gallery,"Galerie"],[wing.stairs,"Treppe"],[wing.stairs,"Treppenwand"],[wing.infill,"Fluegelwand"],[wing.shutter,"Fluegelfassade"],[wing.store,"Lagerhalle"],[wing.salon.room,"Salon"],[wing.salon.seal,"Salonsperre"],[wing.salon.store_extension,"Salonlager"],[wing.office.room,"Buero"],[wing.office.door,"Buerotuer"],[g.city,"Kellertreppe"]]:
		assert(models.has(pair[1]) and pair[0].has_node(pair[1]),pair[1])
	# Each of the three bath levels swaps the matching parts.
	for level in [1,2,3]:
		wing.bath.refresh([level,level,level,level,level,level])
		for part in ["Badraum","Badwasch","Badspiegel","Badlicht"]:
			assert(wing.bath.room.has_node(part+str(level)),part)
	# The stairs carry people: treads must match the height used for walking.
	var Fit=load("res://ausbau/einbau.gd")
	var points=Fit.mesh("Treppe").surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
	var Stairs=load("res://ausbau/treppe.gd")
	for z in [-1.7,-.5,.8]:
		var top=-9.
		for p in points:
			if absf(p.x-12.75)<.76 and absf(p.z-z)<.16 and p.y<Stairs.height(Vector2(12.75,z))+.2: top=maxf(top,p.y)
		assert(absf(top-Stairs.height(Vector2(12.75,z)))<.2,str(z))
	# No furniture carries a leftover preview plane on the floor.
	for k in 7:
		var art=load("res://ausbau/atelier/%d.scn"%k).instantiate()
		var arr=art.get_node("Base").mesh.surface_get_arrays(0)
		art.free()
		var v=arr[Mesh.ARRAY_VERTEX]
		var t=arr[Mesh.ARRAY_INDEX]
		for j in range(0,t.size(),3):
			var flat=maxf(v[t[j]].y,maxf(v[t[j+1]].y,v[t[j+2]].y))<.01 and arr[Mesh.ARRAY_NORMAL][t[j]].y>.9
			assert(!flat or (v[t[j+1]]-v[t[j]]).cross(v[t[j+2]]-v[t[j]]).length()<.1,"Platte %d"%k)
	print("RAEUME TEST OK %d Modelle"%models.size())
	quit()
