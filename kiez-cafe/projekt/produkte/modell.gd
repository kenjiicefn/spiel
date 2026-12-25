extends RefCounted
# Places the Blender models from produkte/modelle, see tests/produkte/Kleinteile.md.
static var meshes={}
static var paint
static var food

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load("res://produkte/modelle/%s.res"%kind)
	return meshes[kind]

# Colour and finish sit in the vertices, one material serves every piece.
static func put(parent,kind,at=Vector3.ZERO,own=null):
	if paint==null:
		paint=ShaderMaterial.new()
		paint.shader=load("res://sight.gdshader")
		paint.set_shader_parameter("surface",load("res://surface.png"))
		paint.set_shader_parameter("oak",load("res://ware/oak.png"))
	var node=MeshInstance3D.new()
	node.name=kind
	node.mesh=mesh(kind)
	node.material_override=paint if own==null else own
	node.position=at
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
