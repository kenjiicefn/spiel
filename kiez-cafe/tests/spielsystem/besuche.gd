extends SceneTree
# One matter a day in every shop: two different answers, each settled once.
const V=preload("res://spielsystem/besuche.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var N=g.biz.Tours.Net
	assert(V.LIST.size()==N.PLACES.size() and V.LEADS.size()==N.LEADS.size() and V.PARTNERS.size()==N.PARTNERS.size())
	for place in V.LIST:
		for t in place:
			assert(t.size()==3 and t[0].length()<120)
			# The first answer costs and builds a name, the second one brings money.
			assert(t[1].size()==5 and t[1][1]>0 and t[1][3]>t[2][3] and t[1][4]==0)
			assert(t[2].size()==5 and t[2][1]==0 and t[2][4]>0)
	s.minute=700.
	s.money=5000
	assert(g.order(V.ORDER,1)=="Gerade geschlossen")
	for p in 6:
		s.net.places[p]=N.open_place(s,1)
		s.net.places[p].merge({"kind":2 if p==2 else 1,"ready":0,"rep":50,"partner":1 if p==2 else -1,"lead":-1 if p==2 else p,"staff":1,"mood":50},true)
		assert(V.chosen(s,p)==-1)
		var k=p%2
		var cost=V.price(g,s,p,k)
		var extra=V.gain(g,s,p,k)
		var topic=V.topic(s,p)
		var money=s.money
		assert(g.order(V.ORDER+p*2+k,1)==topic[1+k][2])
		assert(s.money==money-cost+extra and s.net.places[p].rep==50+topic[1+k][3] and V.chosen(s,p)==k)
		assert(s.net.places[p].mood==(54 if p==2 else 50))
		assert(g.order(V.ORDER+p*2,1)=="Heute schon erledigt")
	# Something else the next day, and three days until it comes round again.
	var before=V.topic(s,1)
	s.day+=1
	assert(V.topic(s,1)!=before and V.chosen(s,1)==-1)
	s.money=0
	assert("fehlen" in g.order(V.ORDER+2,1) and !V.settled(s,1))
	s.minute=1200.
	assert(g.order(V.ORDER+3,1)=="Gerade geschlossen")
	assert(g.role_for_order(V.ORDER)==1 and g.role_for_order(V.ORDER+11)==1 and g.role_for_order(N.HELP)==0)
	print("BESUCHE OK")
	quit()
