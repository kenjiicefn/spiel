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
	s.sold=5
	s.arrive=0
	s.requested=0
	s.stock.fill(2)
	s.counter_goods=[0,3]
	g.menu("pay")
	var payment=null
	for node in ui.root.get_children():
		if node is Button:
			assert(node.text!="Zurücknehmen")
			if node.text=="Bar kassieren": payment=node
	assert(payment!=null and ui.ticket.is_empty())
	payment.pressed.emit()
	assert(s.sold==6 and s.stock[0]==1 and s.stock[3]==1)
	print("BON OK")
	g.queue_free()
	quit()
