extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	# Isolate shop limits from furniture already owned in the admin profile.
	g.state.extra.clear()
	g.state.finishes={}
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
		var articles=[]
		var per_floor=[0,0]
		for item in store.displays:
			if item[2]!=shop: continue
			var front=Vector2i((item[0]*10).round())-Vector2i(0,10)
			articles.append([Vector2(front)*.1,item[1]])
			per_floor[int(front.x>3000)]+=1
			assert(seen.has(front),str(item))
			g.pos=Vector2(front)*.1
			g.yaw=PI
			store.update(.01)
			assert(store.selected==item[1],str(item))
		assert(seen.has(Vector2i(roundi(x*10),330)))
		assert(seen.has(Vector2i(roundi((x+3)*10),254)))
		assert(per_floor==[8,8])
		var pay=store.tills[shop]-Vector2(1.6,0)
		assert(seen.has(Vector2i((pay*10).round())),str(pay))
		for batch in 2:
			var money=g.state.money
			var first=g.state.extra.size()
			for i in 12:
				var entry=articles[(batch*8+i)%16]
				g.pos=entry[0]
				g.yaw=PI
				store.update(.01)
				assert(store.selected==entry[1] and store.counter<0,str([entry,store.counter]))
				store.take()
				assert(store.cart.size()==i+1,str([shop,entry,store.cart]))
			var full=store.cart.duplicate()
			for entry in articles:
				g.pos=entry[0]
				store.update(.01)
				assert(store.selected==entry[1] and store.counter<0,str([entry,store.counter]))
				store.take()
				assert(store.cart==full)
			var price=store.total(full)
			assert(store.checkout(1,pay,full+[full[0]])!="")
			assert(store.checkout(1,store.tills[1-shop],full)!="")
			assert(g.state.money==money and g.state.extra.size()==first)
			g.pos=pay
			g.yaw=-PI*.5
			store.update(.01)
			assert(store.counter==shop)
			store.take()
			assert(store.cart.is_empty() and !store.pending)
			assert(g.state.money==money-price and g.state.extra.size()==first+12)
			for i in 12:
				var bought=g.state.extra[first+i]
				assert(bought[0]==store.base_kind(full[i]) and bought[1]==null)
	print("RUNDWEG OK")
	quit()
