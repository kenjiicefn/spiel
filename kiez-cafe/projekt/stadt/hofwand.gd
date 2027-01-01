extends RefCounted
# Dresses the bare gable walls on the department stores facing the market court.
const WINDOW=preload("res://stadt/markt/Hoffenster.scn")
const TRELLIS=preload("res://stadt/markt/Spalier.scn")
const LANTERN=preload("res://stadt/markt/Wandlaterne.scn")
# Wall x and outward direction of the two department stores.
const WALLS=[[16.23,1],[31.77,-1]]
const DEPTH=[25.35,28.6,31.85]
const LEVELS=[.95,4.35]

# Geraniums give way to fir and berries over the winter.
static func winter(tree,on):
	var mesh=preload("res://stadt/markt/Hoffenster_winter.res") if on else summer
	if mesh==null: return
	for node in tree.get_nodes_in_group("hoffenster"): (node.multimesh if node is MultiMeshInstance3D else node).mesh=mesh

static var summer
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
	summer=item.mesh
	var many=MultiMesh.new()
	many.transform_format=MultiMesh.TRANSFORM_3D
	many.mesh=item.mesh
	many.instance_count=places.size()
	for i in places.size(): many.set_instance_transform(i,places[i]*item.transform)
	var node=MultiMeshInstance3D.new()
	node.name="Hoffenster"
	node.add_to_group("hoffenster")
	node.multimesh=many
	city.add_child(node)
	# Someone is at home behind three of the windows after dark.
	var lit=ArrayMesh.new()
	for i in item.mesh.get_surface_count():
		if item.mesh.surface_get_material(i).resource_name!="4d6470": continue
		lit.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,item.mesh.surface_get_arrays(i))
	var glow=StandardMaterial3D.new()
	glow.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.albedo_color=Color("f3c987")
	lit.surface_set_material(0,glow)
	for i in [1,4,6]:
		var pane=MeshInstance3D.new()
		pane.name="Hoflicht%d"%i
		pane.mesh=lit
		pane.transform=places[i]*item.transform
		pane.position+=places[i].basis.z*.006
		pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		pane.hide()
		city.add_child(pane)
		city.night_only.append(pane)
	model.free()
