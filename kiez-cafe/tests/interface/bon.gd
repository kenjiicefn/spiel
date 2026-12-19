extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	s.arrive=0
	s.sold=5
	s.requested=0
	s.stock.fill(2)
	g.menu("pay")
	var ui=g.screens
	ui.turn_card(1)
	ui.ticket_pick(1)
	ui.ticket_pick(3)
	ui.checkout_ticket(4)
	assert(s.sold==5 and s.stock[1]==2)
	ui.ticket_pick(-1)
	ui.ticket_pick(-1)
	ui.ticket_pick(3)
	ui.ticket_pick(0)
	ui.checkout_ticket(180)
	assert(s.sold==6 and s.stock[3]==1 and s.stock[0]==1)
	print("BON OK")
	g.queue_free()
	quit()
