extends SceneTree
# No shop on the main street shows the same display in two neighbouring windows.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	var spots=[]
	for node in g.city.find_children("Auslage*","MultiMeshInstance3D",true,false):
		var kind=str(node.name)
		if kind.begins_with("AuslageRaum") or kind in ["AuslageRueck","AuslageLeer","AuslageMarkt"]: continue
		assert(ResourceLoader.exists("res://stadt/rand/%s.scn"%kind),kind)
		for at in node.get_meta("places"): spots.append([kind,at.origin])
	assert(spots.size()>40,str(spots.size()))
	for a in spots:
		for b in spots:
			if a[0]==b[0] and a[1]!=b[1]: assert(a[1].distance_to(b[1])>2.5,a[0])
	print("SCHAUFENSTER OK %d"%spots.size())
	g.queue_free()
	await process_frame
	quit()
