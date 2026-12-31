extends SceneTree
# Route search: same floor as the player, goal-directed, nothing lost by its shortcuts.
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	for i in 120:
		await process_frame
		g._process(1./60.)
	var city=g.city
	# Obstacles collected for one search give the same answer as asking every node.
	seed(4)
	var taken=0
	for i in 24000:
		var p=Vector2(randf_range(-12,14),randf_range(-12,24)) if i%2 else Vector2(randi_range(-60,70),randi_range(-60,120))*.2
		var free=city.allowed(p)
		city.hold()
		var same=city.allowed(p)==free
		city.release()
		assert(same,str(p))
		taken+=int(!free)
	assert(taken>4000 and city.held==null)
	var nav=preload("res://npc/wege.gd").new()
	nav.city=city
	nav.service=true
	var spots=[Vector2(4.94,-8.18),Vector2(-2.7,-3.18),Vector2(-.59,-1.92),Vector2(-5.25,-9.4),Vector2(-6.85,-13.06),Vector2(1.2,.35),Vector2(5,4.5)]
	var routes=0
	for a in spots:
		for b in spots:
			if a==b: continue
			var way=nav.solve([a,b],false)
			assert(way.size()>1 and way.front()==a and way.back()==b,str([a,b]))
			for i in range(1,way.size()): assert(nav.clear_line(way[i-1],way[i]),str([a,b,i]))
			routes+=1
	assert(city.held==null)
	# A near goal must not make the search look into every corner of the house.
	nav.floor_cells.clear()
	assert(nav.solve([Vector2(-.59,-1.92),Vector2(1.2,.35)],false).size()>1)
	assert(nav.floor_cells.size()<900,str(nav.floor_cells.size()))
	# The pocket between two terrace tables is given up at once.
	var pocket=Vector2(8.07,7.23)
	assert(city.allowed(pocket))
	nav.floor_cells.clear()
	assert(nav.solve([Vector2(9.,2.68),pocket],false).is_empty())
	assert(nav.floor_cells.size()<400,str(nav.floor_cells.size()))
	print("WEGSUCHE OK ",routes," Wege, ",taken," belegte Punkte")
	quit()
