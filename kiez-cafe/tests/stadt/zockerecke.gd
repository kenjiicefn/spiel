extends SceneTree
# The gaming corner in all homes: it can be reached, the game starts, ends and counts.
const H=preload("res://spielsystem/zuhause.gd")
const Arcade=preload("res://stadt/kiezkurier.gd")
func _initialize(): run.call_deferred()
func go(g,t): for k in int(t*20): g._process(.05)
func key(g,code,device=0):
	var e=InputEventKey.new()
	e.keycode=code
	e.pressed=true
	e.device=device
	g._input(e)
func stand(g):
	# Ground that can be walked to from the door, then the first place that sees the chair.
	var h=g.home.at
	var mid=g.home.spot(h)
	var todo=[Vector2i((Vector2(g.home.plan.out[0],g.home.plan.out[1]-.8)*5.).round())]
	var reach={todo[0]:true}
	while todo:
		var at=todo.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			if reach.has(at+d) or !g.home.clear(mid+Vector2(at+d)/5.): continue
			reach[at+d]=true
			todo.append(at+d)
	var hits=0
	for e in g.home.goals:
		var found=false
		for p in reach:
			var d=Vector2(e[1],e[2])-Vector2(p)/5.
			if d.length()>1.5: continue
			g.pos=mid+Vector2(p)/5.
			g.yaw=atan2(-d.x,-d.y)
			g._process(.01)
			if g.home.aim>=0 and g.home.goals[g.home.aim][0]==e[0]:
				found=true
				break
		assert(found,"home %d goal %s"%[h,e[4]])
		hits+=int(e[0]==g.home.GAME)
		if e[0]==g.home.GAME: break
	return hits
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	g.state.minute=1200.
	g.state.open=false
	for h in 5:
		for n in [1,4]:
			var items=[]
			items.resize(8)
			items.fill(n-1)
			g.state.home={"at":h,"owned":31,"items":items,"extra":33554431,"done":0,"form":70,"bed":false,"story":3}
			H.init(g.state)
			g.home.enter_home()
			go(g,.1)
			assert(g.home.corner==null and !g.home.goals.any(func(e): return e[0]==g.home.GAME))
			g.state.home.zock.parts=[n,n,n,n,n]
			go(g,.1)
			assert(g.home.corner!=null and g.home.arcade!=null)
			assert(stand(g)==1)
			# The way to bed and to the door stays open.
			var start=g.home.plan.start
			assert(g.home.clear(g.home.spot(h)+Vector2(start[0],start[1])))
	# A seat in front of the screen swallows every key until Esc.
	g.pos=g.home.spot(4)+Vector2(g.home.plan.zock[0],g.home.plan.zock[1]+1.9)
	g.yaw=0.
	go(g,.1)
	assert(g.home.goals[g.home.aim][0]==g.home.GAME)
	g.home.use()
	assert(g.home.sitting and g.home.still())
	var from=g.pos
	key(g,KEY_E)
	assert(g.home.arcade.mode=="title")
	go(g,1.)
	key(g,KEY_TAB)
	assert(g.page=="")
	key(g,KEY_E)
	assert(g.home.arcade.mode=="run")
	key(g,g.controls.keys[2])
	key(g,KEY_LEFT)
	assert(g.home.arcade.lane==-1)
	key(g,KEY_F,g.controls.RELAYED)
	assert(g.home.arcade.lane==0)
	key(g,KEY_SPACE)
	go(g,.1)
	assert(g.home.arcade.y>.2 and g.pos==from)
	# Straight into a taxi.
	go(g,1.)
	var game=g.home.arcade
	game.put("Taxi",game.lane,-4.)
	var points=game.score
	go(g,1.)
	assert(game.mode=="over" and g.state.home.zock.rounds==1 and g.state.home.zock.best==game.score and game.score>=points)
	key(g,KEY_E)
	assert(game.mode=="run" and game.things.is_empty() and game.score==0)
	key(g,KEY_ESCAPE)
	assert(!g.home.sitting and g.page=="")
	go(g,.1)
	assert(!g.home.still() and g.state.home.zock.rounds==1)
	# Beating Noa puts a cup on the desk.
	assert(!g.home.corner.has_node("Pokal"))
	g.state.home.zock.best=Arcade.TABLE[0][1]
	go(g,.1)
	assert(g.home.corner.has_node("Pokal"))
	# Whoever leaves the home leaves the game.
	g.home.sit()
	g.home.go_out()
	go(g,.1)
	assert(!g.home.sitting and g.home.corner==null)
	# Every row of traffic leaves a way: a careful driver gets far.
	var far=0
	for seed in 6:
		var v=Arcade.new()
		root.add_child(v)
		v.setup(1,1,0)
		v.begin()
		v.dice.seed=seed
		for k in 60*45:
			var ahead=v.things.filter(func(e): return e.kind in Arcade.SHAPE and e.z>-maxf(13.,v.speed*.8) and e.z<Arcade.SHAPE[e.kind][0]+.8)
			var to=v.lane
			var cost=99.
			for l in [v.lane,v.lane-1,v.lane+1,v.lane-2,v.lane+2]:
				if absi(l)>1: continue
				var bad=absi(l-v.lane)*.1
				for e in ahead:
					if e.lane==l: bad+=1. if e.kind=="Sperre" else 9.
				if bad<cost:
					cost=bad
					to=l
			if to!=v.lane: v.steer(signi(to-v.lane))
			for e in v.things:
				if e.kind=="Sperre" and e.lane==v.lane and e.z<0. and e.z>-v.speed*.2: v.hop()
			v.step(1./60.)
			if v.mode=="over": break
		print("Fahrt ",seed,"   ",int(v.way)," m   ",v.score)
		far=maxi(far,v.score)
		v.free()
	assert(far>1500)
	print("ZOCKERECKE OK")
	quit()
