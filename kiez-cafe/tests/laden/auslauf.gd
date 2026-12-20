extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var bar=g.city.winterbar
	var s=g.state
	g.pos=Vector2(1.48,-6.32)
	s.winter.orders[0]=0
	s.winter.stage[0]=1
	s.winter.due[0]=s.time+2.
	bar.refresh(s)
	for n in 10:
		s.time+=.1
		bar.refresh(s)
	assert(bar.aperture==1. and bar.heads[1].jet.visible and !bar.heads[3].jet.visible)
	var h=bar.heads[1].surface.position.y
	g.pos=Vector2.ZERO
	for n in 12:
		s.time+=.1
		bar.refresh(s)
	assert(bar.aperture==0. and !bar.heads[1].jet.visible and bar.heads[1].surface.position.y>h)
	s.winter.ready[0]+=1
	bar.refresh(s)
	s.time+=.5
	bar.refresh(s)
	assert(bar.heads[3].jet.visible)
	assert("Himbeer" in bar.pastry[0][1].text)
	s.winter.recipes=0
	bar.refresh(s)
	assert(bar.pastry[0][1].text=="Rezept fehlt")
	s.winter.recipes=8
	bar.refresh(s)
	for pair in bar.pastry: assert("Käsekuchen" in pair[1].text)
	print("AUSLAUF OK")
	g.sound.stop_audio()
	g.queue_free()
	await process_frame
	quit()
