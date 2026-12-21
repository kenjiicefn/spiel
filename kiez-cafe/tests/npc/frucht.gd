extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var s=g.state
	var plates=g.guests.fruit_plates.plates
	for i in 3:
		s.tables[0]=10.
		s.table_orders={0:[10.,2]}
		s.fruit_sides={0:[10.,i]}
		for elapsed in [9.1,10.,18.,25.]:
			s.time=10.+elapsed
			g.guests.update_dishes(s)
			assert(plates[0].get_meta("kind")==i)
			assert(plates[0].get_child(1).visible==(elapsed<9.84))
			assert(plates[0].get_child(2).visible==(elapsed<17.44))
		s.tables[0]=-1.
		g.guests.update_dishes(s)
		assert(plates.is_empty())
	print("FRUCHTTELLER OK")
	quit()
