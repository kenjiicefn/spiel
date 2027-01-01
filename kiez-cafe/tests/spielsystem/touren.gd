extends SceneTree
# Van, tours and branch: prices, limits, takings, closing time and old saves.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var T=load("res://spielsystem/touren.gd")
	assert(!s.van and s.tour==-1 and s.branch==0)
	# Too early, then bought once.
	s.money=20000
	g.biz.action(s,1100,1)
	assert(!s.van and s.money==20000)
	s.xp_credit=load("res://ausbau/progress.gd").threshold(100)
	assert("fehlt" in g.biz.action(s,1101,1))
	g.biz.action(s,1100,1)
	g.biz.action(s,1100,1)
	assert(s.van and s.money==20000-T.VAN[1])
	# Goods leave the store at the start, money arrives with the van.
	s.pantry=[60,60,60,60]
	s.lots=[[],[],[],[]]
	s.minute=600.
	var money=s.money
	g.biz.action(s,1101,1)
	assert(s.tour==0 and s.pantry[0]==52 and s.pantry[3]==58 and s.money==money-T.FUEL)
	assert(T.refusal(g,s,1)=="Wagen unterwegs")
	T.step(g,s)
	assert(s.tour==0)
	s.time=s.tour_until
	T.step(g,s)
	assert(s.tour==-1 and s.money==money-T.FUEL+T.TOURS[0][4] and s.tours_done==1)
	T.step(g,s)
	assert(s.money==money-T.FUEL+T.TOURS[0][4])
	# Each tour is worth more than its ingredients cost in the shop.
	for k in T.TOURS.size():
		if k==T.SUPPLY: continue
		var cost=0.
		for j in 4: cost+=T.TOURS[k][3][j]*[.56,1.17,.6,1.1][j]
		assert(T.TOURS[k][4]>cost+T.FUEL,str(k))
	# The branch needs the van, its rules are tested in netz.gd.
	s.network|=8
	s.ratings=20
	s.stars_total=90
	s.money=60000
	g.biz.action(s,1300,1)
	assert(s.branch==1)
	s.net.places[0].ready=0
	g.biz.action(s,1104,1)
	assert(s.tour==T.SUPPLY)
	# Closing brings the van home and settles the branch exactly once.
	money=s.money
	s.branch_goods=0
	var day=T.Net.day(s,0,T.LOAD)
	T.close(s)
	assert(s.tour==-1 and s.branch_goods==T.LOAD-day[7] and day[7]>0)
	assert(s.money==money+day[6] and s.branch_result==[2,T.TOURS[0][4],day[0],day[6]])
	assert(s.tours_today==0)
	# Three tours a day, not a fourth.
	for k in 3:
		s.pantry=[60,60,60,60]
		g.biz.action(s,1101,1)
		T.finish(s)
	assert("Touren" in T.refusal(g,s,0))
	s.tours_today=0
	s.pantry=[60,0,60,60]
	assert("fehlt" in T.refusal(g,s,0))
	s.minute=1200.
	s.pantry=[60,60,60,60]
	assert(T.refusal(g,s,0)=="Nächster Tag")
	# Older saves gain the keys without a van.
	for key in ["van","tour","tour_until","tour_from","tours_today","tours_done","tours_pay","branch","branch_goods","branch_result","net","rival"]: s.erase(key)
	g.Service.init(s)
	assert(!s.van and s.tour==-1 and s.branch==0)
	# Comfort and variety raise the appeal, and the shop announces the same gain.
	var D=g.biz.District
	s.extra=[]
	for kind in [7,16,18,8,9,17]:
		var expected=D.gain(s,kind)
		var before=D.appeal(s)
		s.extra.append([kind,Vector2.ZERO,0])
		assert(D.appeal(s)==before+expected and expected>0,str(kind))
	for k in 12: s.extra.append([16,Vector2.ZERO,0])
	assert(D.gain(s,16)==0 and D.gain_text(s,16)=="Wirkung bereits voll")
	assert(D.factors(s)[5][1]==10)
	print("TOUREN OK")
	quit()
