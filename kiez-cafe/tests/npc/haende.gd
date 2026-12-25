extends SceneTree
# Nobody snaps: palms and bodies of guests and staff move at a human speed
# while ordering, paying, carrying, eating, cooking and cleaning.
func _initialize(): run.call_deferred()
func palm(a):
	var h=a.fabric.get_shader_parameter("reach")
	return Vector3(h.x,h.y,h.z) if h!=null else a.resting_palm()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	seed(3)
	var s=g.state
	s.open=true
	s.minute=600.
	var last={}
	var most=0.
	for frame in 1500:
		g._process(1./30.)
		var salon=g.city.wing.salon
		for a in g.people+g.team.staff+g.team.express_people+salon.guests+salon.staff+[g.team.jule]:
			if !a.visible:
				last.erase(a)
				continue
			var now=[palm(a),a.rotation.y]
			if last.has(a) and frame>5:
				var d=now[0].distance_to(last[a][0])
				most=maxf(most,d)
				assert(d<.24,"palm %s %.2f %.2f"%[a.get_meta("atelier"),d,s.time])
				if a in g.people: assert(absf(angle_difference(now[1],last[a][1]))<.4,"turn %.2f"%s.time)
			last[a]=now
	assert(s.sold>0)
	print("HAENDE OK  %.2f m"%most)
	quit()
