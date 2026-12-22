extends SceneTree
func _initialize(): run.call_deferred()

func walk(g,dest):
	for step in 300:
		var here=Vector2(g.Ausbau.Stairs.local_x(g.pos),g.pos.y)
		if here.distance_to(dest)<.001: return
		var delta=(dest-here).limit_length(.05)
		var next=g.stride(delta)
		assert(Vector2(g.Ausbau.Stairs.local_x(next),next.y).distance_to(here+delta)<.001,str([g.pos,dest]))
		g.pos=next
	assert(false)

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	s.extra=[[16,Vector2(7.5,-3.5),0,-1],[17,Vector2(8,-1.75),0,-1],[8,Vector2(9.25,-4),0,-1]]
	g.build.sync_extra(g,true)
	g._process(.01)
	var b=g.build
	assert(b.extras[0].has_node("wollteppich"))
	g.pos=Vector2(9.,-1.)
	for k in 3:
		b.held=10+k
		b.turns=0
		b.point=s.extra[k][1]
		assert(b.validate(g)=="",str([k,b.validate(g)]))
		b.point=Vector2(10.75,-2.75)
		assert("Galerie" in b.validate(g))
	b.held=-1
	var route=[Vector2(6.05,-.21),Vector2(10.48,-.21),Vector2(10.48,-2.87),Vector2(12.68,-2.87),Vector2(12.68,1.96),Vector2(14.2,1.96),Vector2(14.2,-2.87),Vector2(11.25,-2.87)]
	g.pos=route[0]
	for dest in route: walk(g,dest)
	assert(g.pos.x>100 and is_equal_approx(g.Ausbau.world(g.pos).y,4.6))
	route.reverse()
	for dest in route: walk(g,dest)
	assert(g.pos.x<10 and g.Ausbau.world(g.pos).y==0.)
	for i in 3:
		g.pos=Vector2(7.5+(i-1)*.643,-2.48)
		assert(g.city.allowed(g.pos))
		var key="seat0-%d"%i
		g.toggle_seat(key)
		g._process(.01)
		assert(g.current_seat==key)
		assert(b.occupied(s,10))
		g.toggle_seat("")
		g._process(.01)
		assert(g.current_seat=="" and g.city.allowed(g.pos))
	print("SOFAECKE OK")
	quit()
