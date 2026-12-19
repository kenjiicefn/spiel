extends Node
var score = AudioStreamPlayer.new()
var channels = []
var index = 0
var volume = 0.76
var sounds = {}

func _ready():
	add_child(score)
	if DisplayServer.get_name() == "headless": return
	for key in ["letter", "sale", "jump", "finish", "step", "click", "cast"]:
		sounds[key] = load("res://audio/" + key + ".ogg")
	for i in 8:
		var s = AudioStreamPlayer.new()
		add_child(s)
		channels.append(s)
	score.stream = load("res://audio/sternentanz.ogg")
	score.stream.loop = true
	score.volume_db = -14
	score.play()

func settings(song: float, sfx: float):
	score.volume_db = linear_to_db(song * 0.52)
	volume = sfx

func play(key: String, gain: float = 1.0):
	if volume <= 0.01 or channels.is_empty(): return
	var s = channels[index]
	index = (index + 1) % channels.size()
	s.stream = sounds[key]
	s.pitch_scale = randf_range(0.82, 1.14) if key == "step" else 1.0
	s.volume_db = linear_to_db(gain * volume)
	s.play()

func stop_audio():
	score.stop()
	score.stream = null
	for channel in channels:
		channel.stop()
		channel.stream = null
