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
	w.stage[1]=1
	w.due[1]=s.time+1.4
	w.lift=[[1,2,w.due[1],1]]
	salon.refresh(s)
	var parked=salon.lifts[0].position
	assert(!salon.trays[0].visible)
	w.lift.clear()
	salon.refresh(s)
	assert(salon.trays[0].visible)
	assert(salon.lifts[0].position.y>parked.y+.08)
	assert(salon.lifts[0].position.z<parked.z-.12)
	assert(salon.trays[0].position.is_equal_approx(salon.lifts[0].position+Vector3.UP*.024))
	w.stage[1]=2
	salon.refresh(s)
	assert(salon.lifts[0].position.is_equal_approx(parked))
	var tray=salon.trays[0]
	for i in 2:
		var cashier=salon.registers[i].model.get_node("LCD")
		var customer=salon.tills[i].find_child("KundenLCD",true,false)
		assert(customer.mesh==cashier.mesh and customer.material_override==cashier.material_override)
		var a=cashier.global_transform*cashier.get_aabb()
		var b=customer.global_transform*customer.get_aabb()
		assert(abs(a.get_center().y-b.get_center().y)<.001)
		assert(abs(a.size.x-b.size.x)<.001 and abs(a.size.y-b.size.y)<.001)
		assert(salon.lifts[i].get_child_count()>=3)
		assert(salon.tills[i].find_child("galerielift",true,false).get_child_count()>=3)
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
