extends Node3D
# What dart, pinball and pool at home have in common: the player stands at the piece of
# furniture, holds and lets go, and the numbers are shown by interface/zuhause.gd.
# Models in tests/stadt/hausspiele.py.
const LAYER=preload("res://stadt/filialraum.gd").LAYER

var mode="title"
var score=0
var note=""
var note_time=0.
var heard=[]
var held=-1.
var clock=0.
var dice=RandomNumberGenerator.new()

func bit(name,parent=self):
	var part=MeshInstance3D.new()
	part.mesh=load("res://stadt/wohnungen/%s.res"%name)
	part.material_override=preload("res://kern/farbe.gd").coat(true)
	part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	part.layers=LAYER
	parent.add_child(part)
	return part

func say(text,time=1.6):
	note=text
	note_time=time

func begin():
	mode="run"
	score=0
	held=-1.
	note_time=0.

func finish():
	mode="over"
	held=-1.
	heard.append("sale")

func play(dt):
	clock+=dt
	note_time=maxf(0.,note_time-dt)
	if held>=0.: held+=dt
	if mode=="run": step(dt)

# Mouse or stick, in pixels.
func look(_move): pass
# fire, left, right from the keys, click and click2 from the mouse.
func button(which,down):
	if mode!="run":
		if down and which in ["fire","click"]: begin()
		return
	if which in ["fire","click"]:
		if down: held=0.
		elif held>=0.:
			var time=held
			held=-1.
			let_go(time)
func let_go(_time): pass
func step(_dt): pass
# Where the eyes are, in the room of the piece.
func eye(): return Transform3D()
# Two lines under the score, and what to press.
func facts(): return ["",""]
func keys(): return ""
