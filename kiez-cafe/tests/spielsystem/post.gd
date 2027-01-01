extends SceneTree
# The story after the purchase: every letter comes, one a day, and is answered once.
const H=preload("res://spielsystem/zuhause.gd")
const P=preload("res://spielsystem/post.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	# Nothing before the shop is bought, nothing on the first day.
	s.home.story=1
	s.day=5
	assert(P.open(s)==-1)
	s.home.story=3
	s.day=1
	assert(P.open(s)==-1)
	s.day=2
	assert(P.open(s)==0)
	# Without the money an answer stays open, the wrong letter is refused.
	s.money=0
	assert(g.order(H.ORDER+P.FIRST,1).contains("fehlen") and P.open(s)==0)
	assert(g.order(H.ORDER+P.FIRST+2,1)=="Der Brief ist schon beantwortet")
	var xp=s.xp_credit
	g.order(H.ORDER+P.FIRST+1,1)
	assert(s.home.post[0]==[2,1] and s.xp_credit>xp and P.open(s)==-1)
	# A rich life brings all twelve, never two on one day and each one once.
	s.sold=900
	s.money=900000
	s.home.owned=31
	s.net.places[0].kind=1
	var seen=[0]
	for day in range(3,80):
		s.day=day
		var id=P.open(s)
		if id<0: continue
		assert(!(id in seen))
		seen.append(id)
		g.order(H.ORDER+P.FIRST+id*2+day%2,1)
		assert(P.open(s)==-1 and s.home.post.has(id))
	assert(seen.size()==P.LIST.size() and seen[-1]==11 and seen.find(10)>seen.find(7) and seen.find(7)>seen.find(5))
	assert(H.ORDER+P.FIRST+2*P.LIST.size()==H.LAST)
	# Models, texts and answers are complete.
	for e in P.LIST:
		assert(ResourceLoader.exists("res://stadt/wohnungen/%s.res"%e[3]) and e[2].length()<330 and e.size()==6)
		for k in [4,5]: assert(e[k].size()==4 and e[k][3].size()==4)
	# A task done with care is worth a little more, for one evening.
	s.home.done=0
	s.home.good=0
	var plain=H.rested(s)
	assert(g.order(H.ORDER+70,1).contains("perfekt"))
	assert(H.rested(s)==mini(100,plain+H.worth(s,0)+H.CARE))
	assert(g.order(H.ORDER+70,1)=="Heute schon erledigt" and g.order(H.ORDER+40,1)=="Heute schon erledigt")
	s.minute=1200.
	s.open=false
	g.order(H.ORDER+50,1)
	assert(s.home.good==0 and s.home.done==0)
	assert(g.role_for_order(H.ORDER+70)==0 and g.role_for_order(H.ORDER+75)==0 and g.role_for_order(H.ORDER+P.FIRST)==1)
	print("POST OK")
	quit()
