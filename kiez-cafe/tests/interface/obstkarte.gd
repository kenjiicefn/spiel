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
	g.state.winter.due[0]+=1.
	assert(u.key()==old)
	pick.pressed.emit()
	assert(g.biz.fruit_for(g.state,0)==2 and u.key()!=old)
	u.work.toggle_specialties(u)
	await process_frame
	count=0
	for button in root.find_children("*","Button",true,false):
		if button.text in ["Ohne","Apfel","Orange","Birne"]:
			count+=1
			if button.text=="Orange": pick=button
	assert(count==60,str(count))
	pick.pressed.emit()
	assert(g.biz.fruit_for(g.state,34)==1)
	g.state.day=5
	g.state.fruit_lots={2:[[3,7],[5,7]]}
	u.work.stock_mode(u,2)
	await process_frame
	var found=false
	for label in root.find_children("*","Label",true,false):
		if label.text=="7 Stück heute verbrauchen": found=true
	assert(found)
	print("OBSTKARTE UI OK")
	quit()
