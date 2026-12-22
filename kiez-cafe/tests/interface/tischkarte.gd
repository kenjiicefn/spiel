extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var u=g.screens
	var card=u.table_menu
	for admin in [false,true]:
		if admin: g.Service.admin(g)
		g.menu("table_menu")
		var seen=[]
		for j in card.GROUPS.size():
			seen.append_array(card.GROUPS.values()[card.index])
			card.turn(u,1)
			await process_frame
		seen.sort()
		assert(seen==range(35) and card.index==0)
		var button=InputEventJoypadButton.new()
		button.pressed=true
		button.button_index=JOY_BUTTON_LEFT_SHOULDER
		assert(card.handle(u,button) and card.index==4)
		g.resume()
	print("PASS Tischkarte")
	quit()
