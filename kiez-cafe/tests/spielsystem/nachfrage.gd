extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var district=preload("res://spielsystem/viertel.gd")
	s.district=0
	s.minute=720
	var normal=district.demand(s)
	s.wc_dirty={1:true}
	assert(district.demand(s)>normal)
	s.wc_dirty.clear()
	s.minute=1199
	assert(district.demand(s)>normal)
	s.minute=720
	s.campaign=[0,0,1,90]
	s.ad_today[2]=90
	assert(district.demand(s)<normal)
	s.tables.fill(s.time)
	s.tables[0]=-1
	s.sitting={1:"table0",2:"other0"}
	assert(district.demand(s)==1.35)
	print("NACHFRAGE OK")
	quit()
