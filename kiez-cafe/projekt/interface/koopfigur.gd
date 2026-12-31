extends Node
# Only exchange editor indices. Never load a model or file supplied by a peer.
const Profile=preload("res://interface/figur.gd")
const Calls=preload("res://interface/zuruf.gd")
var looks={}
var calls=Calls.new()
var session=null

func _ready():
	calls.name="Zuruf"
	calls.g=get_parent()
	add_child(calls)
	multiplayer.peer_disconnected.connect(func(id): looks.erase(id))

static func valid(data):
	if data.size()!=8: return false
	for i in 8:
		if data[i]>=[8,8,8,8,8,3,4,4][i]: return false
	return true

@rpc("any_peer","reliable")
func introduce(data:PackedByteArray):
	var id=multiplayer.get_remote_sender_id()
	if !multiplayer.is_server() or id<=1 or looks.has(id) or !valid(data): return
	looks[id]=data
	for key in looks:
		if key!=id: show_look.rpc_id(id,key,looks[key])
	show_look.rpc(id,data)

@rpc("authority","reliable")
func show_look(id:int,data:PackedByteArray):
	if id>0 and valid(data): looks[id]=data

func update_players(game):
	if !game.online or !game.playing:
		session=null
		looks.clear()
		return
	if session!=multiplayer.multiplayer_peer:
		session=multiplayer.multiplayer_peer
		looks.clear()
		var profile=Profile.new()
		profile.load_profile()
		var data=PackedByteArray(profile.values)
		if game.host:
			looks[1]=data
			show_look.rpc(1,data)
		else: introduce.rpc_id(1,data)
	for id in game.remote:
		var old=game.remote[id]
		if !looks.has(id) or old.has_meta("editor_look"): continue
		var profile=Profile.new()
		profile.values=Array(looks[id])
		var avatar=profile.make_model()
		avatar.position=old.position
		avatar.rotation=old.rotation
		avatar.set_meta("editor_look",looks[id])
		game.add_child(avatar)
		game.remote[id]=avatar
		old.hide()
		old.queue_free()
