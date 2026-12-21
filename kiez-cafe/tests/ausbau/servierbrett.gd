extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var s=g.state
	var salon=g.city.wing.salon
	s.open=true
	s.fruit=[1,1,1]
	s.fruit_menu={22:1}
	var w=s.winter
	w.orders[1]=2
	w.stage[1]=2
	salon.refresh(s)
	var tray=salon.trays[0]
	assert(salon.registers[0].model.scene_file_path.ends_with("/atelier/2.scn"))
	assert(salon.registers[0].view!=salon.registers[1].view)
	assert(salon.registers[0].foot.text=="ABHOLEN")
	assert("22 €" in salon.panels[0].text)
	assert(tray.get_child_count()==5 and tray.get_meta("fruit")==1)
	assert("22 €" in salon.screens[0].text)
	w.stage[1]=3
	w.due[1]=s.time+8.
	w.paid_totals={1:22}
	w.paid_sides={1:1}
	s.fruit_menu[22]=2
	s.fruit[1]=0
	salon.refresh(s)
	assert(tray.get_meta("fruit")==1 and "22 €" in salon.screens[0].text)
	w.orders[1]=-1
	w.stage[1]=0
	salon.refresh(s)
	assert(tray.get_child_count()==0)
	print("SERVIERBRETT OK")
	quit()
