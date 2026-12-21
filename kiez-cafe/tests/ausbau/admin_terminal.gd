extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.screens.check_admin({"text":"KIEZ-088"})
	var s=g.state
	g._process(.01)
	var b=g.build
	var before=s.money
	var slot=s.extra.size()
	assert(g.shops.checkout(1,g.shops.tills[0],[14])=="")
	assert(s.money==before-b.price(14) and s.extra[slot][1]==null)
	g.pos=Vector2(0,5.48)
	b.begin(g,10+slot)
	var placed=false
	for turn in 4:
		b.turns=turn
		for i in range(-20,46):
			for j in range(4,21):
				var point=Vector2(i,j)*.25
				if point.distance_to(g.pos)>3.6: continue
				b.point=point
				if b.validate(g)!="": continue
				var d=point-g.pos
				g.yaw=atan2(-d.x,-d.y)
				b.reach=d.length()
				b.place(g)
				placed=s.extra[slot][1]!=null
				if placed: break
			if placed: break
		if placed: break
	assert(placed)
	g._process(.01)
	assert(g.Lounge.stations(s).size()==3 and b.extras[slot].is_visible_in_tree())
	assert(g.city.allowed(g.Lounge.customer(s.extra[slot])))
	var used=false
	for n in 16:
		s.sold=n
		var active=g.Lounge.active(s)
		if active and active[1]==s.extra[slot][1]: used=true
	assert(used)
	print("TERMINAL OK ",s.extra[slot])
	quit()
