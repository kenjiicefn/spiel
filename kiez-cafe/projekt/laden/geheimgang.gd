extends Node3D
const X=-5.15
const FRAME="243e3c"
const GOLD="dcb473"
var leaf=Node3D.new()
var game
var slide=0.
var seal=Node3D.new()
var bricks=preload("res://kern/crafts.gd").new(seal,true)

func build(c):
	game=c.get_parent()
	c.add_child(self)
	name="Kuechenpassage"
	c.add_child(seal)
	var Craft=preload("res://kern/crafts.gd")
	bricks.finish()
	Craft.new(seal).box(Vector3(X,1.36,-5),Vector3(1.7,2.72,.18),"9c8270")
	add_child(leaf)
	var a=Craft.new(leaf,true)
	var metal=preload("res://produkte/barista.gd").new(leaf)
	metal.casing(Vector3(0,1.29,0),Vector3(1.53,2.58,.075),.024,FRAME,.23)
	for d in [-1,1]:
		a.box(Vector3(0,1.29,d*.039),Vector3(1.43,2.48,.008),"40635b")
		a.box(Vector3(0,.15,d*.046),Vector3(1.43,.2,.012),"9ba8a6")
		a.box(Vector3(-.54,1.13,d*.061),Vector3(.06,.32,.022),"322a24")
		a.rod(Vector3(-.54,.99,d*.079),Vector3(-.54,1.27,d*.079),.017,GOLD)
	a.finish()
	a=Craft.new(self,true)
	for d in [-1,1]:
		a.box(Vector3(X+d*.753,1.3,-4.95),Vector3(.069,2.6,.24),FRAME)
	a.box(Vector3(X,2.62,-4.94),Vector3(1.56,.116,.22),FRAME)
	a.box(Vector3(X,2.56,-4.94),Vector3(1.41,.016,.046),"ffedc5",Vector3.ZERO,true)
	# Kitchen-side casing surrounds the pocket without intersecting the sliding leaf.
	for side in [-1,1]:
		a.box(Vector3(X+side*.764,1.31,-5.345),Vector3(.09,2.62,.105),FRAME)
		a.box(Vector3(X+side*.764,1.31,-5.401),Vector3(.012,2.61,.009),GOLD)
	a.box(Vector3(X,3.3,-5.32),Vector3(1.69,1.4,.075),FRAME)
	a.box(Vector3(X,2.625,-5.36),Vector3(1.68,.105,.1),FRAME)
	a.box(Vector3(X,2.592,-5.414),Vector3(1.49,.018,.012),GOLD)
	a.box(Vector3(X,.004,-5.04),Vector3(1.45,.012,.26),"a7aaa2")
	a.finish()
	refresh(game.state)

func refresh(s):
	visible=s.get("rear_kitchen",false) and s.level
	seal.visible=!visible
	leaf.position=Vector3(X+1.64*smoothstep(0.,1.,slide),0,-5.17)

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
		for worker in game.team.staff:
			if worker.visible and absf(worker.position.x-X)<.93 and absf(worker.position.z+5.17)<.52: return
		for pose in game.poses.values()+[[game.pos]]:
			if abs(pose[0].x-X)<.93 and abs(pose[0].y+5.17)<.42: return
	game.state.kitchen_open=!opened
	game.save()

func contains(p):
	if !visible: return false
	return abs(p.x-X)<.49 and p.y<=-4.7 and p.y>=-5.50 and slide>.93 and game.state.get("kitchen_open",false)
