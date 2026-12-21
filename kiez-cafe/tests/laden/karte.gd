extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	var s=g.state
	var board=g.city.board
	var bar=g.city.winterbar
	var all_names=g.FOOD.duplicate()
	for dish in board.Specials.MENU: all_names.append(dish[0])
	for tv in [false,true]:
		s.menu_tv=tv
		var seen=[]
		for page in (2 if tv else 4):
			s.time=8.*page
			g._process(.01)
			seen.append_array(board.visible_names())
		assert(seen==all_names,str(seen))
	var cakes={}
	for t in [0.,12.]:
		s.time=t
		bar.refresh(s)
		for pair in bar.pastry: cakes[pair[1].text]=true
	assert(cakes.size()==5,str(cakes))
	s.winter.recipes=1<<13
	s.time=8.
	g._process(.01)
	assert(board.visible_names()==["Matcha-Mandeltorte"])
	s.winter.stock.fill(0)
	g._process(.01)
	assert(board.rows[1][0][0].modulate==Color("97a0aa"))
	print("KARTE OK")
	quit()
