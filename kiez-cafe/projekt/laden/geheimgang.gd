extends Node3D
const X=-5.15
var leaf=Node3D.new()
var game
var slide=0.
var seal=Node3D.new()
const Fit=preload("res://laden/einbau.gd")

func build(c):
	game=c.get_parent()
	c.add_child(self)
	name="Kuechenpassage"
	c.add_child(seal)
	Fit.put(seal,"Ziegelluecke",Vector3.ZERO,0.,true)
	add_child(leaf)
	Fit.put(leaf,"Passagentuer")
	Fit.put(self,"Passagenrahmen")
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
