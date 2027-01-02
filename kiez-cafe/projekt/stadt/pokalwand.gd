extends Node3D
# Every award of spielsystem/erfolge.gd stands at home as a small trophy, always on
# its own place. Models in tests/stadt/pokale.py.
const FOLDER="res://stadt/wohnungen/%s.res"
const ROW=8
const ROWS=5
# Left end of the lowest board, as wide as the wall is free in each home: x, y, z, turn.
const PLACE=[[1.56,1.42,3.69,PI],[-4.19,1.62,-1.45,PI/2.],[5.99,1.45,-3.2,-PI/2.],[1.84,1.5,5.29,PI],[-8.49,1.35,-4.5,PI/2.]]
# How far from the wall one stands: a bed or the stairs can be in front of it.
const AWAY=[.55,2.5,.55,1.7,.55]
# Bronze, silver and gold by how hard the award is, later ones are silver.
const WORTH="0120010101"+"1112110022"+"2201021112"+"2212012222"
const METAL=["d08a4e","d6dee2","f2c14e"]

static func worth(i): return int(WORTH[i]) if i<WORTH.length() else 1
static func spot(i): return Vector3(-.595+i%ROW*.17,.001+(ROWS-1-int(i/ROW))*.166,.066)

static func build(h,won,layer):
	var wall=new()
	wall.name="Pokalwand"
	var e=PLACE[h]
	wall.position=Vector3(e[0],e[1],e[2])
	wall.rotation.y=e[3]
	var board=MeshInstance3D.new()
	board.mesh=load(FOLDER%"Pokalwand")
	wall.add_child(board)
	for shape in 4:
		var mine=range(ROW*ROWS).filter(func(i): return i%4==shape and won.has(i))
		if mine.is_empty(): continue
		var row=MultiMesh.new()
		row.transform_format=MultiMesh.TRANSFORM_3D
		row.use_colors=true
		row.mesh=load(FOLDER%("Pokal%d"%shape))
		row.instance_count=mine.size()
		for k in mine.size():
			row.set_instance_transform(k,Transform3D(Basis().scaled(Vector3.ONE*1.25),spot(mine[k])))
			row.set_instance_color(k,Color(METAL[worth(mine[k])]))
		var node=MultiMeshInstance3D.new()
		node.multimesh=row
		wall.add_child(node)
	for part in wall.get_children():
		part.material_override=preload("res://kern/farbe.gd").coat(true)
		part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		part.layers=layer
	return wall
