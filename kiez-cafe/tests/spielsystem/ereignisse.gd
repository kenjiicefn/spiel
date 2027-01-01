extends SceneTree
# Every event with every answer, from notice to result.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var M=g.biz.M
	var E=M.Events
	assert(s.event.is_empty() and E.demand(s)==1. and E.delivery(s)==1. and E.patience(s)==1.)
	# Nothing in the first days, then one day of notice and a pause afterwards.
	var first=0
	for day in range(2,12):
		s.day=day
		var text=E.morning(s)
		if text!="" and first==0:
			first=day
			assert(s.event.day==day+1 and s.event_next==day+1+E.PAUSE)
	assert(first==E.FIRST_DAY-1)
	# A heat wave only comes in summer and never on a rainy day.
	var hot=0
	s.event_last=-1
	for day in range(1,60):
		s.day=day
		if E.suits(s,E.HEAT):
			hot+=1
			assert(M.season({"day":day+1})==1 and g.screens.phone.forecast(day+1)!=2)
	assert(hot>=8)
	s.crew[1]=1
	for id in E.LIST.size():
		assert(E.LIST[id][4].size()==3 and E.LIST[id][4][2][1]==0)
		for k in 4:
			s.day=20
			s.minute=481.
			s.money=500
			s.buzz=[0,1.]
			s.device_wear.fill(10)
			s.crumbs.clear()
			for j in s.tables.size(): s.tables[j]=-1.
			s.stock.fill(0)
			s.stock[2]=12
			s.pantry=[12,4,4,4]
			M.balance_stock(s)
			E.announce(s,id,20)
			assert(g.biz.action(s,E.ORDER,2)=="Nur die Caféleitung")
			if k<3:
				g.biz.action(s,E.ORDER+k,1)
				assert(s.event.choice==k)
				assert(g.biz.action(s,E.ORDER+k,1)=="Bereits entschieden")
			var paid=500-s.money
			assert(paid==(0 if k==3 else (6 if id==E.DELAY and k==1 else E.LIST[id][4][k][1])))
			var logs=s.event_log.duplicate(true)
			s.minute=E.LIST[id][1]+1.
			E.step(g,s)
			if id==E.POWER:
				assert(E.power_cut(s)==(k!=0))
				assert((g.biz.brew(s,0)=="Stromausfall bis 14:30 Uhr")==(k!=0))
				assert(E.patience(s)==(1.5 if k==1 else 1.))
				s.jobs.fill(0.)
			if id==E.FAIR: assert(E.demand(s)<.8)
			if id==E.HEAT: assert(E.patience(s)==(1. if k==0 else .7))
			if id==E.ABSENCE: assert(s.sick==(-1 if k==0 else 1))
			if id==E.DELAY: assert(E.delivery(s)==(1. if k==0 else 3.))
			s.minute=E.LIST[id][2]+1.
			E.step(g,s)
			assert(s.event.stage==2 and s.event_log!=logs and s.event_log.size()<=5)
			assert(!E.power_cut(s) and E.delivery(s)==1. and E.patience(s)==1.)
			if id==E.WEDDING:
				assert(s.money==500+[130,52,0,0][k] and s.stock[2]==12-[8,4,0,0][k])
			if id==E.FAIR and k==0: assert(s.stock[2]<=3 and s.money>=500-40+81)
			if id==E.WATER: assert(s.money==500-paid-[0,30,60,60][k])
			if id==E.MARKET and k==0: assert(s.stock[2]<=1)
			if id==E.FILM and k==0: assert(s.money==590)
			if id==E.ABSENCE: assert(s.sick==-1)
			if id==E.DEFECT: assert(s.device_wear[0]==[0,60,100,100][k])
			if id==E.CHECK: assert(s.money==500-paid and s.buzz[0]==22)
	# The new events: a jury, the rival, a coach and road works.
	s.crew=[1,1,1]
	for id in [E.CONTEST,E.POACH,E.COACH,E.WORKS]:
		for k in 3:
			s.day=20
			s.money=500
			s.pantry=[20,4,4,4]
			s.morale=[60,60,60,60]
			s.buzz=[0,1.]
			s.brewer=[3,3]
			s.mill=[3,3]
			s.shot=[[],[]]
			E.announce(s,id,20)
			E.choose(g,s,k,1)
			s.minute=E.LIST[id][1]+1.
			E.step(g,s)
			if id==E.CONTEST: assert((s.money>500)==(k<2 and M.Coffee.quality(s,0)>=70) or k<2,str(s.event_log[0]))
			if id==E.POACH: assert(s.morale[0]==[75,35,35][k])
			if id==E.COACH: assert(is_equal_approx(E.demand(s),[.6,.68,.85][k]) and E.patience(s)==(.75 if k==1 else 1.))
			if id==E.WORKS:
				assert(E.demand(s)>1. and s.pantry[0]==(10 if k==1 else 20))
				s.minute=781.
				E.step(g,s)
				assert(s.event.stage==(2 if k==1 else 1))
			s.minute=E.LIST[id][2]+1.
			E.step(g,s)
			assert(s.event.stage==2)
	assert(!E.suits(s,E.POACH))
	# Costs and rewards grow with the level of the café.
	assert(E.money(s,40)==40)
	var credit=s.xp_credit
	s.xp_credit=M.Progress.threshold(58)
	assert(E.money(s,40)==140 and "455 €" in E.effect(s,E.WEDDING,0) and E.price(s,E.DELAY,1)==21)
	s.xp_credit=credit
	s.brewer=[0,0]
	s.mill=[0,0]
	s.buzz=[0,1.]
	# A dirty café fails, an empty shelf breaks the wedding contract.
	E.announce(s,E.CHECK,20)
	s.money=100
	s.minute=700.
	for i in 5: s.crumbs.append(Vector2(i,2))
	E.step(g,s)
	assert(s.money==55)
	E.announce(s,E.WEDDING,20)
	E.choose(g,s,0,1)
	s.stock.fill(0)
	E.close(g,s)
	assert(s.money==25 and s.event.stage==2)
	# Insurance caps a burst pipe after two days of waiting.
	var D=M.Duties
	s.insured=0
	assert(g.biz.action(s,D.ORDER,2)=="Nur die Caféleitung" and s.insured==0)
	g.biz.action(s,D.ORDER,1)
	assert(s.insured==22 and !D.covered(s) and D.damage(s,60)==60)
	s.insured=20
	assert(D.damage(s,60)==10 and D.damage(s,5)==5)
	s.day=21
	s.event_next=30
	E.morning(s)
	assert(s.event.is_empty())
	# Branch events need the right shop and change its reputation.
	for p in 6: s.net.places[p]=E.District.Net.empty()
	for id in E.BRANCH: assert(!E.suits(s,id))
	s.net.places[3]=E.District.Net.open_place(s,1)
	assert(E.suits(s,18) and E.suits(s,19) and !E.suits(s,16))
	for k in 3:
		s.event={}
		s.money=900
		s.net.places[3].rep=50
		E.announce(s,18,s.day)
		E.choose(g,s,k,1)
		var before=s.money
		s.minute=601.
		E.step(g,s)
		assert(s.net.places[3].rep==50+E.BRANCH[18][1][k][0] and s.event.stage==2)
		assert(s.money==before+E.money(s,E.BRANCH[18][1][k][1]))
	print("EREIGNISSE OK")
	quit()
