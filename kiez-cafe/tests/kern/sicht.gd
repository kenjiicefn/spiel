extends SceneTree
# Distance rules draw less, never touch game visibility and can be undone.
const Sicht=preload("res://kern/sicht.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var all=g.city.find_children("*","GeometryInstance3D",true,false)
	var shown=all.map(func(n): return n.visible)
	Sicht.apply(g.city,2)
	assert(all.map(func(n): return n.visible)==shown)
	var inside=0
	for n in g.city.wing.store.find_children("*","MeshInstance3D",true,false):
		if n.mesh==null: continue
		assert(n.visibility_range_end>0. and n.visibility_range_end<=Sicht.STORE and n.cast_shadow!=GeometryInstance3D.SHADOW_CASTING_SETTING_ON)
		inside+=1
	assert(inside>50)
	# Higher profiles never see less, and a second run changes nothing.
	var before=all.map(func(n): return n.visibility_range_end)
	Sicht.apply(g.city,3)
	for i in all.size(): assert(before[i]==0. or all[i].visibility_range_end>=before[i])
	Sicht.apply(g.city,2)
	assert(all.map(func(n): return n.visibility_range_end)==before)
	print("SICHT OK ",inside," Lagerteile")
	g.queue_free()
	quit()
