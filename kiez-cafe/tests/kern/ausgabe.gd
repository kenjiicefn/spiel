extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.dispatch=2000.
	s.arrive=0
	s.requested=0
	g.pos=Vector2(-2.7,-2.55)
	g.yaw=0.
	g.pitch=-.23
	var key=InputEventKey.new()
	key.keycode=KEY_SPACE
	key.pressed=true
	g._input(key)
	g._process(.2)
	assert(g.jump_height>.5)
	g._input(key)
	g._process(.45)
	assert(g.jump_height==0)
	g.order(181)
	g._process(3.)
	g._process(.01)
	assert(g.target==-4)
	var click=InputEventMouseButton.new()
	click.button_index=MOUSE_BUTTON_LEFT
	click.pressed=true
	g._input(click)
	assert(s.hands[1]==0 and !g.pass_desk.ready(g))
	g.pos=Vector2(-.63,-2.5)
	g.yaw=PI
	g._process(.01)
	g._input(click)
	assert(s.hands.is_empty() and g.pass_desk.ready(g))
	g._process(.01)
	g._input(click)
	assert(g.page=="pay")
	if !g.screens.has_method("receipt"): g.screens.ticket_pick(0)
	g.screens.checkout_ticket(4)
	g._process(.01)
	assert(s.sold==1 and s.counter_goods.is_empty())
	for i in g.FOOD.size():
		s.stock[i]=1
		var point=g.pass_desk.shelf(i)
		g.pass_desk.transfer(g,1,Vector2(point.x,point.z),i)
		assert(s.hands[1]==i)
		g.pass_desk.transfer(g,1,g.pos,-1)
	s.sold=5
	s.arrive=0
	s.requested=0
	g.pos=Vector2(0,-2.)
	for item in g.basket():
		g.transfer_food(item)
		g.transfer_food(-2)
		if item==0: assert(s.counter_goods==[0] and g.page=="")
	assert(g.page=="pay" and g.pass_desk.ready(g))
	if g.screens.has_method("receipt"):
		assert(g.screens.ticket.is_empty())
		g.screens.checkout_ticket(180)
		assert(s.sold==6 and s.stock[0]==0 and s.stock[3]==0)
	for id in range(8,20):
		var place=g.pass_desk.shelf(id)
		assert(place.y>=1.556 and place.x> -3.4 and place.x< -1.4)
	print("AUSGABE OK")
	g.queue_free()
	quit()
