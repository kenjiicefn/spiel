extends RefCounted

# Both patterns share the cup origin. Extraction animates height and scale.
const ROSETTA=preload("res://produkte/blender/rosetta.scn")
const CREMA=preload("res://produkte/blender/crema.scn")

static func make(parent,milk):
	var layer=(ROSETTA if milk else CREMA).instantiate()
	parent.add_child(layer)
	return layer
