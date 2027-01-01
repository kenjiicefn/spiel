extends SceneTree
# Bays and the bus stop bring guests, they never keep them away: whoever rides
# leaves early enough, and a known café gets fuller than a new one.
const District=preload("res://spielsystem/viertel.gd")
func _initialize(): run.call_deferred()
func guests(buildings,sold,team):
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	seed(7)
	var s=g.state
	s.extra=[]
	s.money=50000
	s.policy=1
	s.sold=sold
	s.district=buildings
	if team: s.crew=[1,1,1]
	var rode=0
	var served=0
	for day in 3:
		s.minute=480.
		s.open=true
		s.arrive=s.time+8.
		for k in 2880:
			s.time+=.25
			s.minute=minf(1200.,s.minute+.25)
			s.pantry.fill(40)
			if s.time<s.arrive: continue
			# Served at once, so only the way to the door counts.
			var key=int(s.sold+s.lost)%12
			var trip=s.travel.get(key,[])
			if trip.size()==3:
				rode+=1
				assert(trip[1]<=s.time and s.time-trip[1]<150.,"late rider")
			s.visits[key]=[s.time,s.sold,-1]
			District.leave(s)
			s.sold+=1
			served+=1
			s.coming.erase(key)
			g.biz.next_guest(s)
	g.queue_free()
	return [served/3,rode]
func run():
	var plain=guests(0,0,false)
	var built=guests(127,0,false)
	var known=guests(127,900,true)
	print("Gäste am Tag ",plain," ",built," ",known)
	assert(built[0]>=plain[0]-1 and built[1]>6)
	assert(known[0]>built[0]*1.1)
	print("ANFAHRTPLAN OK")
	quit()
