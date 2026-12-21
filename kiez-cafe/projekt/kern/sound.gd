extends Node
const RECORDS=["Sternentanz","Fensterplatz","Am Wochenmarkt","Stille"]
const TRACKS=["res://audio/sternentanz.ogg","res://audio/fensterplatz.wav","res://audio/markt.wav"]
var playing_record=-1
var score = AudioStreamPlayer.new()
var channels = []
var index = 0
var volume = 0.76
var sounds = {}

func _ready():
	add_child(score)
	if DisplayServer.get_name() == "headless": return
	for key in ["letter", "sale", "jump", "finish", "click", "cast"]:
		sounds[key] = load("res://audio/" + key + ".ogg")
	sounds["geschirr"]=preload("res://audio/geschirr.wav")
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
	if stream is AudioStreamWAV:
		stream.loop_mode=AudioStreamWAV.LOOP_FORWARD
		stream.loop_end=stream.get_length()*stream.mix_rate
	else: stream.loop=true
	score.stream=stream
	if DisplayServer.get_name()!="headless": score.play()

func settings(song: float, sfx: float):
	score.volume_db = linear_to_db(song * 0.52)
	volume = sfx

func play(key: String, gain: float = 1.0):
	if volume <= 0.01 or channels.is_empty(): return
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
	"glocke":preload("res://kern/klang/glocke.res"),
	"mahlwerk":preload("res://kern/klang/mahlwerk.res"),
	"kasse":preload("res://kern/klang/kasse.res")
}
var emitters=[]
var cursor=0
var previous={}
var last_pos=Vector2.INF
var walked=0.
var foot=0
var bell_wait=0.

func spatial(key,point,gain,pitch=1.):
	if volume<=.01: return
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

func changed(id,value):
	var old=previous.get(id,value)
	previous[id]=value
	return old!=value

func door(id,opened,point,listener):
	if changed(id,opened) and listener.distance_squared_to(point)<144. and absf(listener.y-point.y)<3.:
		spatial("auf" if opened else "zu",point,.37)

static func floor_kind(p):
	if p.x>90: return "holz"
	if p.x< -90 or (p.x< -6 and p.y<5.) or p.y< -4.7: return "stein"
	if p.y>=23. and (absf(p.x-11.6)<4.8 or absf(p.x-36.4)<4.8) and p.y<=34.: return "stein"
	if p.y>=6.: return "weg"
	return "holz"

func ambience(g,dt):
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
		if g.jump_speed==0 and g.jump_height==g.support_height:
			walked+=distance
			if walked>=.82:
				walked-=.82
				foot+=1
				spatial(floor_kind(p),listener-Vector3.UP*1.52,.23,.96+.025*(foot%5))
	else: walked=0.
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
			if listener.distance_squared_to(grinder)<121.: spatial("mahlwerk",grinder,.34,1.+.04*i)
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

func reset_room():
	last_pos=Vector2.INF
	previous.clear()
	walked=0.
	bell_wait=0.
	for channel in emitters: channel.stop()
