extends SceneTree
# Every small shop of the depot lane sells something else, all with the same
# frame so that the row stays straight, and the goods light up in the evening.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	var edge=g.city.find_child("Stadtrand",true,false)
	var names=edge.TRADES.duplicate()
	var found={}
	for node in edge.get_children():
		var kind=str(node.name)
		if !kind.begins_with("Ladenbucht"): continue
		assert(kind in names,kind)
		for at in node.get_meta("places"):
			assert(!found.has(kind),"two shops alike: "+kind)
			found[kind]=at.origin
		var box=node.multimesh.mesh.get_aabb()
		assert(absf(box.position.y)<.01 and box.size.x<2.6 and box.end.y<2.7,str(kind,box))
	assert(found.size()==names.size(),str(found.keys()))
	print("LADENZEILE OK %d Läden"%found.size())
	g.queue_free()
	await process_frame
	quit()
