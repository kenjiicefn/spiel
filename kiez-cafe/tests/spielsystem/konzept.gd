extends SceneTree
# Direction of the café, talents of the team and the five groups of guests.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var C=load("res://spielsystem/konzept.gd")
	var G=load("res://spielsystem/gaestegruppen.gd")
	var O=C.ORDER
	s.weather=0
	s.minute=720.
	# Without a choice nothing changes, old saves get the neutral values.
	for name in ["concept","concept_up","concept_day","talents","guest_group","group_count","group_happy"]: s.erase(name)
	g.biz.M.init(s)
	assert(s.concept==0 and s.guest_group==G.NEIGHBOUR and s.talents.size()==4)
	assert(C.demand(s)==1. and C.patience(s)==1. and C.price(s,1)==0 and C.tip(s,5)==5 and C.prep(s,0,true)==1. and C.quality(s,true)==0 and C.taste(s,20)==[0,0])
	# First guests are neighbours.
	for i in 20:
		G.next(s,[0,1,2])
		assert(s.guest_group==G.NEIGHBOUR)
	s.money=20000
	assert("Stufe" in g.biz.action(s,O+1,1) and s.concept==0)
	s.xp_credit=load("res://ausbau/progress.gd").threshold(100)
	# The first choice is free, the next one costs money and time.
	g.biz.action(s,O+1,1)
	assert(s.concept==1 and s.money==20000)
	assert("Tagen" in g.biz.action(s,O+2,1) and s.concept==1)
	assert(C.demand(s)<1. and C.prep(s,0,false)<1. and C.prep(s,2,false)==1. and C.tip(s,5)==3 and C.patience(s)<1.)
	s.day+=C.WAIT
	g.biz.action(s,O+2,1)
	assert(s.concept==2 and s.money==20000-C.SWITCH)
	assert(C.price(s,1)==2 and C.price(s,2)==0 and C.demand(s)>1. and C.taste(s,90)==[0,2] and C.taste(s,40)==[-1,0])
	# Upgrades belong to one direction and come in order.
	assert(g.biz.action(s,O+10,1)=="Passt nicht zur Richtung")
	assert("Zuerst" in g.biz.action(s,O+14,1))
	for k in 3: g.biz.action(s,O+13+k,1)
	assert(s.concept_up==[0,7,0] and C.price(s,0)==3 and C.quality(s,false)==6)
	assert(s.money==20000-C.SWITCH-520-1200-2800 and g.biz.action(s,O+13,1)=="Bereits eingerichtet")
	s.day+=C.WAIT
	g.biz.action(s,O+3,1)
	assert(C.price(s,2)==1 and C.price(s,0)==0 and C.demand(s)>1.)
	s.minute=500.
	assert(C.demand(s)<1.)
	s.minute=720.
	assert(C.on(s)==3 and s.concept_up[1]==7)
	# Talents: only for people in the team, with enough stars, once.
	assert(g.biz.action(s,O+20,1)=="Erst einstellen")
	s.crew=[1,1,1]
	s.care=1
	s.stars=[1,2,4,5]
	assert("Sternen" in g.biz.action(s,O+20,1))
	g.biz.action(s,O+24,1)
	assert(s.talents[1]==[0,-1] and C.prep(s,0,true)==.85 and C.prep(s,0,false)==1.)
	assert(g.biz.action(s,O+25,1)=="Schon entschieden" and "Sternen" in g.biz.action(s,O+26,1))
	for k in [28,31,32,35]: g.biz.action(s,O+k,1)
	assert(s.talents[2]==[0,1] and s.talents[3]==[0,1])
	assert(C.service(s,[0],1)==1 and C.service(s,[0],5)==4)
	s.stars[0]=4
	var before=[g.biz.delivery_fee(10),g.biz.trip(s)]
	g.biz.action(s,O+20,1)
	g.biz.action(s,O+23,1)
	assert(before[0]==2 and g.biz.delivery_fee(10)==0 and g.biz.trip(s)<before[1])
	# The favourite shift lifts the mood, people who left lose their talents.
	s.roster=[1,1,0,0]
	s.morale=[50,50,50,50]
	s.crew[2]=0
	C.rest(s)
	assert(s.morale[0]==60 and s.morale[1]==50 and s.talents[2]==[-1,-1])
	# Every group turns up and its wish counts.
	seed(5)
	var seen={}
	for i in 400:
		s.requested=0
		s.sold=i
		G.next(s,[0,1,2,3,4])
		assert(s.requested in [0,1,2,3,4])
		seen[s.guest_group]=true
	assert(seen.size()==5)
	s.guest_group=G.COMMUTER
	s.waiting=5.
	assert(G.verdict(s,[0],60)==[0,2])
	s.waiting=30.
	assert(G.verdict(s,[0],60)==[-1,0])
	s.guest_group=G.STUDENT
	s.pricing=0
	assert(G.verdict(s,[0],60)==[1,0])
	s.pricing=2
	assert(G.verdict(s,[0],60)==[-1,0])
	s.guest_group=G.GOURMET
	assert(G.verdict(s,[0],80)==[1,3] and G.verdict(s,[0],40)==[-1,0])
	s.guest_group=G.FAMILY
	s.crumbs=[]
	assert(G.verdict(s,[5],-1)==[0,2])
	s.crumbs=[Vector2.ZERO,Vector2.ONE,Vector2(2,2),Vector2(3,3)]
	assert(G.verdict(s,[5],-1)==[-1,0])
	s.crumbs=[]
	# More of the right guests come to the right café.
	s.concept=2
	var fine=G.weights(s)
	s.concept=0
	assert(fine[G.GOURMET]>3.*G.weights(s)[G.GOURMET])
	# A real sale counts the guest, a station stands on the counter.
	s.pricing=1
	s.concept=1
	s.open=true
	s.requested=0
	s.second=-1
	# A guest with a single order.
	s.sold=7
	s.guest_group=G.NEIGHBOUR
	s.arrive=s.time-2.
	s.last=-99.
	s.stock[0]=1
	var total=s.group_count.reduce(func(a,b): return a+b)
	g.biz.sell(s,false)
	assert(s.group_count.reduce(func(a,b): return a+b)==total+1,str(s.group_count))
	g._process(.05)
	assert(is_instance_valid(g.city.station) and g.city.station_kind==1)
	for name in ["richtung","eigenschaften"]:
		for view in 2:
			g.screens.set_meta("concept_view",view)
			g.menu(name)
			assert(g.page==name)
	assert(g.role_for_order(O+1)==4 and g.role_for_order(O+20)==2)
	print("KONZEPT OK")
	quit()
