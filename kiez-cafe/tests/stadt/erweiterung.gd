extends SceneTree
# A branch that grows shows it: second counter with a teammate behind it, one
# more table for the biggest. Everything stays within reach, busy day included.
func _initialize(): run.call_deferred()
func ground(r,p):
	var seen={}
	var open=[Vector2i((Vector2(0,r.doorstep(p))/.12).round())]
	seen[open[0]]=true
	while !open.is_empty():
		var c=open.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			if seen.has(c+d) or !r.clear(r.middle(p)+Vector2(c+d)*.12): continue
			seen[c+d]=true
			open.append(c+d)
	return seen.keys().map(func(c): return Vector2(c)*.12)
func foot(part):
	var box=part.transform*part.mesh.get_aabb()
	return Rect2(box.position.x,box.position.z,box.size.x,box.size.z)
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
		s.day=range(50,90).filter(func(d): return N.busy(p,d))[0]
		for size in [1,2,3]:
			s.net.places[p]=N.open_place(s,size)
			s.net.places[p].merge({"ready":0,"rep":90,"lead":1,"special":true,"plan":true},true)
			g.pos=Vector2(0,7)
			g._process(.05)
			r.travel(p)
			g._process(.05)
			var counter=r.room.find_child("Theke",false,false)
			var table=r.room.find_child("Tisch",false,false)
			assert((counter!=null)==(size>1) and (table!=null)==(size>2),str(p,size))
			assert(r.booth!=null)
			var base=r.sheet(p).get_meta("plan")
			assert(r.plan.staff.size()==base.staff.size()+int(size>1))
			assert(r.plan.seats.size()+r.plan.stand.size()==base.seats.size()+base.stand.size()+(2 if size>2 else 0))
			assert(r.crew.size()==mini(r.plan.staff.size(),s.net.places[p].staff),str(p,size,r.crew.size()))
			if size==1: continue
			# A teammate stands behind the new counter and looks at the guests.
			var mate=r.crew[1]
			var local=counter.transform.affine_inverse()*mate.position
			assert(absf(local.x)<.1 and local.z<-.2 and is_equal_approx(wrapf(mate.rotation.y-counter.rotation.y,-PI,PI),0.),str(p,local))
			var parts=[counter]+([table] if table else [])
			var others=base.block+[[r.BUSY_SPOT[p][0]-r.BUSY_SPOT[p][3]/2.,r.BUSY_SPOT[p][1]-r.BUSY_SPOT[p][4]/2.,r.BUSY_SPOT[p][3],r.BUSY_SPOT[p][4]],[r.SHOW[p][0]-.22,r.SHOW[p][1]-.22,.44,.44]]
			for part in parts:
				var f=foot(part)
				for b in others: assert(!f.grow(-.04).intersects(Rect2(b[0],b[1],b[2],b[3])),str(p,part.name,f,b))
				for list in [base.seats,base.stand,base.staff,[base.lead],base.spots]:
					for q in list: assert(!f.grow(.12).has_point(Vector2(q[0],q[1])),str(p,part.name,q))
				for k in 200:
					if r.plan.way: assert(!f.grow(.15).has_point(r.stroll(r.plan.way,k*.25)[0]),str(p,part.name," way"))
				assert(absf(f.position.x)<base.size[0]/2. and absf(f.end.x)<base.size[0]/2. and absf(f.position.y)<base.size[1]/2. and absf(f.end.y)<base.size[1]/2.)
			if table: assert(!foot(counter).intersects(foot(table)))
			var free=ground(r,p)
			var front=counter.transform*Vector3(0,0,1.)
			for e in base.spots+[[0,base.size[1]/2.],[base.lead[0],base.lead[1]],[r.BUSY_SPOT[p][0],r.BUSY_SPOT[p][1]],[front.x,front.z]]:
				assert(free.map(func(c): return c.distance_to(Vector2(e[0],e[1]))).min()<1.6,str(p,size,e))
	print("ERWEITERUNG OK")
	g.queue_free()
	await process_frame
	quit()
