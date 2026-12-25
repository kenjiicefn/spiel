extends SceneTree
# Every visible dish in the case exists in stock, never more and never less than fits.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	var case=g.city.display
	for all in [false,true]:
		if all:
			s.licences.fill(true)
			s.machines.fill(true)
		for count in [0,1,2,7,8,30]:
			for id in s.stock.size(): s.stock[id]=count
			s.time+=1.
			case.selection=[]
			case.update_case(g.city,s,g.biz,g.FOOD)
			var shown={}
			var total=0
			for cell in case.counter:
				for slot in [2,3]:
					if !cell[slot] or !cell[slot].visible: continue
					total+=1
					var id=cell[slot].get_meta("food")
					shown[id]=shown.get(id,0)+1
			for id in shown: assert(shown[id]<=count)
			var kinds=7 if all else 1
			assert(total==mini(14,kinds*count))
	print("VITRINE OK")
	quit()
