extends RefCounted
# Draws only what can matter on screen. Small parts vanish once they would
# cover a few pixels, the closed stock room disappears from the street.
# Nothing here touches `visible`, which belongs to the game logic.

# Metres of view per metre of size, by graphics profile.
const REACH=[32.,46.,70.,110.]
const NEAREST=9.
# Wares behind the walls of the store, seen through its door at most.
const STORE=15.

# Windowless or deep under a roof: market halls, depot, both furniture houses,
# the rooms behind the cafe and the cellar. Walls keep casting, wares do not.
const ROOFED=[
	AABB(Vector3(9.1,-.2,36.6),Vector3(29.8,4.,9.4)),
	AABB(Vector3(16.,-.2,-31.9),Vector3(16.,5.,11.5)),
	AABB(Vector3(6.4,-.2,22.3),Vector3(10.6,9.,13.2)),
	AABB(Vector3(31.,-.2,22.3),Vector3(10.6,9.,13.2)),
	AABB(Vector3(-14.,-.3,-24.),Vector3(28.,4.2,19.)),
	AABB(Vector3(-14.,-12.,-26.),Vector3(28.,11.8,34.)),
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

static func shade(node,profile,sheltered):
	if !node.has_meta("eigener_schatten"): node.set_meta("eigener_schatten",node.cast_shadow)
	var own=node.get_meta("eigener_schatten")
	var none=sheltered or (node is MeshInstance3D and size(node)<SPECK[profile])
	node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF if none and own==GeometryInstance3D.SHADOW_CASTING_SETTING_ON else own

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
			shade(node,profile,(store!=null and store.is_ancestor_of(node)) or roofed(node))
		# Batches span whole streets, their centre says nothing about distance.
		if !(node is MeshInstance3D or node is Label3D): continue
		if node is MeshInstance3D and node.mesh==null: continue
		# Texts change while playing, their size today is no measure.
		if node is Label3D and !(store!=null and store.is_ancestor_of(node)):
			node.visibility_range_end=text_reach(node)
			continue
		var inside=store!=null and store.is_ancestor_of(node)
		node.visibility_range_end=reach(node,profile,STORE if inside else INF)
