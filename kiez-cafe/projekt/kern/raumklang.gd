extends Node
# Quiet beds under the single sounds: talk in the café, birds and the street
# outside, night air, the fountain on the market square. All loops fade slowly.
const BEDS={
	"stimmen":preload("res://kern/klang/stimmen.ogg"),
	"voegel":preload("res://kern/klang/voegel.ogg"),
	"stadt":preload("res://kern/klang/stadt.ogg"),
	"abend":preload("res://kern/klang/abend.ogg")
}
const FOUNTAIN=Vector3(24,1.1,31)
const Trade=preload("res://spielsystem/betrieb.gd")
var players={}
var levels={}
var water

static func open_air(p):
	return p.y<4. and ((p.z>6. and p.z<21.8) or (p.z>=21.8 and p.z<37. and absf(p.x-24.)<8.) or (p.x>12.5 and p.x<22. and p.z<=6. and p.z>-19.))

# Guests who sit and talk, the empty café stays silent.
static func company(s):
	var count=0
	for since in s.get("tables",[]): count+=int(since>=0. and s.time-since<23.)
	return count

# Loudness per bed between 0 and 1, before the player's own volume.
static func goals(g):
	var s=g.state
	var p=g.cam.position
	var out={"stimmen":0.,"voegel":0.,"stadt":0.,"abend":0.}
	if !g.playing: return out
	if open_air(p):
		var wet=.35 if s.get("weather",0)==2 else 1.
		var winter=floori((s.get("day",1)-1)/7.)%4==3
		if s.get("evening",false): out.abend=.42*wet
		else: out.voegel=(.16 if winter else .5)*wet
		out.stadt=minf(.5,g.sound.traffic_volume)
	elif s.open and p.y>-1. and p.z>-6. and Trade.in_cafe(g.pos):
		var guests=company(s)
		if guests>0: out.stimmen=minf(.42,.1+.045*guests)
	return out

func update(g,dt,volume):
	var goal=goals(g)
	for key in BEDS:
		var level=move_toward(levels.get(key,0.),goal[key],dt*.35)
		levels[key]=level
		var gain=level*volume
		if !players.has(key):
			if gain<=.003: continue
			var player=AudioStreamPlayer.new()
			var stream=BEDS[key]
			stream.loop=true
			player.stream=stream
			add_child(player)
			players[key]=player
		var player=players[key]
		player.volume_db=linear_to_db(maxf(.0001,gain))
		if gain<=.003: player.stop()
		elif !player.playing and DisplayServer.get_name()!="headless": player.play()
	splash(g,volume)

func splash(g,volume):
	# The frozen fountain is silent.
	var near=g.playing and (floori((g.state.get("day",1)-1)/7.)%4!=3) and volume>.01 and g.cam.position.y<6. and g.cam.position.distance_to(FOUNTAIN)<17.
	if water==null:
		if !near: return
		water=AudioStreamPlayer3D.new()
		water.stream=preload("res://kern/klang/brunnen.ogg")
		water.stream.loop=true
		water.unit_size=2.6
		water.max_distance=17.
		add_child(water)
		water.global_position=FOUNTAIN
	water.volume_db=linear_to_db(maxf(.0001,volume*.55))
	if !near: water.stop()
	elif !water.playing and DisplayServer.get_name()!="headless": water.play()

func silence():
	levels.clear()
	for key in players: players[key].stop()
	if water: water.stop()

func release():
	silence()
	for key in players: players[key].stream=null
	if water: water.stream=null
