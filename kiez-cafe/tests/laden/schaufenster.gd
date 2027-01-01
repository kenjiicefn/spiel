extends SceneTree
# Every extra bought for the direction of the café shows one model in the window.
const C=preload("res://spielsystem/konzept.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var w=g.city.showcase
	w.refresh(s)
	assert(!w.visible and w.pieces.is_empty())
	for kind in [1,2,3]:
		s.concept=kind
		for k in 3:
			s.concept_up[kind-1]=(1<<(k+1))-1
			w.refresh(s)
			assert(w.visible and w.pieces.size()==k+2)
			var part=w.pieces.back()
			assert(part.mesh.resource_path.ends_with("Richtung%d%d.res"%[kind,k]))
			# Everything stands on the board and behind the pane, above the tables.
			var box=part.global_transform*part.get_aabb()
			assert(box.position.y>1.15 and box.end.y<1.75 and box.end.z<5.92 and box.position.x>-5. and box.end.x<-3.,str(box))
		s.concept=0
		w.refresh(s)
		assert(!w.visible)
	# A change of direction swaps the window, what was bought comes back.
	s.concept=1
	w.refresh(s)
	assert(w.pieces.size()==4 and C.UPGRADES.all(func(row): return row.size()==3))
	print("SCHAUFENSTER OK")
	quit()
