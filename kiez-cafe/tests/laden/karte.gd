extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var board=g.city.board
	# Three products on the first day are written large, a full board is not.
	g._process(.01)
	var early=board.rows[0][0][2].pixel_size
	rows_fit(board)
	g.Service.admin(g)
	s=g.state
	s.menu_tv=false
	s.time=0.
	board.update(s,g.biz,g.FOOD)
	rows_fit(board)
	assert(early>board.rows[0][0][2].pixel_size*1.3)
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

# No row leaves the board or runs into the next one.
func rows_fit(board):
	var last=INF
	for i in 5:
		var row=board.rows[0][i]
		if !row[2].visible: continue
		var half=row[2].pixel_size*36.
		assert(row[2].position.y+half<minf(last,.4) and row[2].position.y-half>-.7)
		assert(row[3].position.x+.05<row[1].position.x)
		last=row[2].position.y-half
