extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var all=g.city.find_children("Baum*","MultiMeshInstance3D",true,false)
	# Every near tree has its light twin, both switch at the same distance.
	var trees=0
	for n in all:
		if !str(n.name).begins_with("Baum") or str(n.name).begins_with("Baumsch") or str(n.name).ends_with("_fern") or str(n.name).ends_with("_weit"): continue
		var twin=n.get_parent().get_node(str(n.name)+"_fern")
		assert(twin.visibility_range_begin==n.visibility_range_end and twin.multimesh.instance_count==n.multimesh.instance_count)
		assert(twin.multimesh.get_instance_transform(0).is_equal_approx(n.multimesh.get_instance_transform(0)))
		# From afar a third stage takes over, with a fraction of the triangles.
		var last=n.get_parent().get_node(str(n.name)+"_weit")
		assert(last.visibility_range_begin==twin.visibility_range_end and last.multimesh.instance_count==n.multimesh.instance_count)
		assert(last.multimesh.mesh.surface_get_array_index_len(0)*3<twin.multimesh.mesh.surface_get_array_index_len(0))
		trees+=1
	assert(trees>20)
	print("FERNBAUM OK ",trees)
	g.queue_free()
	quit()
