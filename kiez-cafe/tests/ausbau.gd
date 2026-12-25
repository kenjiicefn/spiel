extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var s=g.state
	var wing=g.city.wing
	assert(wing.shutter.visible and !wing.right.visible and !wing.gallery.visible)
	assert(!g.city.allowed(Vector2(4.5,-11)))
	assert(!g.city.allowed(Vector2(8,-2)))
	assert(g.order(200)=="Gerät zuerst kaufen")
	var old=s.duplicate(true)
	for key in ["projects","machines","mastery"]: old.erase(key)
	for key in ["stock","jobs","selects","lengths","precision","attempt"]: old[key].resize(8)
	old.special_sales.resize(4)
	old.stock[5]=12
	g.Service.init(old)
	assert(old.stock.size()==20 and old.stock[5]==12 and old.special_sales.size()==16)
	s.money=50000
	s.xp_credit=g.Progress.threshold(75)
	g.Ausbau.purchase(g,0)
	assert(!s.machines[0])
	s.level=true
	for i in 12:
		g.Ausbau.purchase(g,i)
		var balance=s.money
		g.Ausbau.purchase(g,i)
		assert(balance==s.money)
	assert(s.machines.count(true)==6 and s.projects.count(true)==6)
	g._process(.1)
	assert(!wing.shutter.visible and wing.right.visible and wing.gallery.visible)
	assert(g.city.allowed(Vector2(4.5,-11)))
	for step in 53: assert(g.city.allowed(Vector2(4.5,-7.5-step*.1)))
	# The serving counter occupies z=-.54. Walk the aisle behind it.
	for step in 74: assert(g.city.allowed(Vector2(3.75+step*.1,-.85)))
	for step in 24: assert(g.city.allowed(Vector2(10.96,-.85-step*.1)))
	assert("Landbrot" in g.city.board.visible_names())
	s.pantry.fill(99)
	for k in 6:
		g.pos=g.Ausbau.SITES[k]+Vector2(0,.96)
		assert(g.city.allowed(g.pos))
		g.yaw=0.
		g._process(.01)
		assert(g.target==50+k)
		g.menu("production")
		g.resume()
		for j in 2:
			var id=8+2*k+j
			g.order(192+id)
			assert(s.jobs[id]>0 and g.order(192+(id^1))=="Gerät belegt")
			g._process(10.)
			assert(s.stock[id]==3)
	var path=[Vector2(10.96,-2.87),Vector2(12.75,-2.87),Vector2(12.75,2.25),Vector2(14.25,2.25),Vector2(14.25,-2.87),Vector2(10.96,-2.87)]
	walk_stairs(g,path,false)
	assert(g.pos.x>90 and g.city.allowed(g.pos))
	for i in range(6,14): g.build.buy(g,i)
	assert(s.extra.size()==8)
	g.pos=Vector2(101,4)
	g.yaw=0.
	g.pitch=-.65
	g.build.begin(g,10)
	g.build.place(g)
	g.build.finish(g)
	assert(s.extra[0][1]!=null and !g.city.allowed(s.extra[0][1]))
	s.tables.fill(0.)
	s.tables[11]=-1.
	s.requested=8
	s.arrive=0.
	g.order(180)
	assert(s.sold==1 and s.special_sales[4]==1 and s.tables[11]>=0)
	# Steady pace over the stairs, about 26 seconds to the seat.
	g._process(22.)
	assert(g.people[(s.sold+s.lost-1)%12].position.y>4)
	g._process(19.)
	g.order(190)
	assert(s.tables[11]<0)
	path.reverse()
	walk_stairs(g,path,true)
	assert(g.pos.x<90 and g.city.allowed(g.pos))
	for page in ["machines","estate","moebel","expand"]: g.menu(page)
	print("AUSBAU OK")
	g.queue_free()
	quit()

func walk_stairs(g,path,down):
	g.pos=path[0]+(Vector2(100,0) if down else Vector2.ZERO)
	for i in range(1,path.size()):
		var d=(path[i]-path[i-1])/64.
		for step in 64:
			var before=g.Ausbau.world(g.pos)
			g.pos=g.Ausbau.Stairs.move_step(g.city,g.pos,d)
			var after=g.Ausbau.world(g.pos)
			assert(after.distance_to(before)<.12 and after.distance_to(before)>.01)
			assert((after.y-before.y)*(-1 if down else 1)>=-.001)
	assert(is_equal_approx(g.Ausbau.world(g.pos).y,0. if down else 4.6))
