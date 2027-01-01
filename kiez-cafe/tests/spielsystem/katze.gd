extends SceneTree
# Four fed days bring the cat into the cafe. It asks for little and never punishes.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	var C=load("res://spielsystem/katze.gd")
	var K=load("res://spielsystem/konzept.gd")
	var s=g.state
	# Old saves know nothing of it.
	s.erase("cat")
	s.day=1
	assert(!C.around(s) and C.demand(s)==1. and C.news(s).is_empty())
	var before=K.demand(s)
	g.order(C.ORDER)
	assert(s.cat.trust==0)
	s.weather=0
	s.money=3
	s.day=2
	assert(C.around(s) and "Katze" in C.hint(s))
	g.order(C.ORDER)
	assert(s.cat.trust==0 and s.money==3)
	s.money=100
	assert(g.order(C.ORDER+1)=="Noch lässt sie sich nicht anfassen")
	for day in range(2,6):
		s.day=day
		assert(!C.lives_here(s))
		g.order(C.ORDER)
		assert(s.cat.trust==day-1 and s.cat.fed==day)
		# Once a day is enough.
		g.order(C.ORDER)
		assert(s.cat.trust==day-1 and s.money==100-4*(day-1))
	assert(C.lives_here(s) and s.cat.home==5 and C.news(s)[1]=="Frau Lindner")
	assert(is_equal_approx(K.demand(s),before*.96))
	# Stroking cheers up whoever works here, once a day.
	s.crew[0]=1
	s.crew[1]=0
	s.morale=[60,60,60,100]
	g.order(C.ORDER+1)
	g.order(C.ORDER+1)
	assert(s.morale[0]==61 and s.morale[1]==60)
	# An empty bowl only costs the extra guests.
	s.day=7
	assert(C.hungry(s) and C.demand(s)==1. and C.news(s)[2]=="Der Napf ist leer")
	s.weather=2
	assert(C.around(s))
	g.order(C.ORDER)
	assert(C.lives_here(s) and C.demand(s)==.96 and s.cat.trust==4 and C.news(s).is_empty())
	# The whole state survives the save file.
	var copy=JSON.parse_string(JSON.stringify(s.cat))
	s.cat=copy
	assert(C.lives_here(s) and !C.hungry(s))
	print("KATZE OK")
	quit()
