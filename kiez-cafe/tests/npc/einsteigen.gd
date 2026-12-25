extends SceneTree
# Guests get out of a car or the bus and back in without a jump, at every
# frame rate. The door is open whenever somebody passes it.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g.Service.admin(g)
	g._process(.02)
	await process_frame
	var s=g.state
	var guests=g.guests
	var transit=g.city.transit
	for fps in [30,60,120]:
		for bay in [0,1,2,3,-1]:
			var spot=transit.SPOTS[bay] if bay>=0 else 8.4
			for way in ["out","home"]:
				s.minute=600.
				s.open=true
				s.coming.clear()
				s.travel.clear()
				for i in 12: s.visits[i]=[]
				var who=posmod(s.sold+s.lost+6,12)
				var a=g.people[who]
				guests.chase.clear()
				# A stop of the bus is 11.35 s into its timetable.
				if bay<0: s.time=ceilf(s.time/60.)*60.+(11.35 if way=="out" else 12.2)-1.
				var stop=s.time+1.
				if way=="out": s.travel[who]=[Vector2(spot,9.88 if bay>=0 else 10.22),stop,bay]
				else:
					# Took the order away, reaches the kerb in one second.
					s.travel[who]=[Vector2(spot,9.88 if bay>=0 else 10.22),s.time-60.,bay]
					s.visits[who]=[s.time+1.-6.-maxf(2.,(absf(spot+2.2)+2.)/1.35),-1,1]
				if bay>=0: s.parking_until[bay]=stop+64. if way=="out" else s.time+20.
				var old=null
				var travelled=0.
				var doors=0.
				var last_visible=null
				for f in fps*6:
					s.time+=1./fps
					var pose=guests.stance(s,who,s.time) if way=="home" else guests.alight(s,s.travel[who])
					guests.places.erase(who)
					if pose.size()>5: guests.places[who]=pose[5]
					a.visible=pose.size()<5 or !pose[4]
					a.position=Vector3(pose[0].x,0,pose[0].y)
					a.rotation.y=pose[1]
					a.sit(pose[3])
					a.walk(1./fps,pose[2])
					a.interact(s,who,guests)
					transit.step(g,1./fps)
					if !a.visible:
						if old!=null: last_visible=old[0]
						old=null
						continue
					var open=guests.car_door(s,bay) if bay>=0 else 1.
					doors=maxf(doors,open)
					var size=a.scale.y/a.full.y
					assert(size>.87 and size<1.001)
					if old!=null and s.time-stop>-.98:
						var step=old[0].distance_to(a.position)
						assert(step<2.6/fps+.03 or a.seated>.9,str([fps,bay,way,f,step,pose]))
						assert(absf(angle_difference(old[1],a.rotation.y))<7.2/fps+.01,str([fps,bay,way,f]))
						travelled+=step
					# Through the side of the car only while its door stands open.
					if bay>=0 and a.seated>.05 and a.seated<.95: assert(open>.95,str([fps,bay,way,open]))
					old=[a.position,a.rotation.y]
				assert(travelled>.6,str([fps,bay,way,travelled]))
				if way=="out":
					assert(old!=null and absf(old[0].y-a.position.y)<.01 and a.position.y<.02 and a.seated==0. and a.scale.is_equal_approx(a.full),str([bay,a.position]))
					assert(g.city.allowed(Vector2(a.position.x,a.position.z)),str([bay,a.position]))
				elif bay<0: assert(old==null and last_visible.z>10.7,str(last_visible))
				else: assert(a.seated==1. and guests.car_door(s,bay)<.01)
				if bay>=0: assert(doors>.99)
	# The car waits for a guest who queues or stays longer than planned.
	s.travel={int(s.sold+s.lost)%12:[Vector2(-3.1,9.88),s.time-70.,0]}
	s.parking_until[0]=s.time+5.5
	g.biz.District.hold(s)
	assert(s.parking_until[0]>=s.time+6.)
	# Everybody drives with somebody at the wheel.
	for car in transit.vehicles: assert(car.get_node("Fahrer").visible and car.has_node("Tuer"))
	print("EINSTEIGEN OK")
	quit()
