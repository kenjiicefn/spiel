extends RefCounted
# The renderer lights an object with eight lamps at most. Lamps shine through
# floors here, so big parts would lose their own to those of the other storey.
# Walls, floors and long furniture therefore know only the lamps of their storey.
# Everything small or carried around stays on layer 1 and meets all lamps.
const LOWER=1<<11
const UPPER=1<<12
const HOUSE=Rect2(-13,-26,30,33)
const FLOOR=4.3
const BIG=1.5

# Layer for a part with these bounds, 0 if it belongs to no single storey.
static func storey(box):
	if maxf(box.size.x,box.size.z)<BIG or box.size.length()>45.: return 0
	var middle=box.get_center()
	if !HOUSE.has_point(Vector2(middle.x,middle.z)) or box.position.y< -.5: return 0
	if box.end.y<FLOOR+.1: return LOWER
	return UPPER if box.position.y>FLOOR-.35 else 0

static func movable(node,city):
	while node and node!=city:
		if node.has_method("shelter"): return true
		node=node.get_parent()
	return false

static func assign(city):
	if !is_instance_valid(city) or !city.is_inside_tree(): return
	for part in city.find_children("*","GeometryInstance3D",true,false):
		if part.layers!=1 or part is Label3D: continue
		var layer=storey(part.global_transform*part.get_aabb())
		if layer and !movable(part,city): part.layers=layer
	for lamp in city.find_children("*","Light3D",true,false): limit(lamp,city)
	# Upgrades bring lamps of their own. The city listens, so that this ends with it.
	city.get_tree().node_added.connect(city.lamp_added)

static func later(id,city):
	var lamp=instance_from_id(id)
	if is_instance_valid(lamp) and lamp.is_inside_tree() and is_instance_valid(city) and city.is_ancestor_of(lamp): limit(lamp,city)

static func limit(lamp,city):
	if lamp is DirectionalLight3D: return
	var at=lamp.global_position
	if !HOUSE.grow(4.).has_point(Vector2(at.x,at.z)): return
	lamp.light_cull_mask&=~(UPPER if at.y<FLOOR else LOWER)
	# The lamps of the cellar stairs reach up between the storeys.
	var cellar=city.get_node_or_null("TeamTreppe")
	if at.y< -1. or (cellar and cellar.is_ancestor_of(lamp)): lamp.light_cull_mask&=~LOWER
