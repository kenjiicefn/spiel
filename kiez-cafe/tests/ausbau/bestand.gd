extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var room=g.city.wing.salon
	s.pantry.fill(0)
	s.winter.stock.fill(0)
	s.winter.stock[2]=451
	room.refresh(s)
	for entry in room.cartons: assert(entry[0].visible==(entry[1]==6))
	for entry in room.top_stock: assert(entry[0].visible==(entry[1]==6 and entry[2]<451))
	s.open=true
	s.time=1.
	room.refresh(s)
	var reader=room.readers[0][0]
	assert(reader.visible and reader.seated==0.)
	s.time=12.
	room.refresh(s)
	assert(reader.seated==1.)
	print("LAGER UND LESESAAL OK")
	quit()
