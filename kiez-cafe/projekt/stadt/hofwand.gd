extends RefCounted
# Dresses the bare gable walls on the department stores facing the market court.
const WINDOW=preload("res://stadt/markt/Hoffenster.scn")
const TRELLIS=preload("res://stadt/markt/Spalier.scn")
const LANTERN=preload("res://stadt/markt/Wandlaterne.scn")
# Wall x and outward direction of the two department stores.
const WALLS=[[16.23,1],[31.77,-1]]
const DEPTH=[25.35,28.6,31.85]
const LEVELS=[.95,4.35]

static func build(city):
	var places=[]
	for wall in WALLS:
		var turn=Basis(Vector3.UP,PI/2.*wall[1])
		for j in 2:
			for k in 3:
				# The climbing plant covers the middle bay.
				if k==1: continue
				places.append(Transform3D(turn,Vector3(wall[0],LEVELS[j],DEPTH[k])))
		var plant=TRELLIS.instantiate()
		plant.transform=Transform3D(turn,Vector3(wall[0],0,DEPTH[1]))
		city.add_child(plant)
		city.block(wall[0]+.21*wall[1],DEPTH[1],.44,1.5)
		for z in [26.98,30.22]:
			var lamp=LANTERN.instantiate()
			lamp.transform=Transform3D(turn,Vector3(wall[0],2.7,z))
			city.add_child(lamp)
	# One draw call per material for all windows.
	var model=WINDOW.instantiate()
	var item=model.find_children("*","MeshInstance3D",true,false)[0]
	var many=MultiMesh.new()
	many.transform_format=MultiMesh.TRANSFORM_3D
	many.mesh=item.mesh
	many.instance_count=places.size()
	for i in places.size(): many.set_instance_transform(i,places[i]*item.transform)
	var node=MultiMeshInstance3D.new()
	node.name="Hoffenster"
	node.multimesh=many
	city.add_child(node)
	model.free()
