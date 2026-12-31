extends SceneTree
# Customers never walk through furniture, and every exhibit on the upper floors
# can still be reached from the stairs.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_process(false)
	var shops=g.shops
	var Crowd=load("res://stadt/kundschaft.gd")
	for shop in 2:
		var x=shops.CENTRES[shop]
		for floor_x in [0.,300.]:
			for k in 700:
				var p=Crowd.stroll(k*.13)[0]
				assert(shops.clear(Vector2(x+floor_x+p.x,23.+p.y)),str([shop,floor_x,p]))
		# Flood fill from the top of the stairs.
		var open=[Vector2i(roundi((x-3.5+300.)*5.),roundi(32.8*5.))]
		var seen={open[0]:true}
		while !open.is_empty():
			var c=open.pop_back()
			for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
				var n=c+d
				if seen.has(n) or !shops.clear(Vector2(n)*.2) or n.x<1500 or n.y<115: continue
				seen[n]=true
				open.append(n)
		var found=0
		for item in shops.displays:
			if item[2]!=shop or item[0].x<300.: continue
			found+=1
			assert(seen.keys().any(func(n): return (Vector2(n)*.2).distance_to(item[0])<1.6),str(item))
		assert(found==8)
	# Both players see the same people: the round repeats exactly.
	assert(Crowd.stroll(12.)[0]==Crowd.stroll(12.)[0] and Crowd.stroll(0.)[2]==false)
	# Out of sight they are hidden, close by they are there.
	var crowd=shops.visitors
	crowd.step(5.,Vector3(shops.CENTRES[0],5.25,26.),.05)
	assert(crowd.crowd.filter(func(e): return e[0].visible).size()==2)
	crowd.step(5.,Vector3(0,1.6,0),.05)
	assert(crowd.crowd.all(func(e): return !e[0].visible))
	print("ETAGEN OK")
	quit()
