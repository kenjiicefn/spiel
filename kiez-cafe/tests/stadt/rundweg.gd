extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var store=g.city.retail
	g._process(.01)
	assert(store.displays.filter(func(d): return d[2]<2).size()==32)
	for shop in 2:
		var x=store.CENTRES[shop]
		var clerk=store.cashiers[shop].position
		assert(!g.city.allowed(Vector2(clerk.x,clerk.z)))
		var todo=[Vector2i(roundi(x*10),235)]
		var seen={todo[0]:true}
		while todo:
			var current=todo.pop_back()
			for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.DOWN,Vector2i.UP]:
				var next=current+d
				if next.y<233 or next.y>337: continue
				if absf(next.x*.1-x-(300 if next.x>3000 else 0))>4.21: continue
				if current.y==319 and next.y==320 and next.x*.1<x-2.78: next.x+=3000
				if seen.has(next): continue
				if !g.city.allowed(Vector2(next)*.1): continue
				seen[next]=true
				todo.append(next)
		for item in store.displays:
			if item[2]!=shop: continue
			var front=Vector2i((item[0]*10).round())-Vector2i(0,10)
			assert(seen.has(front),str(item))
			g.pos=Vector2(front)*.1
			g.yaw=PI
			store.update(.01)
			assert(store.selected==item[1],str(item))
		assert(seen.has(Vector2i(roundi(x*10),330)))
		assert(seen.has(Vector2i(roundi((x+3)*10),254)))
	print("RUNDWEG OK")
	quit()
