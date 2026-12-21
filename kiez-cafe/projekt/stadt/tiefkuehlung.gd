extends RefCounted

const POINT=Vector2(329.23,-25.34)
const DOUGH=111
const DOUGH_POINT=Vector2(319.18,-25.34)
var point=POINT
var bakery=false
var lid
var amount=0.
var delay=0.

func setup(shop,is_bakery=false):
	bakery=is_bakery
	point=DOUGH_POINT if bakery else POINT
	var body=preload("res://stadt/markt/backtruhe.scn") if bakery else preload("res://stadt/markt/eistruhe.scn")
	var base=body.instantiate()
	shop.add_child(base)
	base.position=Vector3(point.x-300,shop.Deli.LEVEL,point.y)
	base.rotation.y=PI/2. if bakery else -PI/2.
	shop.obstacles.append(Rect2(point-Vector2(.69,1.39),Vector2(1.42,2.78)))
	var key=DOUGH if bakery else 107
	shop.Tag.label(base,"BACKSTUBE   /   TK" if bakery else "BEEREN   /   TIEFKÜHL",Vector3(-.19,.535,.454),.097)
	shop.Tag.label(base,shop.title(key)+"   ·   %d €"%shop.cost(key),Vector3(-.19,.39,.454),.073)
	shop.Tag.label(base,"−18 °C",Vector3(.83,.64,.471),.045)
	stock_trays(base,0)
	stock_trays(base,1)
	var glass=StandardMaterial3D.new()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color=Color(.55,.83,.94,.17)
	glass.roughness=.13
	for side in [-1,1]:
		var frame=preload("res://stadt/markt/schiebeglas.scn").instantiate()
		base.add_child(frame)
		frame.position=Vector3(.525*side,.923 if side==1 else 1.034,0)
		var pane=preload("res://stadt/markt/thermoglas.scn").instantiate()
		frame.add_child(pane)
		for mesh in pane.find_children("*","MeshInstance3D",true,false):
			mesh.material_override=glass
			mesh.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		if side<0: lid=frame
	for mesh in base.find_children("*","MeshInstance3D",true,false):
		mesh.visibility_range_end=18.

func near(p):
	var distance=(p.x-point.x)*(1. if bakery else -1.)
	return distance>0 and distance<1.81 and absf(p.y-point.y)<1.32

func step(game,dt):
	var someone=near(game.pos)
	if game.online and !someone:
		for pose in game.poses.values():
			if near(pose[0]):
				someone=true
				break
	delay=.75 if someone else maxf(0.,delay-dt)
	var goal=1. if delay>0 else 0.
	if amount==goal: return
	amount=move_toward(amount,goal,dt*1.9)
	lid.position.x=-.525+1.05*smoothstep(0.,1.,amount)

func stock_trays(base,variant):
	var tray=[preload("res://stadt/markt/ware7.scn"),preload("res://stadt/markt/ware7b.scn")][variant]
	if bakery: tray=preload("res://stadt/markt/teigpaket.scn")
	var scene=tray.instantiate()
	var model=scene.find_children("*","MeshInstance3D",true,false)[0]
	var packs=MultiMeshInstance3D.new()
	packs.name=("Teig%d" if bakery else "Beeren%d")%variant
	packs.multimesh=MultiMesh.new()
	packs.multimesh.transform_format=MultiMesh.TRANSFORM_3D
	packs.multimesh.mesh=model.mesh
	var pivot=scene.transform*model.transform
	scene.free()
	packs.multimesh.instance_count=12
	for col in 8:
		for row in 3:
			var i=col*3+row
			if i%2!=variant: continue
			var angle=.066*sin(3.75*i)+(PI if i%5 in [1,3] else 0.)
			var pos=Vector3((col-3.5)*.255,.624,(row-1)*.224+.008*sin(i*1.7))
			packs.multimesh.set_instance_transform(i>>1,Transform3D(Basis(Vector3.UP,angle),pos)*pivot)
	packs.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	packs.visibility_range_end=12.
	base.add_child(packs)
