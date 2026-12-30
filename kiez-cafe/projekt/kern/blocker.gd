extends RefCounted
# Invisible walls for the occlusion pass. Whatever stands behind a house or
# above the cafe ceiling is not drawn. Boxes stay well inside solid parts, so
# nothing seen through a window or a door ever disappears.

# Cafe ceiling below the gallery, cafe floor above the cellar.
const SLABS=[
	AABB(Vector3(-5.9,3.98,-4.8),Vector3(17.6,.2,10.4)),
	AABB(Vector3(-5.9,-.14,-4.8),Vector3(17.6,.08,10.6)),
]
const STOREY=3.2
# Shop windows show rooms on the ground floor, upstairs the glass is flat.
const SHOP=4.6
# The branch and the store room of the cafe use the ground floor of a house.
const OPEN=[Vector2(-36,22),Vector2(-12,6)]

static func add(vertices,indices,place,box):
	var first=vertices.size()
	for i in 8: vertices.append(place*box.get_endpoint(i))
	for f in [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]:
		for k in [0,1,2,0,2,3]: indices.append(first+f[k])

static func instances(city,kind):
	var out=[]
	for node in city.find_children("*","MultiMeshInstance3D",true,false):
		if node.multimesh==null or node.multimesh.mesh==null: continue
		if node.multimesh.mesh.resource_path.get_file().get_basename()!=kind: continue
		for spot in node.get_meta("orte",[]): out.append(node.global_transform*spot)
	return out

static func build(city):
	var vertices=PackedVector3Array()
	var indices=PackedInt32Array()
	for slab in SLABS: add(vertices,indices,Transform3D.IDENTITY,slab)
	var roofs=instances(city,"Dach")
	for house in instances(city,"Blockganz")+instances(city,"Blockhalb"):
		var spot=Vector2(house.origin.x,house.origin.z)
		var top=STOREY
		for roof in roofs:
			if absf(roof.origin.x-spot.x)<6.5 and absf(roof.origin.z-spot.y)<.1: top=maxf(top,roof.origin.y)
		var open=OPEN.any(func(p): return absf(p.x-spot.x)<6.5 and absf(p.y-spot.y)<.1)
		if !open: add(vertices,indices,house,AABB(Vector3(-5.8,0,-11.7),Vector3(11.6,STOREY,11.7-SHOP)))
		if top>STOREY*1.5: add(vertices,indices,house,AABB(Vector3(-5.8,STOREY+.5,-11.7),Vector3(11.6,top-STOREY-.6,11.)))
	for house in instances(city,"Seitenhaus"): add(vertices,indices,house,AABB(Vector3(-1.6,0,-5.7),Vector3(3.2,11.6,11.4)))
	for house in instances(city,"Eckhaus"): add(vertices,indices,house,AABB(Vector3(-5.6,0,-5.6),Vector3(11.2,9.4,11.2)))
	var shape=ArrayOccluder3D.new()
	shape.set_arrays(vertices,indices)
	var node=OccluderInstance3D.new()
	node.name="Sichtblocker"
	node.occluder=shape
	city.add_child(node)
	return node
