extends RefCounted
# Places the Blender fittings from laden/modelle, see tests/laden/Einbau.md.
# Room shell pieces take the style of the cafe: wall paint, paper, floor, venue.
const FOLDER="res://laden/modelle/%s.res"
const Paint=preload("res://kern/farbe.gd")
static var meshes={}
static var panes={}

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load(FOLDER%kind)
	return meshes[kind]

# Both coats of a style, for changes to walls and floor.
static func coats(style=false): return [false,true].map(func(open): return Paint.coat(open,"laden" if style else ""))

static func put(parent,kind,at=Vector3.ZERO,turn=0.,style=false):
	var node=MeshInstance3D.new()
	node.name=kind
	node.mesh=mesh(kind)
	node.material_override=Paint.of(mesh(kind),"laden" if style else "")
	node.position=at
	node.rotation.y=turn
	parent.add_child(node)
	return node

# Many equal pieces in one draw call.
static func rows(parent,kind,spots,style=false):
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_colors=true
	multi.mesh=mesh(kind)
	multi.instance_count=spots.size()
	for i in spots.size():
		multi.set_instance_transform(i,Transform3D(Basis.IDENTITY,spots[i]))
		multi.set_instance_color(i,Color.WHITE)
	var node=MultiMeshInstance3D.new()
	node.name=kind
	node.multimesh=multi
	node.material_override=Paint.of(mesh(kind),"laden" if style else "")
	parent.add_child(node)
	return node

# Transparent pane, the unit block is stretched to its size.
static func pane(parent,at,size,tone=Color(.62,.85,.93,.125),metal=.48):
	if !panes.has(tone):
		var m=StandardMaterial3D.new()
		m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		m.albedo_color=tone
		m.roughness=.08
		m.metallic=metal
		panes[tone]=m
	var node=put(parent,"Scheibe",at)
	node.scale=size
	node.material_override=panes[tone]
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return node
