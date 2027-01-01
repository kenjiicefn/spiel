extends RefCounted

# Uniform apron of the preview cards, h is the body height of the figure.
static func fit(actor,h):
	# The apron lies close to the jumper, a quilted vest would poke through.
	if actor.fabric.get_shader_parameter("style")==4: actor.fabric.set_shader_parameter("style",0)
	preload("res://npc/modell.gd").put(actor,"Uniformschuerze").scale.y=h
