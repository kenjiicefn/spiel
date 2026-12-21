extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var unit=preload("res://ausbau/wohnstudio.gd").make(10)
	root.add_child(unit)
	var boxes=[]
	for id in [22,23,24,31,33]:
		var plate=unit.get_node("Gericht%d"%id)
		var bounds=AABB(plate.position,Vector3.ZERO)
		for mesh in plate.find_children("*","MeshInstance3D",true,false):
			bounds=bounds.merge(mesh.global_transform*mesh.get_aabb())
		assert(bounds.size.y>.05)
		assert(absf(bounds.position.x)<.438 and bounds.end.x<.438)
		assert(bounds.position.z>-.30 and bounds.end.z<.31)
		assert(bounds.end.y<(1.07 if id<30 else 1.37))
		for other in boxes: assert(!bounds.intersects(other))
		boxes.append(bounds)
	print("VITRINE OK")
	quit()
