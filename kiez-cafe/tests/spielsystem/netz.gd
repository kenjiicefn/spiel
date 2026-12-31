extends SceneTree
# Branches, franchise partners, brand and the rival: rules, money, old saves.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var N=load("res://spielsystem/netz.gd")
	var O=N.ORDER
	assert(N.count(s,1)==0 and N.brand_points(s)==0 and N.rival_points(s)==0)
	# Van, level and the number of branches are checked in this order.
	s.money=200000
	s.minute=600.
	s.weather=0
	s.day=3
	assert("Stufe" in g.biz.action(s,O+20,1) and s.money==200000)
	s.xp_credit=load("res://ausbau/progress.gd").threshold(100)
	assert(g.biz.action(s,O+20,1)=="Lieferwagen fehlt")
	s.van=true
	assert(g.biz.action(s,O+20,1)=="Filialbüro fehlt")
	s.network|=8
	assert("Sterne" in g.biz.action(s,O+20,1))
	s.ratings=20
	s.stars_total=84
	s.money=N.PLACES[1][2]-1
	assert("fehlen" in g.biz.action(s,O+20,1) and N.count(s,1)==0)
	s.money=200000
	g.biz.action(s,O+20,1)
	assert(s.net.places[1].kind==1 and s.money==200000-N.PLACES[1][2])
	# Building work: rent without guests, then the shop opens.
	assert(N.day(s,1,99)==[0,0,0,N.PLACES[1][3],0,0,-N.PLACES[1][3],0] and g.biz.action(s,O+21,1)=="Umbau abwarten")
	g.biz.action(s,O+40,1)
	g.biz.action(s,O+80,1)
	for place in s.net.places: place.ready=0
	assert(N.count(s,1)==3 and g.biz.action(s,O+100,1)=="Café-Zentrale fehlt")
	# Every free manager leads one shop, two of them can swap.
	var a=s.net.places[1].lead
	var b=s.net.places[2].lead
	assert(a>=0 and b>=0 and a!=b)
	g.biz.action(s,O+20+8+b,1)
	assert(s.net.places[1].lead==b and s.net.places[2].lead==a)
	# Own goods beat the wholesaler, without both nothing is sold.
	var bought=N.day(s,1,0)
	var own=N.day(s,1,500)
	assert(bought[0]==own[0] and own[6]-bought[6]==bought[5] and bought[5]>0)
	g.biz.action(s,O+250,1)
	assert(N.day(s,1,0)[0]==0)
	g.biz.action(s,O+250,1)
	# Price, team and weekend change the day.
	var normal=N.demand(s,2)
	g.biz.action(s,O+40+4,1)
	assert(N.demand(s,2)<normal*.7)
	g.biz.action(s,O+40+2,1)
	s.day=6
	assert(N.demand(s,2)<normal*.7 and N.demand(s,4)>N.PLACES[4][4]*N.SIZE_GUESTS[0])
	s.day=3
	var hands=N.day(s,1,0)[0]
	g.biz.action(s,O+20+5,1)
	assert(s.net.places[1].staff==1 and N.day(s,1,0)[0]<hands)
	g.biz.action(s,O+20+6,1)
	# The day is settled to the euro and exactly as announced.
	s.branch_goods=20
	var money=s.money
	var sum=0
	for day in N.forecast(s): sum+=day[6]
	var total=N.close(s)
	assert(total[2]==sum and s.money==money+sum and s.branch_goods==0)
	# Growing costs money and brings more staff.
	money=s.money
	var cost=N.upgrade_cost(s,1)
	g.biz.action(s,O+21,1)
	assert(s.net.places[1].size==2 and s.money==money-cost)
	# A good shop earns a name, a bad one loses it.
	s.net.places[1].lead=6
	s.net.places[1].staff=3
	s.net.places[4].lead=-1
	var good=s.net.places[1].rep
	var bad=s.net.places[4].rep
	for k in 8: N.close(s)
	assert(s.net.places[1].rep>good and s.net.places[4].rep<bad,str(s.net.places))
	# Partners need the licence, one shop each, and pay without costs.
	assert(g.biz.action(s,O+120+60+1,1)=="Franchise-Lizenz fehlt")
	s.network|=32
	for place in s.net.places: place.rep=mini(place.rep,50)
	assert("Ruf" in g.biz.action(s,O+120+60+1,1))
	s.net.places[1].rep=70
	money=s.money
	g.biz.action(s,O+120+60+1,1)
	assert(s.net.places[3].kind==2 and s.money==money+N.entry(3))
	assert(g.biz.action(s,O+120+100+1,1)=="Führt schon einen Laden")
	var fee=N.day(s,3,0)
	assert(fee[6]==roundi(fee[2]*.09) and fee[3]+fee[4]+fee[5]==0)
	# Without inspections the careless partner gets worse.
	var fresh=N.quality(s,3)
	s.day+=9
	assert(N.quality(s,3)<fresh-15)
	money=s.money
	g.biz.action(s,O+120+60+12,1)
	assert(s.money==money-N.CHECK and N.quality(s,3)==fresh and s.net.places[3].seen>0)
	# Squeezed for long enough a partner leaves and the brand suffers.
	g.biz.action(s,O+120+60+8,1)
	g.biz.action(s,O+120+60+11,1)
	for k in 40:
		if s.net.places[3].kind: N.partner_day(s,3)
	assert(s.net.places[3].kind==0 and "kündigt" in s.net.news[0])
	assert(N.brand_points(s)==clampi(roundi((s.net.brand-50)/5.),-8,8))
	# The rival opens, undercuts high prices and can be bought.
	s.rival.on=0
	N.rival_day(s)
	assert(s.rival.on==s.day)
	s.pricing=2
	var pull=N.rival_points(s)
	assert(pull<0 and g.biz.District.factors(s)[7][1]==pull)
	s.day+=4
	N.rival_day(s)
	assert(s.rival.price==0 and N.rival_points(s)<pull)
	g.biz.action(s,O+251,1)
	assert(s.rival.tasting==3)
	s.money=150000
	g.biz.action(s,O+252,1)
	assert(s.rival.on==-1 and N.rival_points(s)==0 and s.money==150000-N.TAKEOVER[1])
	# Older saves: the branch in the west keeps its size, both projects become shops.
	for key in ["net","rival"]: s.erase(key)
	s.branch=2
	s.network=255
	g.Service.init(s)
	assert(s.net.places[0].size==2 and s.net.places[0].staff==3 and s.net.places[2].kind==1 and s.net.places[4].kind==1 and N.count(s,1)==3)
	# Selling clears the shop window.
	g.biz.action(s,O+16,1)
	assert(s.branch==0 and s.net.places[0].kind==0)
	# Odd numbers change nothing.
	var before=var_to_bytes(s)
	for i in [O+17,O+19,O+35,O+120+14,O+239,O+240,O+253,O+259]: g.biz.action(s,i,1)
	assert(var_to_bytes(s)==before)
	assert(g.role_for_order(O)==4 and g.role_for_order(O+259)==4)
	print("NETZ OK")
	quit()
