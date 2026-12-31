extends Node
const Kit=preload("res://stadt/bausatz.gd")

const WIDTH=.92
# Shelves stand clear of the window display and the fruit crates, so both side
# aisles can be entered from either end.
const START=-28.02
var panels=[]
var target=-1
var game
# One opening per pair of overlapping tracks. No runtime door state in saves.
var desired=[-1,-1,-1,-1,-1,-1]
var opened=[-1,-1,-1,-1,-1,-1]
var travel=[0.,0.,0.,0.,0.,0.]
var lease=[0.,0.,0.,0.,0.,0.]
var heartbeat=0.
var previous_peers=PackedInt32Array()
var active:
	get:
		for id in opened:
			if id>=0: return id
		return -1
var amount:
	get: return travel[active>>1] if active>=0 else 0.

func setup(shop):
	game=shop.game
	# A stable RPC path below the game, independent of generated city node names.
	name="DepotCooling"
	game.add_child.call_deferred(self)
	for side in [1,-1]:
		for i in 6:
			var door=preload("res://stadt/markt/kuehltuer.scn").instantiate()
			shop.add_child(door)
			door.position=Vector3(24-side*(1.55-.054*(i%2)),.996,START+WIDTH*(i+.5))
			door.rotation.y=side*PI/2.
			var window=MeshInstance3D.new()
			window.mesh=Kit.mesh("GlasKuehl")
			window.material_override=Kit.clear(Color(.56,.85,.98,.14),.12)
			window.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			door.add_child(window)
			shop.Tag.label(door,"+4 °C",Vector3(-.309,.772,.017),.046)
			for mesh in door.find_children("*","MeshInstance3D",true,false):
				mesh.visibility_range_end=19.
			panels.append(door)

func aim(eye,ray,nearest):
	# Intersect the actual staggered tracks before the deeper shelf surface.
	target=-1
	if eye.x<22.51 or eye.x>25.49 or absf(ray.x)<.001: return null
	var offset=0 if ray.x<0 else 6
	var side=1 if offset==0 else -1
	for track in 2:
		var x=24-side*(1.55-.054*track)
		var distance=(x-eye.x)/ray.x
		if distance<0 or distance>nearest: continue
		var point=eye+ray*distance
		if point.y<.091 or point.y>1.901: continue
		var index=floori((point.z-START)/WIDTH)
		if index<0 or index>=6 or index%2!=track: continue
		target=offset+index
		return point
	return null

func closed():
	if target<0: return false
	var pair=target>>1
	return desired[pair]!=target or opened[pair]!=target or travel[pair]<.96

func opening():
	return target>=0 and desired[target>>1]==target

func nearby(id,p):
	if id<0 or id>=12 or !p.is_finite() or p.x<22.51 or p.x>25.49: return false
	var centre=Vector2(22.45 if id<6 else 25.55,START+WIDTH*(id%6+.5))
	return p.distance_squared_to(centre)<2.7*2.7

func grant(id,renew):
	var pair=id>>1
	if renew and desired[pair]!=id: return
	lease[pair]=3.
	if desired[pair]!=id:
		desired[pair]=id
		broadcast()

func broadcast():
	if game.online and game.host and multiplayer.get_peers().size()>0:
		receive.rpc(desired)

@rpc("authority","reliable")
func receive(ids:Array):
	if game.host or !game.online or ids.size()!=6: return
	for i in 6:
		if typeof(ids[i])!=TYPE_INT or ids[i] not in [-1,2*i,2*i+1]: return
	desired=ids.duplicate()

@rpc("any_peer","reliable")
func request(id:int,renew:bool):
	var peer=multiplayer.get_remote_sender_id()
	if !game.host or !game.online or !game.playing or !game.poses.has(peer): return
	if !game.allowed_role(peer,1) or !nearby(id,game.poses[peer][0]): return
	grant(id,renew)

func open(renew=false):
	if target<0 or target>=12: return
	if game.online and !game.host:
		if multiplayer.multiplayer_peer.get_connection_status()==MultiplayerPeer.CONNECTION_CONNECTED:
			request.rpc_id(1,target,renew)
	else:
		grant(target,renew)
	heartbeat=.75

func position_door(id,value):
	var direction=1 if id%2==0 else -1
	panels[id].position.z=START+WIDTH*(id%6+.5+direction*smoothstep(0.,1.,value))

func step(dt):
	if game.online and game.host:
		var peers=multiplayer.get_peers()
		if peers!=previous_peers:
			previous_peers=peers
			broadcast()
	heartbeat-=dt
	if opening() and heartbeat<=0. and game.can_manage(1): open(true)
	for i in 6:
		if desired[i]<0 and opened[i]<0: continue
		if game.host or !game.online:
			lease[i]-=dt
			if desired[i]>=0 and lease[i]<=0.:
				desired[i]=-1
				broadcast()
		if travel[i]<=0.: opened[i]=desired[i]
		var goal=1. if desired[i]==opened[i] else 0.
		if opened[i]<0 or travel[i]==goal: continue
		travel[i]=move_toward(travel[i],goal,dt*2.7)
		position_door(opened[i],travel[i])
		if travel[i]<=0.: opened[i]=desired[i]
	target=-1

func reset():
	for i in 6:
		if opened[i]>=0: position_door(opened[i],0.)
		opened[i]=-1
		desired[i]=-1
		travel[i]=0.
		lease[i]=0.
	target=-1
	heartbeat=0.
	previous_peers=PackedInt32Array()
