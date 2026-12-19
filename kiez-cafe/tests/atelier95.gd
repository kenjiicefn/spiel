extends SceneTree
const Bath=preload("res://ausbau/bad.gd")
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var bath=g.city.wing.bath
	s.bath.fill(1)
	for t in [1,2,3]:
		if t>1:
			var before=s.money
			s.xp_credit=g.Progress.threshold(Bath.level(1,t-1)-1)
			Bath.buy(g,1)
			assert(s.money==before)
			s.xp_credit=g.Progress.threshold(Bath.level(1,t-1))
			Bath.buy(g,1)
			assert(s.money==before-Bath.price(1,t-1))
		bath.refresh(s.bath)
		assert(s.bath==[1,t,1,1,1,1])
		var wc=bath.room.get_node("WC%d"%t)
		assert(wc.get_node("Porzellan").mesh.surface_get_array_len(0)>800)
		assert(wc.has_node("Sitz") and wc.has_node("Deckel"))
		assert(wc.has_node("Sockel")==(t==1))
		assert(wc.has_node("Lichtring")==(t==3))
	var display=g.city.display
	var seen=[]
	for j in 4:
		s.time=12.*j
		display.update_case(g.city,s,g.biz,g.FOOD)
		for cell in display.counter:
			var id=cell[2].get_meta("food")
			if id not in seen: seen.append(id)
			assert(cell[1].text.begins_with(g.FOOD[id]))
	for id in [2,4,5,6,7,8,9,10,11,14,15,18,19]: assert(id in seen)
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	print("ATELIER 0.9.5 OK")
	quit()
