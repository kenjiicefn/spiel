extends SceneTree
# The run-down shop after the story: every piece can be reached, comes off with E
# and stays gone, the guests notice, and other cafés never see any of it.
const Reno=preload("res://spielsystem/renovierung.gd")
const Home=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func run():
	RenderingServer.render_loop_enabled=false
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.lesson.seen=true
	g.menu("")
	var s=g.state
	var ruin=g.city.ruin
	var step=func(n=1):
		for i in n: g._process(.1)
	step.call(3)
	assert(Reno.left(s)==0 and ruin.pieces.is_empty() and Reno.demand(s)==1.,"an ordinary café is not shabby")
	Home.begin(s)
	s.minute=600.
	step.call(3)
	assert(Reno.left(s)==18 and ruin.pieces.size()==15,"before the sale the agent's paper covers the windows")
	assert(g.biz.action(s,Reno.ORDER)=="Erst den Laden kaufen",str(s.reno))
	Home.story(g,s,0,1)
	Home.story(g,s,1,1)
	g.lesson.active=false
	g.menu("")
	step.call(3)
	assert(ruin.pieces.size()==18 and is_equal_approx(Reno.demand(s),1.18),str(ruin.pieces.size()))
	assert(!Reno.news(s).is_empty())
	# Pieces stay out of the doorway.
	for id in ruin.pieces:
		var box=ruin.pieces[id].mesh.get_aabb()
		assert(box.size.length()>1. and !(id<3 and box.position.x<.5 and box.end.x> -.5),str(id,box))
	var stand=[[Vector2(-4,4.3),Vector2(-2,4.3),Vector2(2,4.3)],[Vector2(-4.4,.3),Vector2(-4.4,1.2),Vector2(-4.4,4.4)],[Vector2(-3.9,3.7),Vector2(0,3.7),Vector2(3.9,3.7)],[Vector2(-4,2.9),Vector2(0,2.9),Vector2(4,2.9)],[Vector2(-3,1.),Vector2(-.3,1.),Vector2(2.2,1.)],[Vector2(-4,7.8),Vector2(0,7.8),Vector2(4,7.8)]]
	var money=s.money
	for j in 6:
		for k in 3:
			g.pos=stand[j][k]
			var way=ruin.SPOTS[j][k]-Vector3(g.pos.x,1.6,g.pos.y)
			g.yaw=atan2(-way.x,-way.z)
			g.pitch=atan2(way.y,Vector2(way.x,way.z).length())
			step.call()
			assert(g.target==-17 and ruin.aim==j and g.hint.visible,str(j,k,g.target,ruin.aim,g.pos))
			ruin.use()
			step.call(4)
			assert(s.reno[j]==k and "%" in g.hint.text,g.hint.text)
			step.call(16)
			assert(s.reno[j]==k+1 and !ruin.pieces.has(j*3+k),str(j,k,s.reno))
			step.call(9)
			assert(ruin.falling.is_empty())
	assert(Reno.left(s)==0 and s.money>=money+Reno.SCRAP and Reno.news(s).is_empty(),str(s.money))
	assert(g.biz.action(s,Reno.ORDER)=="Hier ist schon alles fertig")
	step.call()
	assert(g.target!=-17)
	# Turning away stops the work. A new floor, paint or the larger room clear their part.
	Reno.begin(s)
	g.pos=stand[0][1]
	g.yaw=PI
	g.pitch=0.
	step.call()
	ruin.use()
	step.call(3)
	g.yaw=0.
	step.call(20)
	assert(s.reno==[0,0,0,0,0,0] and ruin.busy<0)
	s.floor=1
	assert(Reno.left(s)==15)
	s.wall=2
	assert(Reno.left(s)==12)
	s.level=1
	assert(Reno.left(s)==0)
	# The trial shift after the signature shows the same shop.
	s.level=0
	s.floor=0
	s.wall=0
	s.reno=[1,0,0,0,0,0]
	g.lesson.begin(g,true)
	g.menu("")
	step.call(2)
	assert(g.state!=s and g.state.reno==[1,0,0,0,0,0] and ruin.pieces.size()==17,str(g.state.get("reno")))
	g.lesson.active=false
	s=g.state
	# Old saves do not know the field.
	s.erase("reno")
	assert(Reno.left(s)==0 and Reno.demand(s)==1.)
	print("ALTBAU OK")
	quit()
