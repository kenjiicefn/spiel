extends SceneTree
# The homes from inside: every place can be reached, the story leads to the shop.
const H=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func go(g,t): for k in int(t*10): g._process(.1)
func face(g,i):
	# Stand in front of a goal and look at it from wherever there is room.
	var e=g.home.goals[i]
	var mid=g.home.spot(g.home.at)
	for r in [.5,.8,1.1,1.4,1.7,2.]:
		for k in 24:
			var p=mid+Vector2(e[1],e[2])+Vector2.from_angle(k*TAU/24.)*r
			if !g.home.clear(p) or !reach.has(Vector2i(((p-mid)*5.).round())): continue
			g.pos=p
			g.yaw=atan2(p.x-mid.x-e[1],p.y-mid.y-e[2])
			g.home.busy=-1
			g._process(.01)
			if g.home.aim==i: return true
	return false
var reach={}
func walk(g,h):
	# All ground that can be walked to from the door.
	reach={}
	var plan=g.home.plan
	var mid=g.home.spot(h)
	var todo=[Vector2i((Vector2(plan.out[0],plan.out[1]-.8)*5.).round())]
	reach[todo[0]]=true
	while todo:
		var at=todo.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var p=at+d
			if reach.has(p) or !g.home.clear(mid+Vector2(p)/5.): continue
			reach[p]=true
			todo.append(p)
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	for h in 5:
		for full in 2:
			var items=[]
			items.resize(8)
			items.fill(full*3)
			g.state.home={"at":h,"owned":31,"items":items,"extra":33554431*full,"done":0,"form":70,"bed":false,"story":3}
			g.state.minute=1200.
			g.state.open=false
			g.home.enter_home()
			go(g,.3)
			assert(g.home.at==h and g.home.inside() and g.home.clear(g.pos),"blocked entrance %d"%h)
			var mesh=g.home.shell(h)
			assert(mesh.get_meta("plan").lamps.size()<8 and mesh.get_meta("plan").slots.size()==8)
			walk(g,h)
			assert(reach.size()>200)
			var start=mesh.get_meta("plan").start
			assert(g.home.clear(g.home.spot(h)+Vector2(start[0],start[1])),"blocked bed %d"%h)
			for i in g.home.goals.size(): assert(face(g,i),"home %d grade %d goal %s"%[h,full*3,g.home.goals[i][4]])
	# A task takes a moment and counts once.
	var t=0
	while g.home.goals[t][0]!=0: t+=1
	assert(face(g,t))
	g.home.use()
	go(g,1.)
	assert(!H.did(g.state,0))
	go(g,3.)
	assert(H.did(g.state,0) and g.state.home.good==0)
	# Three presses inside the golden field make it perfect, one outside does not.
	for miss in [false,true]:
		g.state.home.done=0
		g.state.home.good=0
		go(g,.1)
		assert(face(g,t))
		g.home.use()
		for k in 3:
			g.home.beat[1]=g.home.FIELD[k]+(.2 if miss and k==1 else 0.)
			g.home.use()
		go(g,.1)
		assert(H.did(g.state,0) and (g.state.home.good==1)==(!miss) and g.home.beat.is_empty())
	# Walking away gives up, the mess lies there again.
	var mess=0
	while g.home.goals[mess][0]!=g.home.MESS: mess+=1
	assert(face(g,mess))
	g.home.use()
	g.home.strike()
	assert(!g.home.room.get_node("Kleiderhaufen").visible)
	g.home.enter_home()
	g.yaw=PI
	go(g,.3)
	assert(g.home.busy<0 and !H.did(g.state,2) and g.home.room.get_node("Kleiderhaufen").visible)
	# A letter lies by the door of every home and can be reached.
	g.state.day=3
	for h in 5:
		g.state.home.at=h
		g.state.home.post={}
		g.home.enter_home()
		go(g,.3)
		walk(g,h)
		var post=g.home.goals.filter(func(e): return e[0]==g.home.LETTER)
		assert(post.size()==1 and face(g,g.home.goals.find(post[0])),"letter in home %d"%h)
	g.home.use()
	assert(g.page=="brief")
	g.send(H.ORDER+H.Post.FIRST)
	go(g,.2)
	assert(g.state.home.post.has(0) and !g.home.room.has_node("Brief"))
	g.menu("")
	# The city keeps its own walls, branches ignore the homes.
	assert(g.branches.which(Vector2(1300,0))<0 and g.home.number(Vector2(600,0))<0 and g.home.number(Vector2(0,0))<0)
	assert(!g.city.allowed(Vector2(1400,39)) and g.city.allowed(g.home.spot(4)+Vector2(0,5.)))
	g.home.go_out()
	go(g,.2)
	assert(g.pos.distance_to(Vector2(0,7.2))<.1 and g.home.room==null)
	# Morning: the day waits at home.
	g.home.visit()
	g.home.next_morning()
	assert(g.state.minute==480. and g.home.inside() and g.home.paused())
	var wait=g.state.arrive-g.state.time
	go(g,5.)
	assert(g.state.minute==480. and is_equal_approx(wait,g.state.arrive-g.state.time))
	g.home.go_out()
	go(g,2.)
	assert(g.state.minute>480.)
	# The story from the bed to the signature.
	g.slot=0
	g.lesson.seen=true
	g.home.prologue()
	assert(g.home.story()==0 and g.home.inside() and g.home.still() and g.state.money==0)
	go(g,12.)
	assert(!g.home.still() and g.home.task()[0]=="Die Kellerbude")
	g.home.go_out()
	assert(g.home.inside())
	g.menu("desktop")
	assert(g.page=="")
	for name in [H.ORDER+60]: g.send(name)
	go(g,.2)
	g.home.go_out()
	go(g,.3)
	assert(!g.home.inside() and is_instance_valid(g.home.vacancy) and g.city.allowed(g.pos) and !g.people.any(func(p): return p.visible))
	# Nobody slips into the shop or away from it.
	for p in [Vector2(0,5.5),Vector2(-20,8.4),Vector2(0,12)]: assert(g.home.fenced(p))
	g.pos=Vector2(g.home.agent.position.x,9.)
	g.yaw=0.
	go(g,.1)
	assert(g.target==-15)
	g.home.use()
	assert(g.page=="kaufvertrag")
	g.home.signed()
	go(g,.3)
	assert(g.state.money==60 and g.home.story()==3 and !is_instance_valid(g.home.vacancy) and !g.home.fenced(Vector2(0,5.5)))
	# Leaving in the middle of the story or the trial shift loses nothing.
	g.state.extra.clear()
	g.state.day=1
	g.leave()
	g.lesson.seen=false
	g.open_slot(0)
	assert(g.lesson.active)
	g.leave()
	g.open_slot(0)
	assert(g.lesson.active)
	g.lesson.finish(g)
	assert(!g.lesson.active and g.home.story()==3 and g.state.money==60)
	g.home.prologue()
	g.send(H.ORDER+60)
	g.leave()
	g.open_slot(0)
	assert(g.home.story()==1 and g.home.inside() and g.state.money==H.SAVINGS and !g.lesson.active)
	assert(g.role_for_order(H.ORDER+40)==0 and g.role_for_order(H.ORDER+50)==1 and g.role_for_order(H.ORDER+4)==1)
	print("WOHNUNG OK")
	quit()
