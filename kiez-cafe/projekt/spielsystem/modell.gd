extends RefCounted
# Places the Blender models from spielsystem/modelle, see tests/spielsystem/Lounge.md.
const Paint=preload("res://kern/farbe.gd")
static var meshes={}

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load("res://spielsystem/modelle/%s.res"%kind)
	return meshes[kind]

# Colour and finish sit in the vertices, one material serves every piece.
static func put(parent,kind,at=Vector3.ZERO,own=null):
	var node=MeshInstance3D.new()
	node.name=kind
	node.mesh=mesh(kind)
	node.material_override=Paint.of(node.mesh) if own==null else own
	node.position=at
	parent.add_child(node)
	return node
