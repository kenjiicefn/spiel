extends RefCounted

# Uniform apron of the preview cards, h is the body height of the figure.
static func fit(actor,h):
	preload("res://npc/modell.gd").put(actor,"Uniformschuerze").scale.y=h
