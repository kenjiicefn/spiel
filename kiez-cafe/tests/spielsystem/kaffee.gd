extends SceneTree
# Coffee quality: neutral start, purchases, settings, beans, roasting, old saves.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var C=load("res://spielsystem/kaffee.gd")
	var O=C.ORDER
	s.weather=0
	# The first machine with the house blend changes neither tips nor stars.
	for unit in 2:
		var q=C.quality(s,unit)
		assert(C.tip(q)==0 and C.stars(q)==0 and C.quality(s,unit,true)<72,str(q))
	assert(C.power(s)==0 and C.speed(s,0)==1.)
	# Wrong settings cost taste, very wrong ones cost a star.
	g.biz.action(s,O+30,1)
	g.biz.action(s,O+42,1)
	assert(s.grind[0]==0 and s.dose[0]==2 and C.stars(C.quality(s,0))==-1)
	C.finished(s,0,false)
	assert("feiner" in C.notes(s,0))
	g.biz.action(s,O+32,1)
	g.biz.action(s,O+41,1)
	# Rain moves the ideal grind.
	s.weather=2
	assert(C.quality(s,0)==50)
	s.weather=0
	# Level, money and ownership of machines.
	s.money=20000
	assert("Level" in g.biz.action(s,O+1,1) and s.brewer[0]==0)
	s.xp_credit=load("res://ausbau/progress.gd").threshold(100)
	s.money=10
	assert("fehlen" in g.biz.action(s,O+3,1))
	s.money=20000
	g.biz.action(s,O+3,1)
	assert(s.brewer==[3,0] and s.money==20000-C.MACHINES[3][2])
	g.biz.action(s,O+0,1)
	g.biz.action(s,O+3,1)
	assert(s.money==20000-C.MACHINES[3][2],"paid twice")
	assert(C.capacity(s,0)==4 and C.capacity(s,1)==3 and C.speed(s,0)<1. and C.power(s)==4)
	assert("schafft" in g.biz.action(s,O+71,1))
	# Four cups at once, all carry their quality.
	s.pantry=[60,60,60,60]
	s.lots=[[],[],[],[]]
	g.biz.action(s,O+13,1)
	assert(s.mill[0]==3)
	g.biz.action(s,O+30,1)
	assert(C.grind(s,0)==C.ideal_grind(s,0))
	g.biz.action(s,O+23,1)
	var beans=s.pantry[0]
	g.biz.action(s,O+70,1)
	assert(s.jobs[0]>0 and s.pantry[0]==beans-4,str([s.pantry,beans,s.jobs]))
	s.jobs[0]=0
	g.Service.complete(s,0)
	assert(s.cups[0].size()==4 and s.cups[0][0][2]>=88 and g.Service.taste(s,0)==s.cups[0][0][2])
	assert(C.tip(g.Service.taste(s,0))==2 and C.stars(g.Service.taste(s,0))==1)
	# A cup from an older save has no quality and counts as average.
	s.cups[1]=[[s.time+50.,false]]
	assert(C.tip(g.Service.taste(s,1))==0 and C.stars(g.Service.taste(s,1))==0)
	# Wear spoils the taste before the machine stops.
	s.device_wear[1]=90
	assert(C.quality(s,1)<40 and C.speed(s,1)>1.)
	s.device_wear[1]=0
	# Roasting: needs the roaster, best at the right moment, bad when burnt.
	assert("Röster" in g.biz.action(s,O+24,1))
	assert("Lagerhalle" in g.biz.action(s,O+60,1))
	s.winter.fit|=16
	g.biz.action(s,O+60,1)
	assert(s.roaster==1)
	s.pantry[0]=0
	g.biz.action(s,O+63,1)
	var from=s.time
	assert(s.roasting.size()==2 and "läuft" in g.biz.action(s,O+63,1))
	s.time=from+C.ROAST_TIME[1]
	C.step(g,s)
	assert(!s.roasting.is_empty())
	g.biz.action(s,O+65,1)
	assert(s.roasting.is_empty() and s.roast==[C.ROAST_YIELD,18,1] and s.pantry[0]==C.ROAST_YIELD)
	g.biz.action(s,O+24,1)
	assert(s.bean[0]==C.HOUSE)
	C.brewed(s,0,4,false)
	assert(s.roast[0]==36)
	C.brewed(s,0,40,false)
	s.jobs[0]=0
	C.step(g,s)
	assert(s.bean[0]==0 and s.roast[0]==0)
	s.pantry[0]=0
	g.biz.action(s,O+64,1)
	s.time+=C.ROAST_TIME[2]+C.ROAST_BURNT
	C.step(g,s)
	assert(s.roasting.is_empty() and s.roast[1]<0)
	# The computer drops by itself.
	g.biz.action(s,O+61,1)
	s.pantry[0]=0
	s.roast[0]=0
	g.biz.action(s,O+62,1)
	s.time+=C.ROAST_TIME[0]
	C.step(g,s)
	assert(s.roaster==2 and s.roasting.is_empty() and s.roast[1]>=16)
	# The automat forgives every wrong setting, the showpiece has its own number.
	s.money=20000
	s.level=60
	s.brewer=[0,0]
	s.grind=[0,0]
	s.dose=[2,2]
	s.bean=[0,0]
	var poor=C.quality(s,1)
	g.biz.action(s,O+9,1)
	assert(s.brewer==[0,C.AUTOMAT] and s.money==20000-C.MACHINES[C.AUTOMAT][2] and C.quality(s,1)>poor+10)
	C.finished(s,1,false)
	assert("Sauber" in C.notes(s,1))
	g.biz.action(s,O+18,1)
	assert(s.brewer[0]==5 and g.role_for_order(O+18)==4)
	assert(s.brewer_own[0]&32 and s.brewer_own[1]&16)
	# Unknown numbers change nothing, co-op rights are set.
	for i in [O+46,O+53,O+66,O+69]: assert(g.biz.action(s,i,1)=="Ungültige Auswahl",str(i))
	assert(g.role_for_order(O+3)==4 and g.role_for_order(O+63)==1 and g.role_for_order(O+70)==0)
	# An old save without these fields is filled up.
	for key in ["brewer","brewer_own","mill","mill_own","bean","grind","dose","foam","shot","brew_auto","roaster","roast","roasting"]: s.erase(key)
	g.Service.init(s)
	assert(s.brewer==[0,0] and s.grind==[2,2] and C.quality(s,0)==58)
	print("KAFFEE OK")
	quit()
