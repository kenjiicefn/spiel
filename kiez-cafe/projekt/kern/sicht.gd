extends RefCounted
# Draws only what can matter on screen. Small parts vanish once they would
# cover a few pixels, the closed stock room disappears from the street.
# Nothing here touches `visible`, which belongs to the game logic.

# Metres of view per metre of size, by graphics profile.
const REACH=[32.,46.,70.,110.]
const NEAREST=9.
# Wares behind the walls of the store. From the depot door to the last rack.
# The hall itself is never cut off, its open end would show the sky.
const STORE=18.5

# Windowless or deep under a roof: market halls, depot, both furniture houses,
# the rooms behind the cafe and the cellar. Walls keep casting, wares do not.
const ROOFED=[
	AABB(Vector3(9.1,-.2,36.6),Vector3(29.8,4.,9.4)),
	AABB(Vector3(16.,-.2,-31.9),Vector3(16.,5.,11.5)),
	AABB(Vector3(6.4,-.2,22.3),Vector3(10.6,9.,13.2)),
	AABB(Vector3(31.,-.2,22.3),Vector3(10.6,9.,13.2)),
	AABB(Vector3(-14.,-.3,-24.),Vector3(28.,4.2,19.)),
	AABB(Vector3(-14.,-12.,-26.),Vector3(28.,11.8,34.)),
	# The lowest sun comes in below the 3 m panes and ends six metres behind
	# them: the counter side of the cafe, the wash room, gallery and salon.
	AABB(Vector3(-6.2,-.2,-5.2),Vector3(18.4,4.05,4.9)),
	AABB(Vector3(-12.,-.3,-1.),Vector3(6.1,3.5,6.4)),
	AABB(Vector3(-6.2,4.2,-14.2),Vector3(18.4,4.4,11.8)),
]
const WALL=2.3
# Smaller parts lose their sun shadow, by graphics profile.
const SPECK=[.6,.45,.3,.12]

static func roofed(node):
	var box=node.global_transform*node.get_aabb()
	if box.size.y>WALL: return false
	for hall in ROOFED:
		if hall.encloses(box): return true
	return false

static func wares(node,store):
	return store!=null and store.is_ancestor_of(node) and (node.global_transform*node.get_aabb()).size.y<=WALL

# The same shadow covers fewer and fewer pixels, from here on parts have to be
# larger to cast one. Checked while walking around, so nothing stays behind.
const CLOSE=9.
static func speck(profile,away): return SPECK[profile]*maxf(1.,away/CLOSE)

static func shade(node,profile,sheltered,away=0.):
	if !node.has_meta("eigener_schatten"): node.set_meta("eigener_schatten",node.cast_shadow)
	var own=node.get_meta("eigener_schatten")
	var none=sheltered or (node is MeshInstance3D and size(node)<speck(profile,away))
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if none and own==GeometryInstance3D.SHADOW_CASTING_SETTING_ON else own

# One plain copy of all solid parts throws the shadow of a whole car. The parts
# themselves no longer do, that is a dozen surfaces less in every sun pass.
static var silhouettes={}
static func silhouette(car):
	var key=car.scene_file_path
	var parts=car.find_children("*","MeshInstance3D",true,false).filter(func(n): return n.mesh and n.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_ON)
	if !silhouettes.has(key):
		var tool=SurfaceTool.new()
		tool.begin(Mesh.PRIMITIVE_TRIANGLES)
		for part in parts:
			var place=Transform3D.IDENTITY
			var node=part
			while node!=car:
				place=node.transform*place
				node=node.get_parent()
			for k in part.mesh.get_surface_count():
				var paint=part.get_active_material(k)
				if paint is BaseMaterial3D and paint.transparency!=BaseMaterial3D.TRANSPARENCY_DISABLED: continue
				var faces=part.mesh.surface_get_arrays(k)
				var plain=[]
				plain.resize(Mesh.ARRAY_MAX)
				plain[Mesh.ARRAY_VERTEX]=faces[Mesh.ARRAY_VERTEX]
				plain[Mesh.ARRAY_INDEX]=faces[Mesh.ARRAY_INDEX]
				var bare=ArrayMesh.new()
				bare.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,plain)
				tool.append_from(bare,0,place)
		tool.index()
		silhouettes[key]=tool.commit()
	for part in parts:
		part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		part.set_meta("eigener_schatten",part.cast_shadow)
	var caster=MeshInstance3D.new()
	caster.name="Schattenriss"
	caster.mesh=silhouettes[key]
	caster.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY
	car.add_child(caster)

static func size(node):
	var box=node.get_aabb().size
	var grow=node.global_basis.get_scale().abs() if node.is_inside_tree() else Vector3.ONE
	return (box*Vector3(maxf(grow.x,.2),maxf(grow.y,.2),maxf(grow.z,.2))).length()

static func reach(node,profile,cap=INF):
	# The range a scene chose for itself stays an upper limit.
	if !node.has_meta("eigene_sicht"): node.set_meta("eigene_sicht",node.visibility_range_end)
	var own=node.get_meta("eigene_sicht")
	var far=minf(maxf(NEAREST,size(node)*REACH[profile]),cap)
	return minf(far,own) if own>0. else far

# Figures walk and furniture gets moved, so a few parts are checked each frame.
# The tree is walked branch by branch. Collecting all of it at once took longer
# than a whole frame may last. Hidden branches wait until they are shown.
const STEP=32
static var queue=[]
static func watch(g):
	var profile=index_of(g)
	if profile==0: return
	if queue.is_empty(): queue.append(g)
	for i in STEP:
		if queue.is_empty(): return
		var node=queue.pop_back()
		if !is_instance_valid(node) or !node.is_inside_tree(): continue
		if node is Node3D and !node.visible: continue
		if !(node is CanvasItem or node is Viewport): queue.append_array(node.get_children())
		if !(node is MeshInstance3D) or node.mesh==null or !node.is_visible_in_tree(): continue
		if node.has_meta("eigener_schatten") or node.cast_shadow==GeometryInstance3D.SHADOW_CASTING_SETTING_ON: shade(node,profile,roofed(node),node.global_position.distance_to(g.cam.global_position))

static func index_of(g): return preload("res://kern/grafik.gd").index(g.options)

static func text_reach(label):
	if !label.has_meta("eigene_sicht"): label.set_meta("eigene_sicht",label.visibility_range_end)
	var own=label.get_meta("eigene_sicht")
	# Letter height in metres. Below four pixels nobody reads them.
	var far=clampf(label.font_size*label.pixel_size*150.,16.,90.)
	return minf(far,own) if own>0. else far

static func apply(city,profile):
	var store=city.wing.store if city.get("wing") else null
	for node in city.find_children("*","GeometryInstance3D",true,false):
		if node is MeshInstance3D or node is MultiMeshInstance3D:
			shade(node,profile,wares(node,store) or roofed(node))
		# Batches span whole streets, their centre says nothing about distance.
		if !(node is MeshInstance3D or node is Label3D): continue
		if node is MeshInstance3D and node.mesh==null: continue
		# Texts change while playing, their size today is no measure.
		if node is Label3D and !(store!=null and store.is_ancestor_of(node)):
			node.visibility_range_end=text_reach(node)
			continue
		node.visibility_range_end=reach(node,profile,STORE if wares(node,store) else INF)
