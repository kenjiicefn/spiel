extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.resume()
	g._process(.03)
	var s=g.state
	var h=g.Hygiene
	var press=InputEventKey.new()
	press.keycode=KEY_E
	press.pressed=true
	for i in 5:
		g.pos=h.FIXTURES[i]+Vector2(0,1.04)
		g.yaw=0.
		assert(g.city.allowed(g.pos),str(g.pos))
		g._process(.03)
		assert(g.target==-13 and g.sanitary_target==i,str([g.pos,g.target]))
		g._input(press)
		g._process(.03)
		assert(s.wc_users[i]==1)
		assert(g.current_seat=="wc%d"%i)
		var eye=g.Ausbau.world(h.seat(i)[0])+Vector3.UP*1.115
		assert(g.cam.position.distance_to(eye)<.01)
		g.yaw=PI
		g._process(.03)
		assert(g.target==-13 and "Spülen" in g.hint.text)
		g.poses[2]=[g.pos]
		assert(g.order(212+i,2)=="Besetzt")
		if i<3: assert(g.order(221+i,2)=="Besetzt")
		g.poses.erase(2)
		g._input(press)
		g._process(.03)
		assert(g.seat_camera==null)
		assert(s.wc_users.is_empty() and s.wc_dirty.has(i))
		g.order(212+i)
		assert(!s.wc_dirty.has(i))
		var sink=7 if i<3 else i+2
		g.pos=(h.BASINS[0] if sink==7 else h.FIXTURES[sink])+Vector2(0,1.25 if i==4 else -1.)
		assert(g.city.allowed(g.pos),str(g.pos))
		assert(g.order(212+sink)=="Hände gewaschen")
		assert(!s.wc_hands.has(1))
	g.poses[2]=[h.FIXTURES[0]+Vector2(0,1.)]
	g.order(212,2)
	assert(!s.wc_open[1])
	h.leave(s,2)
	assert(s.wc_open[1] and s.wc_users.is_empty())
	g.order(212,2)
	s.time+=31.
	h.update(g)
	assert(s.wc_users.is_empty() and s.wc_open[1])
	print("WC SITZEN OK")
	quit()
