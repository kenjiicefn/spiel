extends SceneTree
# Without a free table guests take the order home in a cup or a bag.
# Guests who gave up waiting leave with empty hands.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.Service.admin(g)
	var s=g.state
	s.open=true
	s.minute=600.
	for f in 30: g._process(1./30.)
	var who=6
	var a=g.people[who]
	for case in [[1,0],[2,1],[12,0],[18,1]]:
		s.visits[who]=[s.time,-1,case[0]]
		s.coming.erase(who)
		s.travel.erase(who)
		var last=null
		var seen=0
		for f in 150:
			g._process(1./30.)
			var age=s.time-s.visits[who][0]
			assert(g.guests.homeward(s,who))
			if age<.3: continue
			assert(a.togo.visible and a.togo_kind==case[1],str([case,age]))
			assert(!a.takeaway or !a.takeaway.visible)
			# The item stays in the hand and never jumps.
			if last!=null: assert(a.togo.position.distance_to(last)<.15,str([case,age,a.togo.position.distance_to(last)]))
			last=a.togo.position
			seen+=1
		assert(seen>100)
	# Eating here: no paper cup.
	s.visits[who]=[s.time,0,1]
	assert(!g.guests.homeward(s,who))
	g._process(1./30.)
	assert(!a.togo.visible)
	# Gave up waiting.
	g.biz.abandon(g,s)
	var gone=0
	for i in s.visits.size():
		if s.visits[i].size()>5:
			gone+=1
			assert(!g.guests.homeward(s,i))
			for f in 60:
				g._process(1./30.)
				if g.people[i].togo: assert(!g.people[i].togo.visible)
	assert(gone==1,str(gone))
	print("MITNEHMEN OK")
	quit()
