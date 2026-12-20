extends SceneTree
func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	g._process(.01)
	g.guide.calculate(8)
	print("Marktweg ",g.guide.metres)
	assert(g.guide.metres>1)
	s.money=1500
	for page in ["atelier","recipes","baking","depot","desk","oven","decor"]:
		g.menu(page)
	g.resume()
	g.order(80)
	assert(!s.licences[0])
	g.order(100)
	assert(s.furnishing==0 and s.money==1472)
	g.order(101)
	assert(s.money==1472)
	s.time+=13
	g.order(17)
	g.order(46)
	assert(s.furniture[0]==-1)
	for id in [111,112,110]:
		g.order(id)
		g._process(.1)
		assert(s.furniture[0]==(id-110)-1)
	g.pos=Vector2(0,3)
	g.yaw=-PI/2
	g.pitch=-atan(1.64/2.)
	g.build.begin(g,0)
	key(g,KEY_R)
	key(g,KEY_E)
	assert(g.build.active and s.furniture[0]==6 and s.turns[0]==1)
	assert(!g.city.allowed(Vector2(2,3)))
	g._process(.05)
	assert(g.build.focus==0)
	key(g,KEY_E)
	g.yaw=0
	g._process(.05)
	key(g,KEY_E)
	assert(g.build.active and g.build.reason!="")
	key(g,KEY_ESCAPE)
	assert(!g.build.active and g.city.objects[0].visible and s.free_pos[0]==Vector2(2,3))
	g.pos=Vector2(-1,1.5)
	g.yaw=PI/2
	g.pitch=-atan(1.64/3.)
	g.build.begin(g,6)
	key(g,KEY_R)
	key(g,KEY_E)
	assert(g.build.active and g.build.held==6 and "Gäste-WC" in g.build.reason)
	for step in 3: key(g,KEY_R)
	g.pos.y=1.25
	key(g,KEY_E)
	assert(g.build.held==-1 and s.table_rot[0]==1)
	key(g,KEY_B)
	assert(g.guests.chair(0).distance_to(Vector2(-4.766,1.25))<.01)
	g.order(90)
	assert(s.pantry==[18,17,22,9])
	s.sold=90
	for j in 4:
		g.order(80+j)
		assert(s.licences[j])
		s.requested=4+j
		g.order(84+j)
		assert(s.jobs[4+j]>0)
		g._process(5.)
		assert(s.stock[4+j]>0)
		s.stock[0]=1
		s.stock[1]=1
		s.arrive=s.time
		g.order(4)
		assert(s.special_sales[j]==1)
	print("SORTIMENT OK")
	g.queue_free()
	quit()

func key(g,code):
	var e=InputEventKey.new()
	e.keycode=code
	e.pressed=true
	g._input(e)
