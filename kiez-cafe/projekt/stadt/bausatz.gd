extends Node3D
# Places Blender models from stadt/modelle. Equal models of one 32 m tile share
# a MultiMesh, the instance tint colours the magenta parts of a model.
const FOLDER="res://stadt/modelle/%s.res"
const TILE=32.
# From here on the light version of a model is enough.
const FERN=21.
# And from here on a few hundred big leaves fill the crown of a tree.
const WEIT=48.
static var meshes={}
static var paints={}
var batches={}

# Three coats: closed models, models with open sheets and trees in the wind.
const COATS=["","_offen","_baum"]
static func coat(kind):
	if kind.begins_with("Baum") and kind!="Baumscheibe": return 2
	return 1 if mesh(kind).has_meta("offen") else 0

static func material(tree=0):
	if !paints.has(tree):
		var paint=ShaderMaterial.new()
		paint.shader=load("res://stadt/bausatz%s.gdshader"%COATS[tree])
		paint.set_shader_parameter("surface",load("res://surface.png"))
		paint.set_shader_parameter("oak",load("res://ware/oak.png"))
		paints[tree]=paint
	return paints[tree]

# 0 spring, 1 summer, 2 autumn, 3 winter. Every model of the kit shares the paint.
static func season(id,fresh=false):
	for tree in COATS.size():
		var paint=material(tree)
		paint.set_shader_parameter("spring",1. if id==0 else 0.)
		paint.set_shader_parameter("autumn",1. if id==2 else 0.)
		paint.set_shader_parameter("snow",(1. if fresh else .72) if id==3 else 0.)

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
	# Models with a light version switch by distance, so they need small tiles.
	var tile=6. if has(kind+"_fern") else TILE
	var key="%s|%d|%d"%[kind,floori(spot.origin.x/tile),floori(spot.origin.z/tile)]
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

func batch(kind,name_,spots):
	var multi=MultiMesh.new()
	multi.transform_format=MultiMesh.TRANSFORM_3D
	multi.use_custom_data=true
	# Without white instance colours the vertex colours are multiplied by zero.
	multi.use_colors=true
	multi.mesh=mesh(kind)
	multi.instance_count=spots.size()
	for i in spots.size():
		multi.set_instance_transform(i,spots[i][0])
		multi.set_instance_color(i,Color.WHITE)
		multi.set_instance_custom_data(i,spots[i][1])
	var node=MultiMeshInstance3D.new()
	node.name=name_
	node.multimesh=multi
	# Readable without a graphics card too, unlike the instances themselves.
	node.set_meta("orte",spots.map(func(spot): return spot[0]))
	node.material_override=material(coat(kind))
	add_child(node)
	return node

func finish(sight=0.,shadow=true):
	for key in batches:
		var kind=key.get_slice("|",0)
		var nodes=[batch(kind,key.replace("|","_"),batches[key])]
		if sight>0.: nodes[0].visibility_range_end=sight
		if has(kind+"_fern"):
			nodes.append(batch(kind+"_fern",key.replace("|","_")+"_fern",batches[key]))
			nodes[0].visibility_range_end=FERN
			nodes[1].visibility_range_begin=FERN
			nodes[1].visibility_range_end=sight
			if has(kind+"_weit") and (sight==0. or sight>WEIT):
				nodes.append(batch(kind+"_weit",key.replace("|","_")+"_weit",batches[key]))
				nodes[1].visibility_range_end=WEIT
				nodes[2].visibility_range_begin=WEIT
				nodes[2].visibility_range_end=sight
				# The sun shadow ends before these trees even begin.
				nodes[2].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			if shadow and !(kind in FLAT):
				# The far model is enough for the shadow of a near one.
				var caster=batch(kind+"_fern","Schatten_"+key.replace("|","_"),batches[key])
				caster.visibility_range_end=FERN
				caster.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
				nodes[0].cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if !shadow or kind in FLAT or kind in WALLED:
			for node in nodes: node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	batches.clear()

# Flat on a house wall that throws the same shadow already.
const WALLED=["Fallrohr","Eingang0","Eingang1","Kinoplakat","Wandlaterne","Balkonpflanze"]
# Lies on the ground, casts nothing visible.
const FLAT=["Fahrbahn","Gehweg0","Gehweg1","Gehwegband","Pflaster0","Pflaster1","Vorplatz","Mosaik","Strich","Strichquer","Zebra","Randlinie","Gully","Baumscheibe","Bluetenblatt0","Bluetenblatt1","Herbstlaub0","Herbstlaub1","Schneehaufen0","Schneehaufen1"]
