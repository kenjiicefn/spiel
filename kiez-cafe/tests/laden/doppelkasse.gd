extends SceneTree
# One closed housing per till, a pane of equal size and height on either side.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	s.open=true
	g._process(.01)
	var desk=g.city.desk
	for till in [desk.till,desk.other,desk.sales_display]:
		var own=till.model.get_node("LCD")
		var guest=till.model.get_node("LCDKunde")
		assert(own.get_aabb().size.is_equal_approx(guest.get_aabb().size))
		assert(is_equal_approx(own.get_aabb().get_center().y,guest.get_aabb().get_center().y))
		assert(guest.global_position.distance_to(own.global_position)<.001)
		# No other housing may sit behind it.
		assert(till.model.get_children().filter(func(n):return n is VisualInstance3D).size()==3)
		var normal=guest.mesh.surface_get_arrays(0)[Mesh.ARRAY_NORMAL][0]
		assert((guest.global_basis*normal).z>.99)
	s.express=[]
	s.interior=0
	s.arrive=s.time-1.
	s.requested=0
	s.stock[0]=0
	g._process(.01)
	assert("Summe" in desk.till.guest.main.text and "zubereitet" in desk.till.guest.foot.text)
	s.stock[g.wanted()]=2
	g._process(.01)
	assert(desk.till.guest.foot.text=="Bitte bezahlen",desk.till.guest.foot.text)
	s.sold+=1
	s.arrive=s.time+9.
	g._process(.01)
	assert("Bezahlt" in desk.till.guest.foot.text)
	s.time+=4.
	s.arrive=s.time+9.
	g._process(.01)
	assert(desk.till.guest.foot.text=="Bitte bestellen")
	assert(!("€" in desk.sales_display.guest.main.text))
	s.open=false
	g._process(.01)
	assert(desk.till.guest.foot.text=="Geschlossen")
	print("DOPPELKASSE OK")
	quit()
