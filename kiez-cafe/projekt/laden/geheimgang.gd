extends Node3D
const X=-5.15
const WOOD="855338"
const GOLD="dcb473"
var leaf=Node3D.new()
var game
var slide=0.
var seal=Node3D.new()

func build(c):
	game=c.get_parent()
	c.add_child(self)
	name="Kuechenpassage"
	c.add_child(seal)
	var Craft=preload("res://kern/crafts.gd")
	Craft.new(seal).box(Vector3(X,1.36,-5),Vector3(1.7,2.72,.18),"9c8270")
	add_child(leaf)
	var a=Craft.new(leaf,true)
	a.box(Vector3(0,1.29,0),Vector3(1.48,2.58,.075),"493126")
	for j in 17:
		a.box(Vector3((j-8)*.086,1.29,.045),Vector3(.079,2.57,.022),WOOD if j%3 else "976243")
	for d in [-1,1]:
		a.box(Vector3(-.54,1.13,d*.061),Vector3(.06,.32,.022),"322a24")
		a.rod(Vector3(-.54,.99,d*.079),Vector3(-.54,1.27,d*.079),.017,GOLD)
	a.finish()
	a=Craft.new(self,true)
	for d in [-1,1]:
		a.box(Vector3(X+d*.753,1.3,-4.95),Vector3(.069,2.6,.24),WOOD)
	a.box(Vector3(X,2.62,-4.94),Vector3(1.56,.116,.22),WOOD)
	# Service corridor turns behind the stockroom and joins the aisle between the machines.
	for y in [-.081,2.91]:
		a.box(Vector3(X,y,-9.86),Vector3(1.7,.16,9.73),"796d5d")
		a.box(Vector3(1.8,y,-15.58),Vector3(15.6,.16,1.73),"796d5d")
		a.box(Vector3(8.86,y,-11.65),Vector3(1.48,.16,6.14),"796d5d")
	for rect in [[-6,-10.7,.12,11.44],[-4.3,-9.87,.12,9.74],[1.8,-16.43,15.6,.12],[1.92,-14.71,12.46,.12],[8.13,-11.64,.12,6.2],[8.86,-8.56,1.54,.12],[9.58,-13.93,.12,5.08]]:
		var p=Vector3(rect[0],1.43,rect[1])
		a.box(p,Vector3(rect[2],2.86,rect[3]),"34584e")
		for h in [.14,1.03]:
			a.box(Vector3(p.x,h,p.z),Vector3(rect[2]+.025,.042,rect[3]+.025),GOLD)
	for spot in [Vector2(X,-7),Vector2(X,-11),Vector2(X,-15.5),Vector2(-1,-15.5),Vector2(3.5,-15.5),Vector2(8.8,-15.5),Vector2(8.8,-11)]:
		a.box(Vector3(spot.x,2.799,spot.y),Vector3(.67,.04,.14),"ffe6ae",Vector3.ZERO,true)
		c.wing.light(self,Vector3(spot.x,2.44,spot.y))
	a.finish()
	refresh(game.state)

func refresh(s):
	visible=s.get("rear_kitchen",false) and s.level
	seal.visible=!visible
	leaf.position=Vector3(X+1.57*smoothstep(0.,1.,slide),0,-5.17)

func near(p):
	return p.distance_to(Vector2(X,-5.17))<1.53

func focus():
	if !visible or !game.playing or game.page!="" or game.build.active or !near(game.pos): return false
	var delta=Vector2(X,-5.17)-game.pos
	return delta.length()<.48 or delta.normalized().dot(Vector2(-sin(game.yaw),-cos(game.yaw)))>.62

func _process(dt):
	var opened=game.state.get("kitchen_open",false)
	slide=move_toward(slide,float(opened),dt*2.15)
	refresh(game.state)
	if focus():
		game.hint.show()
		game.hint.text="E   ·   Durchgang "+("schließen" if opened else "öffnen")

func _input(e):
	if !focus() or !(e is InputEventKey and e.pressed and !e.echo and e.keycode==KEY_E): return
	get_viewport().set_input_as_handled()
	if game.host: toggle(game.pos)
	else: request.rpc_id(1)

@rpc("any_peer","call_remote","reliable")
func request():
	var id=multiplayer.get_remote_sender_id()
	if game.host and game.poses.has(id): toggle(game.poses[id][0])

func toggle(p):
	if !visible or !near(p): return
	var opened=game.state.get("kitchen_open",false)
	if opened:
		for pose in game.poses.values()+[[game.pos]]:
			if abs(pose[0].x-X)<.93 and abs(pose[0].y+5.17)<.42: return
	game.state.kitchen_open=!opened
	game.save()

func contains(p):
	if !visible: return false
	if abs(p.x-X)<.49 and p.y<=-4.7 and p.y>=-16.04:
		return abs(p.y+5.17)>.32 or (slide>.93 and game.state.get("kitchen_open",false))
	return (p.x>=X and p.x<9.23 and abs(p.y+15.58)<.45) or (abs(p.x-8.86)<.37 and p.y>=-15.58 and p.y< -8.97) or (p.x>=8.86 and p.x<9.97 and abs(p.y+9.34)<.35)
