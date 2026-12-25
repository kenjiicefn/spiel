extends SceneTree
# Every table stays taken. Guests wait outside until it is their turn, nobody
# sits down, and each one carries the order home without vanishing in view.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	seed(8)
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	g._process(.02)
	await process_frame
	var s=g.state
	s.open=true
	s.minute=600.
	var edge=absf(g.guests.lines[1][0].x)-4.
	var old={}
	var sold=s.sold
	var takers={}
	var waited=0
	var began=Time.get_ticks_msec()
	for frame in 2600:
		if Time.get_ticks_msec()-began>50000: break
		for j in s.tables.size(): s.tables[j]=s.time
		if s.minute>1100.: s.minute=600.
		g._process(.05)
		if frame<40: continue
		for i in 12:
			var a=g.people[i]
			if !a.visible: continue
			# A car seat is fine, a chair in the café is not.
			var riding=g.guests.places.has(i)
			assert(a.seated==0. or (riding and a.position.z>9.),"sits "+str(i))
			var p=Vector2(a.position.x,a.position.z)
			if p.y>6.3 and a.motion<.05 and absf(p.x)<9.: waited+=1
			var home=g.guests.homeward(s,i)
			var visit=s.visits[i]
			if home and s.time-visit[0]>.4:
				assert(visit[1]==-1 and a.togo.visible,str(i))
				takers[visit[0]]=true
				if old.has(i) and absf(p.x)<edge and !(riding and a.seated>.9): assert(p.distance_to(old[i])<.35,str([i,old[i],p]))
			elif !home and a.togo: assert(!a.togo.visible)
			old[i]=p
	assert(s.sold-sold>=4 and takers.size()>=4 and waited>10,str([s.sold-sold,takers.size(),waited]))
	print("VOLLES CAFE OK ",s.sold-sold," verkauft, ",takers.size()," zum Mitnehmen, ",waited," Bilder gewartet")
	quit()
