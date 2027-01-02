extends SceneTree
# What a branch sets up for its busy day: only on that day, only when paid for,
# on free ground and never on somebody's feet.
func _initialize(): run.call_deferred()
func ground(r,p):
	var seen={}
	var open=[Vector2i((Vector2(0,r.doorstep(p))/.15).round())]
	seen[open[0]]=true
	while !open.is_empty():
		var c=open.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			if seen.has(c+d) or !r.clear(r.middle(p)+Vector2(c+d)*.15): continue
			seen[c+d]=true
			open.append(c+d)
	return seen
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var N=load("res://spielsystem/netz.gd")
	var s=g.state
	var r=g.branches
	s.minute=780.
	for p in 6:
		s.net.places[p]=N.open_place(s,2)
		s.net.places[p].merge({"ready":0,"rep":70,"lead":1,"special":true},true)
		var full=range(50,90).filter(func(d): return N.busy(p,d))[0]
		s.day=range(50,90).filter(func(d): return !N.busy(p,d))[0]
		s.net.places[p].plan=true
		r.travel(p)
		g._process(.05)
		assert(r.at==p and r.booth==null,"ordinary day %d"%p)
		var before=ground(r,p)
		s.day=full
		s.net.places[p].plan=false
		r.show_action()
		assert(r.booth==null,"not ordered %d"%p)
		# Somebody stands right there.
		var e=r.BUSY_SPOT[p]
		var foot=Rect2(e[0]-e[3]/2.,e[1]-e[4]/2.,e[3],e[4])
		var door=g.pos
		s.net.places[p].plan=true
		g.pos=r.middle(p)+Vector2(e[0],e[1])
		r.show_action()
		assert(r.booth==null,"on somebody's feet %d"%p)
		for b in r.plan.block: assert(!foot.intersects(Rect2(b[0],b[1],b[2],b[3])),str(p," furniture ",b))
		for list in [r.plan.seats,r.plan.stand,r.plan.staff,[r.plan.lead],r.plan.spots]:
			for q in list: assert(!foot.grow(.15).has_point(Vector2(q[0],q[1])),str(p," person ",q))
		for k in 200:
			if r.plan.way: assert(!foot.grow(.15).has_point(r.stroll(r.plan.way,k*.25)[0]),"way %d"%p)
		g.pos=door
		r.show_action()
		assert(is_instance_valid(r.booth) and !r.clear(r.middle(p)+Vector2(e[0],e[1])),"busy day %d"%p)
		# The model stays on its footprint.
		var box=r.booth.transform*r.booth.mesh.get_aabb()
		assert(absf(box.position.y)<.01 and box.size.y<2.05 and box.size.y>.9,str(p,box))
		assert(Rect2(box.position.x,box.position.z,box.size.x,box.size.z).grow(-.07).intersection(foot).get_area()>.9*(box.size.x-.14)*(box.size.z-.14),str(p,box,foot))
		var after=ground(r,p)
		for q in before: assert(after.has(q) or foot.grow(1.1).has_point(Vector2(q)*.15),str(p," cut off ",Vector2(q)*.15))
		var count=r.plan.block.size()
		r.show_action()
		assert(r.plan.block.size()==count)
		s.day=full+r.Net.BUSY[p][3]
		r.show_action()
		assert(r.booth==null and r.plan.block.size()==count-1,"cleared away %d"%p)
		# Franchise partners bring something of their own, every day, in any shop.
		s.day=full
		for k in N.PARTNERS.size():
			s.net.places[p].merge({"kind":2,"partner":k,"lead":-1,"plan":false},true)
			r.show_action()
			assert(r.booth!=null and r.booth.get_meta("stueck")=="Partner%d"%k and r.plan.block.size()==count,"partner %d in %d"%[k,p])
			box=r.booth.transform*r.booth.mesh.get_aabb()
			assert(absf(box.position.y)<.01 and box.size.y<2.05 and box.size.y>.9,str(p,box))
			assert(Rect2(box.position.x,box.position.z,box.size.x,box.size.z).grow(-.07).intersection(foot).get_area()>.9*(box.size.x-.14)*(box.size.z-.14),str(p,box,foot))
		g.pos=Vector2(0,7)
		g._process(.05)
	print("AKTIONEN OK")
	g.queue_free()
	await process_frame
	quit()
