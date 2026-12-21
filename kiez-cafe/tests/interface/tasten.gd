extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("options")
	g.controls.tab(g)
	await process_frame
	var count=0
	for button in root.find_children("*","Button",true,false):
		if button.text in g.controls.keys.map(func(code): return OS.get_keycode_string(code)): count+=1
	assert(count==6,str(count))
	g.controls.listen(g,0)
	var event=InputEventKey.new()
	event.keycode=KEY_UP
	event.pressed=true
	g._input(event)
	g.menu("handbook")
	var h=g.screens.handbook
	assert(h.details[2].text.contains(g.controls.label(0)))
	for term in ["Obstkarte","Gamepad","SB-Kasse","Probesitzen","Haltbarkeit"]:
		assert(!h.search(term).is_empty())
	print("TASTEN UI OK")
	quit()
