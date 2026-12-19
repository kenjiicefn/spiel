extends Node

var game
var leaves=[]
var opening=1.

func near_gate(pos):
	return pos.distance_to(Vector2(-192.95,-16.03))<1.8

func _process(dt):
	if !game.playing or !game.state.has("bath") or !game.state.bath[0]: return
	var opened=game.state.get("cellar_open",true)
	opening=move_toward(opening,float(opened),dt*2.35)
	for leaf in leaves:
		leaf.position.x=leaf.get_meta("side")*(.323+.667*smoothstep(0.,1.,opening))
	if game.target==58 and game.page=="":
		game.hint.text="F · Tür schließen" if opened else "F · Tür öffnen"

func _input(e):
	if !game.playing or game.page!="" or game.target!=58 or game.build.active: return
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

func toggle(pos):
	if !near_gate(pos) or !game.state.bath[0]: return
	if game.state.get("cellar_open",true):
		for pose in game.poses.values()+[[game.pos]]:
			if pose[0].distance_to(Vector2(-192.95,-16.03))<.66: return
	game.state.cellar_open=!game.state.get("cellar_open",true)
	game.save()
