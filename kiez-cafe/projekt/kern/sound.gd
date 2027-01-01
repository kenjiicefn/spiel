extends Node
# Saves store the number, so new records go to the end.
const RECORDS=["Sternentanz","Fensterplatz","Am Wochenmarkt","Stille","Feierabend"]
const TRACKS=["res://kern/klang/sternentanz.ogg","res://kern/klang/fensterplatz.ogg","res://kern/klang/markt.ogg","","res://kern/klang/feierabend.ogg"]
const Room=preload("res://kern/raumklang.gd")
var room=Room.new()
var playing_record=-1
var score = AudioStreamPlayer.new()
var channels = []
var index = 0
var volume = 0.76
var sounds = {}

func _ready():
	add_child(score)
	add_child(room)
	if DisplayServer.get_name() == "headless": return
	for key in ["letter", "sale", "finish", "click", "geschirr"]:
		sounds[key] = load("res://audio/" + key + ".ogg")
	for i in 8:
		var s = AudioStreamPlayer.new()
		add_child(s)
		channels.append(s)
	score.volume_db = -14
	change_record(0)

func change_record(id):
	if playing_record==id: return
	playing_record=id
	score.stop()
	if id==3: return
	var stream=load(TRACKS[id])
	stream.loop=true
	score.stream=stream
	if DisplayServer.get_name()!="headless": score.play()

func settings(song: float, sfx: float):
	score.volume_db = linear_to_db(song * 0.52)
	volume = sfx

func play(key: String, gain: float = 1.0):
	if volume <= 0.01 or channels.is_empty(): return
	if !sounds.has(key): sounds[key]=load("res://kern/klang/%s.res"%key)
	var s = channels[index]
	index = (index + 1) % channels.size()
	s.stream = sounds[key]
	s.volume_db = linear_to_db(gain * volume)
	s.play()

func _exit_tree():
	for engine in engines:
		if is_instance_valid(engine):
			engine.stop()
			engine.stream=null

func stop_audio():
	reset_room()
	room.release()
	if rainfall:
		rainfall.stop()
		rainfall.stream=null
		rainfall.queue_free()
		rainfall=null
	playing_record=-1
	for engine in engines: engine.stop()
	score.stop()
	score.stream = null
	for channel in channels:
		channel.stop()
		channel.stream = null

var traffic_volume=.24
var engines=[]

func attach_cars(cars):
	var clips=[preload("res://audio/verkehr0.wav"),preload("res://audio/verkehr1.wav"),preload("res://audio/verkehr2.wav")]
	for clip in clips:
		clip.loop_mode=AudioStreamWAV.LOOP_FORWARD
		clip.loop_end=clip.get_length()*clip.mix_rate
	for i in cars.size():
		var engine=AudioStreamPlayer3D.new()
		engine.stream=clips[i%3]
		engine.attenuation_model=AudioStreamPlayer3D.ATTENUATION_DISABLED
		engine.max_distance=17.
		engine.position=Vector3(.66,.44,0)
		cars[i].add_child(engine)
		engines.append(engine)

func traffic(listener,active):
	# The road and outside pavement run between the shop fronts.
	var outdoors=listener.z>6.05 and listener.z<21.55 and listener.y<4.
	var edge=smoothstep(6.05,8.3,listener.z)*(1.-smoothstep(19.8,21.55,listener.z))
	for i in engines.size():
		var engine=engines[i]
		var offset=listener-engine.global_position
		var distance=offset.length()
		if !active or !outdoors or traffic_volume<=0. or distance>=17.:
			engine.volume_db=-80.
			if engine.playing: engine.stop()
			continue
		var gain=traffic_volume*.36*edge*2.7/maxf(2.7,distance)
		engine.volume_db=linear_to_db(gain)
		engine.attenuation_filter_cutoff_hz=1700.
		var approach=offset.normalized().x*(1 if i%2 else -1)
		engine.pitch_scale=(.91+.036*(i%5))*343./(343.-6.2*approach)
		if !engine.playing and DisplayServer.get_name()!="headless": engine.play(fmod(i*.73,3.8))

# Each client hears transitions in its local copy of the authoritative state.
# Seed the baseline silently on join. Repeated snapshots do not retrigger sounds.
const CLIPS={
	"holz":preload("res://kern/klang/holz.res"),
	"stein":preload("res://kern/klang/stein.res"),
	"weg":preload("res://kern/klang/weg.res"),
	"auf":preload("res://kern/klang/auf.res"),
	"zu":preload("res://kern/klang/zu.res"),
	"glocke":preload("res://kern/klang/glocke.ogg"),
	"mahlwerk":preload("res://kern/klang/mahlwerk.ogg"),
	"espresso":preload("res://kern/klang/espresso.ogg"),
	"milch":preload("res://kern/klang/milch.ogg"),
	"ofen":preload("res://kern/klang/ofen.ogg"),
	"paket":preload("res://kern/klang/paket.ogg"),
	"kasse":preload("res://kern/klang/kasse.res")
}
var emitters=[]
var cursor=0
var previous={}
var last_pos=Vector2.INF
var bell_wait=0.

func spatial(key,point,gain,pitch=1.):
	if volume<=.01: return null
	if emitters.size()<10:
		var player=AudioStreamPlayer3D.new()
		add_child(player)
		player.unit_size=2.
		player.max_distance=12.
		player.attenuation_filter_cutoff_hz=3400.
		emitters.append(player)
	var channel=emitters[cursor]
	cursor=(cursor+1)%10
	channel.stop()
	channel.stream=CLIPS[key]
	channel.global_position=point
	channel.volume_db=linear_to_db(volume*gain)
	channel.pitch_scale=pitch
	if DisplayServer.get_name()!="headless": channel.play()
	return channel

func changed(id,value):
	var old=previous.get(id,value)
	previous[id]=value
	return old!=value

func door(id,opened,point,listener):
	if changed(id,opened) and listener.distance_squared_to(point)<144. and absf(listener.y-point.y)<3.:
		spatial("auf" if opened else "zu",point,.37)

# Rain is loud under open sky and dull behind the windows.
var rainfall
var rain_level=0.
func rain(g,dt):
	var s=g.state
	var falling=g.playing and s.get("weather",0)==2 and floori((s.get("day",1)-1)/7.)%4!=3
	var p=g.cam.position
	var goal=0.
	if falling:
		var open_air=Room.open_air(p)
		goal=.5 if open_air else (.13 if p.x> -20. and p.y>-1. else 0.)
	rain_level=move_toward(rain_level,goal,dt*1.1)
	if rainfall==null:
		if rain_level<=0.: return
		rainfall=AudioStreamPlayer.new()
		rainfall.stream=preload("res://kern/klang/regen.res")
		add_child(rainfall)
	rainfall.volume_db=linear_to_db(maxf(.0001,rain_level*volume))
	rainfall.pitch_scale=lerpf(.72,1.,clampf((rain_level-.13)/.3,0.,1.))
	if rain_level<=0. or volume<=.01: rainfall.stop()
	elif !rainfall.playing and DisplayServer.get_name()!="headless": rainfall.play()

func ambience(g,dt):
	rain(g,dt)
	room.update(g,dt,volume)
	if !g.playing:
		if last_pos.is_finite(): reset_room()
		return
	var s=g.state
	var listener=g.cam.position
	var p=g.pos
	var distance=p.distance_to(last_pos)
	bell_wait=maxf(0.,bell_wait-dt)
	if distance<.65 and g.page=="" and g.seat_camera==null:
		if bell_wait==0. and absf(p.x)<.85 and (last_pos.y<6.)!=(p.y<6.):
			bell_wait=1.
			spatial("glocke",Vector3(0,2.25,6),.32)
	last_pos=p
	for i in g.city.doors.centres.size():
		var centre=g.city.doors.centres[i]
		door(i,s.wc_open[i],Vector3(centre.x,1.1,centre.y),listener)
	door(4,s.get("kitchen_open",false),Vector3(-5.15,1.25,-5.1),listener)
	var bath=g.city.wing.bath
	for gate in [bath.control,bath.second]:
		door(gate.field,s.get(gate.field,true),g.Ausbau.world(gate.gate)+Vector3.UP,listener)
	if g.shops:
		for chest in [g.shops.freezer,g.shops.dough]:
			door(chest.point,chest.delay>0.,g.Ausbau.world(chest.point)+Vector3.UP,listener)
		var rack=g.shops.cooling
		for i in 6:
			var id=rack.desired[i]
			var old=previous.get(10+i,id)
			if changed(10+i,id):
				var bay=id if id>=0 else old
				var at=Vector3(22.45 if bay<6 else 25.55,1.2,rack.START+rack.WIDTH*(bay%6+.5))
				if listener.distance_squared_to(at)<100. and listener.y<4.: spatial("auf" if id>=0 else "zu",at,.31)
	for i in 2:
		if changed(20+i,s.jobs[i]>0) and s.jobs[i]>0:
			var grinder=g.Ausbau.world(g.POINTS[i])+Vector3.UP*1.25
			if listener.distance_squared_to(grinder)<121.: spatial("mahlwerk",grinder,.3,1.+.04*i)
	machines(g,s,listener)
	if changed(22,s.sold):
		var till=g.Ausbau.world(g.POINTS[3])+Vector3.UP
		if listener.distance_squared_to(till)<121.: spatial("kasse",till,.24)

	if changed(23,s.get("express_sold",0)):
		var other=g.Ausbau.world(g.express_point())+Vector3.UP
		if listener.distance_squared_to(other)<100.: spatial("kasse",other,.24,1.08)
	for i in 3:
		var stage=s.winter.stage[i]
		if changed(24+i,stage) and stage==3:
			var desk=Vector3(.65,1.1,-7.54) if i==0 else g.Ausbau.world(Vector2(95.69+(i-1)*2.7,-6.8))+Vector3.UP
			if absf(listener.y-desk.y)<3. and listener.distance_squared_to(desk)<100.:
				spatial("kasse",desk,.24,.92+.04*i)

const OVEN=[2,3,4,5,6,7,8,9,14,15]
# Grinder first, then coffee into the cup or steam into the milk. The brewing
# sound ends with the cup, whatever the machine's speed.
var brewing=[null,null]
func machines(g,s,listener):
	for i in 2:
		var left=s.jobs[i]
		if changed(30+i,left>0. and left<.62*s.lengths[i]) and left>0.:
			var spout=g.Ausbau.world(g.POINTS[i])+Vector3.UP*1.2
			if listener.distance_squared_to(spout)<121.: brewing[i]=spatial("milch" if i else "espresso",spout,.3)
		if left<=0. and brewing[i]!=null:
			if brewing[i].stream in [CLIPS.espresso,CLIPS.milch]: create_tween().tween_property(brewing[i],"volume_db",-60.,.3)
			brewing[i]=null
	for i in OVEN:
		if i<s.jobs.size() and changed(40+i,s.jobs[i]>0.) and s.jobs[i]<=0.:
			var oven=g.Ausbau.world(g.POINTS[2])+Vector3.UP
			if listener.distance_squared_to(oven)<121.: spatial("ofen",oven,.3)
	if changed(36,s.delivery_count):
		var store=g.Ausbau.world(g.POINTS[13])+Vector3.UP*.8
		if listener.distance_squared_to(store)<100.: spatial("paket",store,.4)

func reset_room():
	brewing=[null,null]
	room.silence()
	cursor=0
	last_pos=Vector2.INF
	previous.clear()
	bell_wait=0.
	for channel in emitters: channel.stop()
