extends SceneTree
# Rules of the home: story, buying, furniture, tasks, sleep and its effect on work.
const H=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	# Older saves skip the story and feel an ordinary day.
	assert(s.home.story==3 and s.home.at==0 and H.form(s)==50 and is_equal_approx(H.pace(s),1.) and H.tip(s)==0)
	s.erase("home")
	assert(H.form(s)==50)
	g.Service.init(s)
	assert(s.home.owned==1)
	# The story: no signature without savings, afterwards the usual 60 €.
	H.begin(s)
	assert(s.money==0 and !s.open)
	assert(g.order(H.ORDER+61,1)=="Dafür brauchst du dein Erspartes" and s.money==0)
	assert(g.order(H.ORDER+1,1)=="Erst den Laden kaufen")
	g.order(H.ORDER+60,1)
	assert(s.money==H.SAVINGS and s.home.story==1)
	assert(g.order(H.ORDER+60,1)=="Die Dose ist leer" and s.money==H.SAVINGS)
	assert(g.order(H.ORDER+61,2)=="Der Laden gehört dir schon" and s.home.story==1)
	g.order(H.ORDER+61,1)
	assert(s.money==60 and s.home.story==3 and s.open)
	g.order(H.ORDER+62,1)
	assert(s.money==60)
	# Level and money guard every home.
	s.money=1000000
	assert(H.refusal(s,4)=="Ab Stufe 40")
	g.order(H.ORDER+4,1)
	assert(s.money==1000000 and !H.owned(s,4))
	g.Service.admin(g)
	s=g.state
	s.home=H.FRESH.duplicate(true)
	s.money=3000
	assert(H.refusal(s,2)=="13000 € fehlen")
	# The cellar only takes decent furniture, never more than one grade at a time.
	g.order(H.ORDER+10,1)
	assert(s.home.items[0]==1 and s.money==3000-H.COST[0][1])
	assert(g.order(H.ORDER+10,1)=="Erst umziehen" and s.home.items[0]==1)
	s.money=1000000
	assert(g.order(H.ORDER+23,1).begins_with("Passt nur in"))
	g.order(H.ORDER+20,1)
	assert(H.has_extra(s,0) and H.extras(s)==1)
	var before=s.money
	g.order(H.ORDER+20,1)
	assert(s.money==before)
	for h in range(1,5):
		before=s.money
		g.order(H.ORDER+h,1)
		assert(s.home.at==h and H.owned(s,h) and before-s.money==H.HOMES[h][3])
	# Moving back costs nothing and the good bed shrinks to what fits.
	for n in 2:
		for k in 8: g.order(H.ORDER+10+k,1)
	assert(s.home.items==[3,2,2,2,2,2,2,2] or s.home.items[0]==3)
	before=s.money
	g.order(H.ORDER,1)
	assert(s.money==before and H.grade(s,0)==1)
	g.order(H.ORDER+4,1)
	assert(H.grade(s,0)==3)
	# Tasks count once a day, sleeping waits for the evening.
	s.home.done=0
	var plain=H.rested(s)
	var order=g.order(H.ORDER+40,1)
	assert(order.contains("+") and H.rested(s)==plain+H.worth(s,0))
	assert(g.order(H.ORDER+40,1)=="Heute schon erledigt")
	s.minute=700.
	assert(g.order(H.ORDER+50,1)=="Schlafen geht erst nach Feierabend" and s.minute==700.)
	for t in 6: g.order(H.ORDER+40+t,1)
	var want=H.rested(s)
	s.minute=1200.
	s.open=false
	var day=s.day
	g.order(H.ORDER+50,1)
	assert(s.day==day+1 and s.minute==480. and s.open and H.form(s)==want and s.home.done==0)
	assert(H.pace(s)<1. and H.drain(s)<1.)
	# A night in the office leaves its mark.
	s.minute=1200.
	s.open=false
	g.order(11,1)
	assert(H.form(s)==20 and H.pace(s)>1. and H.mood(s)=="Völlig übermüdet")
	# The best evening in the cellar beats the worst in the penthouse, never the cap.
	s.home=H.FRESH.duplicate(true)
	s.home.done=63
	assert(H.rested(s)>=55)
	s.home={"at":4,"owned":31,"items":[3,3,3,3,3,3,3,3],"extra":32767,"done":63,"form":50,"bed":false,"story":3}
	assert(H.rested(s)==100 and H.costs(s)==H.HOMES[4][4])
	# Unknown orders do nothing.
	before=s.money
	for i in [5,9,18,35,46,51,63]: g.order(H.ORDER+i,1)
	assert(s.money==before and s.home.at==4)
	print("ZUHAUSE OK")
	quit()
