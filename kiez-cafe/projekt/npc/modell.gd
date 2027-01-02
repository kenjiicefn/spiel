extends RefCounted
# Places the Blender models from npc/modelle, see tests/npc/Ausruestung.md.
const Paint=preload("res://kern/farbe.gd")
static var meshes={}
static var food

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load("res://npc/modelle/%s.res"%kind)
	return meshes[kind]

# Colour and finish sit in the vertices, one material serves every piece.
static func put(parent,kind,at=Vector3.ZERO,own=null):
	var node=MeshInstance3D.new()
	node.name=kind
	node.mesh=mesh(kind)
	node.material_override=Paint.of(node.mesh) if own==null else own
	node.position=at
	# Clothes put on later take the light of the room the figure stands in.
	if "garment" in parent:
		for part in parent.get_children():
			if part is MeshInstance3D:
				node.layers=part.layers
				break
	parent.add_child(node)
	return node

# Baked goods stay warm and matte, without the material patterns of the rooms.
static func bakery():
	if food==null:
		food=StandardMaterial3D.new()
		food.vertex_color_use_as_albedo=true
		food.vertex_color_is_srgb=true
		food.roughness=.62
	return food
