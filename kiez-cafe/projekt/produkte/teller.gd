extends RefCounted

# Blender/Kiezkaffee/GLB 00–34. Keep IDs stable for trays, saves and guest orders.
static var dishes={}
static func make(id):
	if !dishes.has(id): dishes[id]=load("res://produkte/atelier/%d.scn"%id)
	var plate=dishes[id].instantiate()
	plate.name="Gericht%d"%id
	for part in plate.get_children(): part.owner=null
	if plate.has_node("Saucer"): plate.move_child(plate.get_node("Saucer"),0)
	if id in [12,13]: plate.get_child(1).name="Eis"
	return plate
