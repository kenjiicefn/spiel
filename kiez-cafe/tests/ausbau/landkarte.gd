extends SceneTree
# The map in the office shows every city that carries the name, see ausbau/landkarte.gd.
const C=preload("res://spielsystem/staedte.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	var chart=g.city.wing.office.chart
	s.network=int(s.get("network",0))&~128
	chart.refresh(s)
	assert(chart.get_child_count()==0)
	s.network|=128
	g.Service.admin(g)
	s=g.state
	C.init(s)
	for c in C.LIST.size(): s.net.cities[c].shops=0
	chart.refresh(s)
	assert(chart.land.get_child_count()==1)
	s.net.cities[1].shops=3
	s.net.cities[5].shops=1
	chart.refresh(s)
	assert(chart.land.get_child_count()==1+2+4)
	# North hangs at the top, the whole country stays above the screens.
	var up=chart.land.basis*Vector3(0,0,-1)
	assert(up.y>.1 and absf(up.z)<.001)
	for c in C.LIST.size():
		var mesh=load(chart.MODEL%chart.ART[c])
		assert((chart.transform*chart.land.transform*mesh.get_meta("at")).y>1.45)
	# Every company step adds its picture beside the door and keeps the doorway free.
	var steps=g.city.wing.office.steps
	s.network=0
	steps.refresh(s)
	assert(steps.get_child_count()==0)
	for k in steps.COUNT:
		s.network|=1<<k
		steps.refresh(s)
		assert(steps.get_child_count()==k+1)
	for picture in steps.get_children():
		var box=steps.transform*(picture.transform*picture.get_aabb())
		assert(box.position.z> -11.35 and box.end.z< -10.3 and box.position.y>.6 and box.end.y<2.6,str(box))
	assert(steps.COUNT==preload("res://spielsystem/management.gd").PROJECTS.size())
	print("LANDKARTE OK")
	quit()
