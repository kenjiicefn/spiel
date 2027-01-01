extends SceneTree
# Dogs keep to their people, pigeons leave in time and land again, the cat answers to E.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	var s=g.state
	var A=g.animals
	s.day=3
	s.minute=720
	s.weather=0
	g.pos=Vector2(0,9)
	for i in 40: g._process(.05)
	assert(A.dogs.size()==3 and A.birds.size()==13)
	var old=A.dogs.map(func(d): return d.node.position)
	var sat=false
	for i in 900:
		g._process(.05)
		for k in 3:
			var d=A.dogs[k]
			var human=g.passers[d.owner]
			var gap=Vector2(d.node.position.x-human.position.x,d.node.position.z-human.position.z).length()
			assert(gap<1.6 and gap>.2,str([k,gap]))
			assert(d.node.position.distance_to(old[k])<.25 or d.node.position.distance_to(old[k])>50.)
			# The lead ends at the collar.
			var end=d.lead.global_transform*Vector3(0,0,1)
			assert(end.distance_to(d.trunk.to_global(d.collar))<.05)
			sat=sat or d.sit>.9
			old[k]=d.node.position
	assert(sat)
	# Birds on the ground stay close to their place.
	for b in A.birds: assert(b.node.position.y==0. and b.node.position.distance_to(A.nest(b))<1.6)
	g.pos=Vector2(24,22.4)
	g._process(.05)
	assert(A.flocks[0].at==1 and A.flocks[1].at==0)
	var high=0.
	for i in 30:
		g._process(.05)
		for b in A.birds:
			if b.flock==0: high=maxf(high,b.node.position.y)
	assert(high>3.)
	for i in 70: g._process(.05)
	for b in A.birds:
		if b.flock==0: assert(b.node.position.y<.01 and b.node.position.distance_to(A.nest(b))<1.6 and !b.wings[0].visible)
	s.minute=1300
	g._process(.05)
	assert(!A.birds[0].node.visible)
	s.minute=720
	# Every place of the cat can be reached, and it comes closer to the door.
	for trust in 5:
		s.cat={"trust":trust,"fed":0,"pet":0,"home":3 if trust==4 else 0}
		s.money=500
		var spot=A.place()
		if trust: assert(trust==4 or spot.length()<A.SPOTS[trust-1].length())
		g.pos=Vector2(spot.x,spot.z+(1.2 if trust<4 else -1.2))
		assert(g.city.allowed(g.pos,.2))
		g.yaw=0. if trust<4 else PI
		g.pitch=-.7
		g._process(.05)
		assert(g.target==-16 and g.hint.visible and A.cat.node.visible,str(trust))
		A.use()
		assert(s.cat.fed==s.day)
		g._process(.05)
		assert(A.cat.food.visible)
	# It sleeps in its basket and can still be stroked.
	s.minute=800
	g._process(.05)
	assert(A.cat.sleep.visible and !A.cat.node.visible and A.cat.basket.visible)
	# Nobody walks through the basket.
	g.Service.admin(g)
	g.state.cat=s.cat
	g.pos=Vector2(8,2)
	var close=9.
	for i in 1500:
		g._process(.1)
		for p in g.people:
			if p.visible and p.seated<.1: close=minf(close,Vector2(p.position.x-A.BASKET.x,p.position.z-A.BASKET.z).length() if p.position.y<.5 else 9.)
	print("TIERE ",close)
	assert(close>.3)
	print("TIERE OK")
	quit()
