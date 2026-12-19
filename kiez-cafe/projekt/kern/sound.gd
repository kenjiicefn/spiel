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
