extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.state.fruit=[0,3,14]
	var u=g.screens
	u.work.stock_list=3
	u.winter_select(3,-1)
	await process_frame
	var buttons=root.find_children("*","Button",true,false)
	var count=0
	var pick
	for button in buttons:
		if button.text in ["Ohne","Apfel","Orange","Birne"]:
			count+=1
			if button.text=="Birne" and pick==null: pick=button
	assert(count==80,str(count))
	var old=u.key()
	pick.pressed.emit()
	assert(g.biz.fruit_for(g.state,0)==2 and u.key()!=old)
	u.work.stock_mode(u,2)
	await process_frame
	print("OBSTKARTE UI OK")
	quit()
