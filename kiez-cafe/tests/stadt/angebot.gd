extends SceneTree
func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g._process(.01)
	var shop=g.shops
	var s=g.state
	var till=Vector2(24,-28.41)
	for day in range(1,9):
		s.day=day
		var pair=shop.daily_pair(day)
		var full=shop.cost(pair[0])+shop.cost(pair[1])
		assert(shop.total(pair)==full-2)
		assert(shop.total(pair+pair)==full*2-4)
		assert(shop.total([pair[0]])==shop.cost(pair[0]))
		assert(shop.saving(day+1,pair)==0)
		s.money=full-3
		assert(shop.checkout(1,till,pair)!="" and s.money==full-3)
		s.money=full-2
		assert(shop.checkout(1,till,pair)=="")
		assert(s.money==0)
		shop.refresh_boards(s)
		assert(shop.boards[2].text.contains(shop.title(pair[1])))
		assert(shop.boards[3].text==shop.boards[2].text)
	print("TAGESANGEBOT OK")
	quit()
