extends SceneTree
# Umbrellas open under open sky on rainy days and never indoors.
func _initialize(): run.call_deferred()
func run():
	var a=load("res://npc/person.gd").new()
	root.add_child(a)
	a.build(4)
	var s={"weather":2,"day":2}
	a.position=Vector3(0,0,9)
	assert(a.outdoors())
	for i in 60: a.shelter(s,a.outdoors(),1./60.)
	assert(a.umbrella.visible and a.raised==1. and a.umbrella.scale.x>.99)
	a.position=Vector3(0,0,3)
	assert(!a.outdoors())
	for i in 60: a.shelter(s,a.outdoors(),1./60.)
	assert(!a.umbrella.visible and a.raised==0.)
	# Winter brings snow, sunny days bring nothing.
	for other in [{"weather":2,"day":22},{"weather":0,"day":2},{"weather":1,"day":2}]:
		for i in 60: a.shelter(other,true,1./60.)
		assert(!a.umbrella.visible)
	a.free()
	if ProjectSettings.has_setting("shader_globals/wet"):
		assert(load("res://kern/klang/regen.res").loop_mode==AudioStreamWAV.LOOP_FORWARD)
	print("REGEN OK")
	quit()
