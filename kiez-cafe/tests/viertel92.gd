extends SceneTree

func _initialize():
	run.call_deferred()

func stage_item(g):
	var pos=Vector2(0,-2)
	g.pass_desk.transfer(g,1,pos,2)
	g.pass_desk.transfer(g,1,pos,-2)
	assert(g.pass_desk.ready(g))

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	s.money=10000
	s.extra=[[14,Vector2(-2,1.4),0,-1],[15,Vector2(-1.9,3.8),0,-1]]
	g._process(.01)
	var paths=g.guests.paths
	var dest=g.Lounge.customer(s.extra[0])
	var start=Vector2(0,6.65)
	assert(!paths.clear_line(start,dest))
	var route=paths.path([start,dest])
	assert(route.size()>2 and route.back()==dest)
	for i in range(1,route.size()):
		assert(paths.clear_line(route[i-1],route[i]))
	s.extra[1][1]=null
	g._process(.01)
	assert(paths.floor_cells.is_empty() or !paths.routes.has(str([start,dest],false)))
	s.stock[2]=1
	var before=s.money
	var price=g.biz.income(s,2)
	assert(!g.Lounge.purchase(g,-1,22,dest))
	assert(!g.Lounge.purchase(g,2,22,Vector2(7,7)))
	assert(g.Lounge.purchase(g,2,22,dest))
	assert(!g.Lounge.purchase(g,2,23,dest))
	assert(s.stock[2]==0 and s.money==before-price and s.snack_until==0)
	assert(g.terminal_orders.has(22) and !g.terminal_orders.has(23))
	assert(g.city.wheels.size()==8)
	for pair in g.city.wheels:
		assert(pair.size()==2 and pair[0].get_child_count()>0)
	s.level=true
	s.machines[0]=true
	s.machines[1]=true
	s.extra.append([14,Vector2(2,3),0,-1])
	s.arrive=s.time
	s.requested=2
	s.stock[2]=2
	g._process(.01)
	assert(s.parallel_item>=0)
	assert(s.kiosk_tail.size()==2)
	s.parallel_item=2
	s.kiosk_tail=[2,2]
	# Terminals either face the aisle at .6 m or, until team/spielsystem is
	# merged, at the former .84 m. No other layout is valid.
	var layouts=[[Vector2(-2,2.),Vector2(2,3.6),Vector2(-2,.8),Vector2(2,2.4)],[Vector2(-2,2.24),Vector2(2,3.84),Vector2(-2,.56),Vector2(2,2.16)]]
	var layout=layouts[int(g.Lounge.customer(g.Lounge.active(s,0)).is_equal_approx(layouts[1][0]))]
	for i in 4:
		var station=g.Lounge.active(s,i)
		assert(g.Lounge.customer(station).is_equal_approx(layout[i]))
	s.time=s.arrive+1.1
	var waiting=g.guests.pose(s,1,0.)[0]
	assert(waiting.is_equal_approx(layout[1]))
	stage_item(g)
	g._process(preload("res://kern/terminalzeit.gd").SALE-1.)
	assert(s.kiosk_sales==1 and s.stock[2]==1)
	assert(g.guests.pose(s,1,0.)[0].is_equal_approx(waiting))
	stage_item(g)
	g._process(1.1)
	assert(s.kiosk_sales==2 and s.stock[2]==0 and s.parallel_item==2)
	g.Lounge.update(g)
	assert(g.city.pickup.previous==[["103","104"],["102","101","P01"]])
	s.stock[2]=2
	stage_item(g)
	g._process(1.1)
	stage_item(g)
	g._process(1.1)
	assert(s.kiosk_sales==4 and s.stock[2]==0 and s.parallel_item==-1)
	g.Lounge.update(g)
	assert(g.city.pickup.previous==[[],["104","103","102","101"]])
	s.time+=8.
	g.Lounge.update(g)
	assert(g.city.pickup.previous==[[],[]])
	g.Ausbau.choose_site(g,0)
	var old=s.sites[0]
	assert(g.Ausbau.relocate(g,0,s.sites[1]))
	assert(s.sites[1]==old and g.city.wing.units[0].position.x>1.5)
	assert(!g.Ausbau.relocate(g,0,Vector2.ZERO))
	s.jobs[8]=3.
	assert(!g.Ausbau.relocate(g,0,old))
	print("VIERTEL OK")
	g.queue_free()
	quit()
