extends RefCounted

# Blender/Kiezkaffee/GLB 00–34. Keep IDs stable for trays, saves and guest orders.
static var dishes={}
static func make(id):
	# Keep the porcelain separate for the guest's eating and drinking animation.
	# Share the station meshes, including both layers of the double panino.
	var kitchen=preload("res://produkte/genuss.gd")
	if id in [18,19] or kitchen.DISHES.has(id):
		var serving=Node3D.new()
		serving.name="Gericht%d"%id
		if !dishes.has("porcelain"):
			var template=preload("res://produkte/atelier/18.scn").instantiate()
			var saucer=template.get_node("Saucer")
			dishes["porcelain"]=[saucer.mesh,saucer.transform]
			template.free()
		var base=MeshInstance3D.new()
		base.name="Saucer"
		base.mesh=dishes["porcelain"][0]
		base.transform=dishes["porcelain"][1]
		serving.add_child(base)
		kitchen.make(serving,id,Vector3.UP*.012)
		return serving
	if !dishes.has(id): dishes[id]=load("res://produkte/atelier/%d.scn"%id)
	var plate=dishes[id].instantiate()
	plate.name="Gericht%d"%id
	for part in plate.get_children(): part.owner=null
	if plate.has_node("Saucer"): plate.move_child(plate.get_node("Saucer"),0)
	return plate
