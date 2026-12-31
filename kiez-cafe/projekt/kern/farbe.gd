extends RefCounted
# The shared paint of all Blender models that keep colour and finish in their
# vertices. Models with open sheets carry the mark "offen", see
# tests/kern/rueckseiten.gd, and are drawn from both sides.
static var paints={}

static func coat(open=false,use=""):
	var key=use+("|offen" if open else "")
	if !paints.has(key):
		var paint=ShaderMaterial.new()
		paint.shader=load("res://sight_offen.gdshader" if open else "res://sight_modell.gdshader")
		paint.set_shader_parameter("surface",load("res://surface.png"))
		paint.set_shader_parameter("oak",load("res://ware/oak.png"))
		paints[key]=paint
	return paints[key]

# `use` names a group with settings of its own, like the walls of the cafe.
static func of(mesh,use=""): return coat(mesh.has_meta("offen"),use)
