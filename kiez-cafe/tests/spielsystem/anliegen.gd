extends SceneTree
# Concerns of the team: who comes, what answers cost and change, what trust brings.
const T=preload("res://spielsystem/anliegen.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	# Every text is there and short enough for the page, every story has four chapters.
	for role in 4:
		assert(T.STORY[role].size()==4 and T.PERKS[role].size()==2)
		for e in T.STORY[role]+T.SMALL:
			assert(e.size()==3 and e[1].length()<190 and e[2].size()==3)
			for a in e[2]: assert(a.size()==6 and a[0].length()<40 and a[4].length()<80)
			# The last answer comes by itself, so it is free, and never the best one.
			assert(e[2][2][1]==0 and e[2][2][3]<e[2][0][3])
	# An old save without the new numbers, and nobody hired: nothing happens.
	s.erase("bond")
	s.day=9
	T.morning(s)
	assert(T.open(s)==-1 and !T.has(s,1,0) and T.quality(s,true)==0)
	assert("niemand" in g.order(T.ORDER,1))
	s.crew=[1,1,1]
	s.care=1
	s.money=5000
	T.morning(s)
	var who=T.open(s)
	assert(who>=0)
	var mood=s.morale[who]
	s.morale[who]=50
	var cost=T.price(s,0)
	var before=s.money
	var gain=T.entry(s)[2][0][3]
	g.order(T.ORDER,1)
	assert(T.open(s)==-1 and T.trust(s,who)==T.START+gain and s.morale[who]>50 and s.money==before-cost)
	# Nobody comes the next day, later somebody else does.
	s.day+=1
	T.morning(s)
	assert(T.open(s)==-1)
	s.day+=T.PAUSE
	s.leave_until=[0,0,0,0]
	T.morning(s)
	assert(T.open(s)>=0 and T.open(s)!=who)
	# Waiting too long is the last answer.
	who=T.open(s)
	var trust=T.trust(s,who)
	s.day+=T.WAIT
	T.morning(s)
	assert(T.open(s)==-1 and T.trust(s,who)<trust)
	# A year with good answers tells every story, then only small things are left.
	for d in 200:
		s.day+=1
		s.morale=[80,80,80,80]
		T.rest(s,[1,2,2,1])
		T.morning(s)
		if T.open(s)>=0: g.order(T.ORDER,1)
	assert(s.bond.chapter==[4,4,4,4] and s.bond.trust==[100,100,100,100] and s.bond.log.size()<=4)
	# Every chapter left its keepsake except the one that waited in vain. Each has its own model.
	assert(s.bond.keep.size()==15,str(s.bond.keep))
	for id in 16:
		if !s.bond.keep.has(id): s.bond.keep.append(id)
	g.city.arrange(s,g.guests)
	assert(g.city.memories.visible and g.city.memories.pieces.size()==16)
	assert(T.quality(s,true)==7 and T.quality(s,false)==0 and T.demand(s)<1. and T.cheaper(s)<1. and T.wear(s)<1.)
	# A bag of beans arrives, no money means no answer.
	s.bond.merge({"who":0,"what":-1,"since":s.day},true)
	s.bond.chapter[0]=3
	s.pantry[0]=0
	s.money=0
	assert("fehlen" in g.order(T.ORDER,1) and T.open(s)==0)
	s.money=5000
	g.order(T.ORDER,1)
	assert(s.pantry[0]>6)
	# Words alone only work with somebody who trusts you.
	s.bond.merge({"who":0,"what":-1,"since":s.day},true)
	s.bond.chapter[0]=2
	s.bond.trust[0]=20
	g.order(T.ORDER+1,1)
	assert(s.bond.trust[0]==24)
	# The last answer and broken promises leave nothing behind.
	s.bond.keep=[]
	s.bond.merge({"who":2,"what":-1,"since":s.day},true)
	s.bond.chapter[2]=0
	g.order(T.ORDER+2,1)
	assert(s.bond.keep.is_empty())
	g.city.arrange(s,g.guests)
	assert(!g.city.memories.visible)
	# Days off really are days off.
	s.bond.merge({"who":3,"what":-1,"since":s.day},true)
	s.bond.chapter[3]=2
	g.order(T.ORDER,1)
	assert(s.leave_until[3]==s.day+1)
	# Whoever leaves starts from the beginning.
	s.crew[1]=0
	T.morning(s)
	assert(T.trust(s,1)==T.START and !T.has(s,1,0))
	assert(g.role_for_order(T.ORDER)==2)
	print("ANLIEGEN OK")
	quit()
