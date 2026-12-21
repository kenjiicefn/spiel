extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	var team=g.team
	var s=g.state
	var start=Vector2(-1.35,-2.49)
	var goal=start+Vector2.RIGHT*.62
	assert(g.city.allowed(start) and g.city.allowed(goal))
	var r=Rect2(goal-Vector2(.14,.14),Vector2(.28,.28))
	for fps in [30,60,120]:
		var dt=1./fps
		s.open=true
		s.winter.lift=[[1,3,0.,1]]
		s.care=1
		s.duty[3]=true
		s.care_job=[]
		s.care_path=[]
		for frame in range(fps*2+1):
			var p=Vector2(minf(frame*dt,1.),0.)
			s.care_pos=p
			s.winter.porter=p+Vector2(1.71,-7.93)
			team.update_care(s,dt)
			team.update_lift(s,dt)
			for actor in [team.jule,team.runner]:
				assert(actor.transform.is_finite())
				if frame==fps:
					assert(actor.motion>.5 and absf(actor.rotation.y-PI/2.)<.01)
				if frame==fps*2: assert(actor.motion==0.)
			assert(team.delivery.visible)
		for i in [0,1]:
			var a=team.staff[i]
			a.position=Vector3(start.x,0,start.y)
			team.plans[i]={}
			g.city.extra_bounds.append(r)
			for f in fps: team.follow(a,i,goal,dt,1.5)
			assert(a.position.x==start.x)
			g.city.extra_bounds.erase(r)
			for f in fps*2:
				var previous=a.position
				team.follow(a,i,goal,dt,1.5)
				var moved=Vector2(a.position.x-previous.x,a.position.z-previous.z).length()
				a.walk(dt,float(moved>0.))
				assert(moved<=dt*1.501)
				if f>5 and moved>.004: assert(a.motion>0.)
			assert(is_equal_approx(a.position.x,goal.x))
	print("DIENST OK")
	quit()
