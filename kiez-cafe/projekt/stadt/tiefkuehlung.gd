extends RefCounted

const POINT=Vector2(329.23,-25.34)
var lid
var amount=0.
var delay=0.

func setup(shop):
	var base=preload("res://stadt/markt/eistruhe.scn").instantiate()
	shop.add_child(base)
	base.position=Vector3(POINT.x-300,shop.Deli.LEVEL,POINT.y)
	base.rotation.y=-PI/2.
	shop.obstacles.append(Rect2(POINT-Vector2(.69,1.39),Vector2(1.42,2.78)))
	shop.Tag.label(base,"BEEREN   /   TIEFKÜHL",Vector3(-.19,.535,.454),.097)
	shop.Tag.label(base,shop.title(107)+"   ·   %d €"%shop.cost(107),Vector3(-.19,.39,.454),.073)
	shop.Tag.label(base,"−18 °C",Vector3(.83,.64,.471),.045)
	var glass=StandardMaterial3D.new()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color=Color(.55,.83,.94,.17)
	glass.roughness=.13
	for side in [-1,1]:
		var frame=preload("res://stadt/markt/schiebeglas.scn").instantiate()
		base.add_child(frame)
		frame.position=Vector3(.525*side,.923 if side==1 else 1.034,0)
		var pane=MeshInstance3D.new()
		pane.mesh=BoxMesh.new()
		pane.mesh.size=Vector3(1.,.008,.689)
		pane.material_override=glass
		pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		frame.add_child(pane)
		if side<0: lid=frame
	for mesh in base.find_children("*","MeshInstance3D",true,false):
		mesh.visibility_range_end=18.

func near(p):
	return p.x>327.42 and p.x<POINT.x and absf(p.y-POINT.y)<1.32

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
