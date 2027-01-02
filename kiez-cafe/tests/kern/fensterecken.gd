extends SceneTree
# Players, their co-op avatars and guests never pass the front windows, neither
# at the corners nor at the door jambs, at 30, 60 and 120 frames per second.
const DOOR=.78
func _initialize(): run.call_deferred()
# Point where a step passes the plane of the front windows, or INF.
func crossing(a,b):
	if (a.y-6.)*(b.y-6.)>0. or a.y==b.y: return INF
	return lerpf(a.x,b.x,(6.-a.y)/(b.y-a.y))
func crossed(a,b,limit=DOOR):
	var x=crossing(a,b)
	return is_finite(x) and absf(x)>limit and x> -12. and x<12.
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	g._process(.02)
	# Shared doors register one frame later.
	await process_frame
	seed(14)
	var steps=0
	for admin in [false,true]:
		if admin:
			g.Service.admin(g)
			g.state.open=true
			g.state.minute=600.
			for i in 10: g._process(.05)
		# Run and jump into the glass from both sides, sliding along it.
		for fps in [30,60,120]:
			for corner in [-5.4,-3.,-.9,.9,3.,5.4,11.4]:
				for side in [-1,1]:
					var start=Vector2(corner,6.+side*.6)
					if !g.city.allowed(start): continue
					for angle in 9:
						g.pos=start
						g.jump_height=0.
						g.jump_speed=6.3 if angle%2 else 0.
						g.support_height=0.
						var way=Vector2(sin((angle-4)*.35),-side*cos((angle-4)*.35))*4.6
						for f in int(fps*.7):
							var old=g.pos
							g.move_frame(way/fps,1./fps)
							assert(!crossed(old,g.pos),str([admin,fps,corner,side,angle,old,g.pos]))
							assert(g.city.allowed(g.pos,g.jump_height),str([admin,fps,corner,side,angle,g.pos]))
							steps+=1
	# Opposing traffic: one avatar walks in while the other one walks out, with
	# movement packets every 50 ms and lost packets in between.
	var peer=ENetMultiplayerPeer.new()
	# Below the range the system hands out on its own.
	assert(peer.create_server(27871,3)==OK)
	g.multiplayer.multiplayer_peer=peer
	g.online=true
	g.host=true
	var ways=[[Vector2(2.4,7.2),Vector2(.4,6.5),Vector2(.4,5.3),Vector2(2.4,4.9)],
		[Vector2(-2.4,4.9),Vector2(-.4,5.3),Vector2(-.4,6.5),Vector2(-2.4,7.2)]]
	for fps in [30,60,120]:
		var walked=[0.,0.]
		g.poses={}
		for k in 2:
			if g.remote.has(k+2): g.remote[k+2].free()
			g.remote.erase(k+2)
		for k in 2: g.poses[k+2]=[ways[k][0],0.,0.]
		g._process(1./fps)
		var last=[ways[0][0],ways[1][0]]
		var sent=0.
		for f in fps*3:
			sent+=1./fps
			var send=sent>=.05
			if send: sent=0.
			for k in 2:
				walked[k]+=4.2/fps
				if !send or randf()<.35: continue
				var rest=walked[k]
				var p=ways[k][0]
				for i in range(1,4):
					var leg=ways[k][i-1].distance_to(ways[k][i])
					p=ways[k][i-1].lerp(ways[k][i],clampf(rest/leg,0.,1.))
					rest-=leg
					if rest<=0.: break
				g.poses[k+2]=[p,0.,0.]
			g._process(1./fps)
			for k in 2:
				var a=g.remote[k+2]
				var at=Vector2(a.position.x,a.position.z)
				assert(!crossed(last[k],at),str([fps,k,last[k],at]))
				last[k]=at
		for k in 2: assert(last[k].distance_to(ways[k][3])<.4,str([fps,k,last[k]]))
	# Every packet on the way is lost: the avatar still walks through the door.
	var caught=0
	for fps in [30,60,120]:
		for side in [-1,1]:
			for x in [-2.,-1.3,1.3,2.]:
				# Nobody can stand where the furniture is.
				if !g.city.allowed(Vector2(x,6.+side*.85)): continue
				caught+=1
				if g.remote.has(2): g.remote[2].free()
				g.remote.erase(2)
				g.poses={2:[Vector2(-.45 if x<0. else .45,6.-side*.72),0.,0.]}
				g._process(1./fps)
				var old=Vector2(g.remote[2].position.x,g.remote[2].position.z)
				g.poses[2]=[Vector2(x,6.+side*.85),0.,0.]
				for f in fps:
					g._process(1./fps)
					var at=Vector2(g.remote[2].position.x,g.remote[2].position.z)
					assert(!crossed(old,at),str([fps,side,x,old,at]))
					assert(old.distance_to(at)<1.,str(["jump",fps,side,x,old,at]))
					old=at
				assert(old.distance_to(g.poses[2][0])<.1,str([fps,side,x,old]))
	assert(caught>=12,str(caught))
	# Something stands in the straight way to the door: the jump past it must not
	# lead through the glass either.
	for way in [[Vector2(-2.125,4.955),Vector2(-.4,6.34)],[Vector2(-.478,5.284),Vector2(-1.306,6.817)],[Vector2(2.1,5.2),Vector2(.4,6.5)],[Vector2(2.,6.9),Vector2(1.9,5.)]]:
		for fps in [30,60]:
			if g.remote.has(2): g.remote[2].free()
			g.remote.erase(2)
			g.poses={2:[way[0],0.,0.]}
			g._process(1./fps)
			var block=Rect2(way[0].lerp(Vector2(0,5.25 if way[0].y<6. else 6.75),.3)-Vector2(.1,.1),Vector2(.2,.2))
			g.city.extra_bounds.append(block)
			g.poses[2]=[way[1],0.,0.]
			var old=way[0]
			for f in fps:
				g._process(1./fps)
				var at=Vector2(g.remote[2].position.x,g.remote[2].position.z)
				assert(!crossed(old,at),str(["blocked",fps,old,at]))
				old=at
			g.city.extra_bounds.erase(block)
			assert(old.distance_to(way[1])<.1,str(["blocked",fps,old]))
	g.poses.erase(2)
	g.poses.erase(3)
	g.online=false
	peer.close()
	g.multiplayer.multiplayer_peer=OfflineMultiplayerPeer.new()
	# Guests and staff during a busy shift.
	var before={}
	var passed=0
	for f in 2400:
		g._process(1./30.)
		for i in g.people.size():
			var a=g.people[i]
			var at=Vector2(a.position.x,a.position.z)
			if before.has(i) and a.visible and before[i].distance_to(at)<1.:
				assert(!crossed(before[i],at),str([i,before[i],at]))
				if is_finite(crossing(before[i],at)): passed+=1
			before[i]=at
			if !a.visible: before.erase(i)
	assert(passed>4,str(passed))
	print("FENSTERECKEN OK ",steps," Schritte, ",passed," Gäste durch die Tür")
	quit()
