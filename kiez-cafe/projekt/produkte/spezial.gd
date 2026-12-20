extends RefCounted

static func make(id):
	return preload("res://produkte/teller.gd").make(20+id)
