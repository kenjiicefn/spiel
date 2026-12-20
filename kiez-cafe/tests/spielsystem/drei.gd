extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	var s=g.state
	for bulk in [false,true]:
		s.bulk=bulk
		for i in 2:
			for count in [1,2,3]:
				var before=s.stock[i]
				var beans=s.pantry[0]
				g.order(181+3*i+count-1)
				assert(s.pantry[0]==beans-count)
				s.jobs[i]=0.
				g.Service.complete(s,i)
				assert(s.stock[i]==before+count and s.cups[i].size()==s.stock[i])
				assert(s.tray_count[i]==count)
				g.order(181+3*i)
				assert(!s.jobs[i])
				g.order(i)
			g.Service.batch(g.biz,s,i,6)
			assert(!s.jobs[i])
	print("DREI TASSEN OK")
	quit()
