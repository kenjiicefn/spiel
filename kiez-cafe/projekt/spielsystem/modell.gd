extends RefCounted
# Places the Blender models from spielsystem/modelle, see tests/spielsystem/Lounge.md.
static var meshes={}
static var paint

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load("res://spielsystem/modelle/%s.res"%kind)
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
