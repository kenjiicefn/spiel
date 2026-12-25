extends Node3D
# Places Blender models from stadt/modelle. Equal models of one 32 m tile share
# a MultiMesh, the instance tint colours the magenta parts of a model.
const FOLDER="res://stadt/modelle/%s.res"
const TILE=32.
static var meshes={}
static var paint
var batches={}

static func material():
	if paint==null:
		paint=ShaderMaterial.new()
		paint.shader=load("res://stadt/bausatz.gdshader")
		paint.set_shader_parameter("surface",load("res://surface.png"))
		paint.set_shader_parameter("oak",load("res://ware/oak.png"))
	return paint

static var pane
# Transparent paint for window panes.
static func clear(tone=Color(.62,.8,.84,.1),rough=.08):
	if pane==null: pane={}
	var key=str(tone,rough)
	if !pane.has(key):
		var glass=StandardMaterial3D.new()
		glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		glass.albedo_color=tone
		glass.roughness=rough
		pane[key]=glass
	return pane[key]

static func mesh(kind):
	if !meshes.has(kind): meshes[kind]=load(FOLDER%kind)
	return meshes[kind]

static func has(kind): return meshes.has(kind) or ResourceLoader.exists(FOLDER%kind)

func put(kind,at,turn=0.,tint="ffffff",size=1.):
	var spot=at if at is Transform3D else Transform3D(Basis(Vector3.UP,turn).scaled(Vector3.ONE*size),at)
	var key="%s|%d|%d"%[kind,floori(spot.origin.x/TILE),floori(spot.origin.z/TILE)]
	if !batches.has(key): batches[key]=[]
	batches[key].append([spot,Color(tint)])

# One model as its own node, for parts that move, hide or belong to a scene.
static func single(parent,kind,at=Vector3.ZERO,turn=0.,tint="ffffff"):
	var kit=load("res://stadt/bausatz.gd").new()
	kit.name=kind
	parent.add_child(kit)
	kit.put(kind,at,turn,tint)
	kit.finish()
	return kit

func finish(sight=0.,shadow=true):
	for key in batches:
		var kind=key.get_slice("|",0)
		var multi=MultiMesh.new()
		multi.transform_format=MultiMesh.TRANSFORM_3D
		multi.use_custom_data=true
		# Without white instance colours the vertex colours are multiplied by zero.
		multi.use_colors=true
		multi.mesh=mesh(kind)
		multi.instance_count=batches[key].size()
		for i in multi.instance_count:
			multi.set_instance_transform(i,batches[key][i][0])
			multi.set_instance_color(i,Color.WHITE)
			multi.set_instance_custom_data(i,batches[key][i][1])
		var node=MultiMeshInstance3D.new()
		node.name=key.replace("|","_")
		node.multimesh=multi
		node.material_override=material()
		if sight>0.: node.visibility_range_end=sight
		if !shadow or kind in FLAT: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(node)
	batches.clear()

# Lies on the ground, casts nothing visible.
const FLAT=["Fahrbahn","Gehweg0","Gehweg1","Gehwegband","Pflaster0","Pflaster1","Vorplatz","Mosaik","Strich","Strichquer","Zebra","Randlinie","Gully","Baumscheibe"]
