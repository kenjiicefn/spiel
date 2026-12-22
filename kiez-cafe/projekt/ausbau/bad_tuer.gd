extends Node

var gate=Vector2(-192.95,-16.03)
var field="cellar_open"
var game
var leaves=[]
var opening=1.

func near_gate(pos):
	return pos.distance_to(gate)<1.8

func passable():
	return game.state.get(field,true) and opening>.92

func apply_pose():
	for leaf in leaves:
		leaf.position.x=leaf.get_meta("side")*lerpf(leaf.get_meta("closed"),.819,smoothstep(0.,1.,opening))

func _process(dt):
	if !game.playing or !game.state.has("bath") or (field=="cellar_open" and !game.state.bath[0]): return
	var opened=game.state.get(field,true)
	opening=move_toward(opening,float(opened),dt*2.35)
	apply_pose()
	if focused() and game.page=="":
		game.hint.show()
		game.hint.text="F · Tür schließen" if opened else "F · Tür öffnen"
		if in_use(): game.hint.text="WC · Besetzt"

func _input(e):
	if !game.playing or game.page!="" or !focused() or game.build.active: return
	if !near_gate(game.pos): return
	var key=e is InputEventKey and e.pressed and !e.echo
	var click=e is InputEventMouseButton and e.pressed and e.button_index==1
	if key and e.keycode in [KEY_F,KEY_E] or click:
		if game.host: toggle(game.pos)
		else: request_toggle.rpc_id(1)
		get_viewport().set_input_as_handled()
@rpc("any_peer","call_remote","reliable")
func request_toggle():
	var id=multiplayer.get_remote_sender_id()
	if game.host and game.poses.has(id): toggle(game.poses[id][0])

func occupied(pos):
	var d=(pos-gate).abs()
	# Include both tracks, the handle and the player radius, also at the jambs.
	return (d.x<.70 and d.y<.64) if field=="team_bath_open" else (d.x<.76 and d.y<.69)

func toggle(pos):
	if in_use(): return
	if !near_gate(pos) or (field=="cellar_open" and !game.state.bath[0]): return
	if game.state.get(field,true):
		for pose in game.poses.values()+[[game.pos]]:
			if occupied(pose[0]): return
	game.state[field]=!game.state.get(field,true)
	game.save()

func in_use():
	var index=3 if field=="team_bath_open" else 4
	return game.state.get("wc_users",{}).has(index)

func focused():
	if !near_gate(game.pos): return false
	var delta=gate-game.pos
	return delta.length()<.23 or delta.normalized().dot(Vector2(-sin(game.yaw),-cos(game.yaw)))>.62
