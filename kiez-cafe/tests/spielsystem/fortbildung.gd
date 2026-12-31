extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var b=g.biz
	# The admin storeroom is full. Leave room for the delivery bonus.
	s.pantry.fill(100)
	s.guest_group=b.M.Guests.NEIGHBOUR
	var old=s.duplicate(true)
	old.erase("academy")
	assert(b.Progress.points(old)==25)
	assert(b.M.limit(s)==b.M.limit(old)+10)
	for profile in [s,old]:
		profile.shipment=0
		profile.arrival=0
		profile.cargo=[1,0,0,0]
		b.receive(profile)
		b.brew(profile,2)
	assert(s.pantry[0]==old.pantry[0]+5)
	assert(old.jobs[2]>0 and is_equal_approx(s.jobs[2],.85*old.jobs[2]))
	print("PASS Fortbildung")
	quit()
