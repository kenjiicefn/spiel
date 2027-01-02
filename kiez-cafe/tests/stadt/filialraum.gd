extends SceneTree
# The six branch rooms: reachable ground, seats and jobs, the trip there and
# back, and what a visit changes.
const Human=preload("res://npc/person.gd")
func _initialize(): run.call_deferred()
func flood(r,p,start):
	var step=.12
	var seen={}
	var open=[Vector2i((start/step).round())]
	seen[open[0]]=true
	while !open.is_empty():
		var c=open.pop_back()
		for d in [Vector2i.LEFT,Vector2i.RIGHT,Vector2i.UP,Vector2i.DOWN]:
			var n=c+d
			if seen.has(n) or !r.clear(r.middle(p)+Vector2(n)*step): continue
			seen[n]=true
			open.append(n)
	return seen.keys().map(func(c): return Vector2(c)*step)
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var N=load("res://spielsystem/netz.gd")
	var s=g.state
	var r=g.branches
	var cafe=g.pos
	r.travel(0)
	assert(g.pos==cafe,"no shop, no trip")
	s.minute=780.
	for p in 6:
		s.net.places[p]=N.open_place(s,1)
		s.net.places[p].merge({"kind":2 if p==3 else 1,"ready":0,"rep":70,"partner":2 if p==3 else -1,"lead":-1 if p==3 else p,"staff":2},true)
		r.travel(p)
		assert(r.which(g.pos)==p and r.clear(g.pos),str(p))
		g._process(.05)
		assert(r.at==p and is_instance_valid(r.room))
		if p==1:
			# Clock and departure board follow the time of the game.
			s.minute=615.
			r.station()
			assert(r.board[0].text=="10:21" and r.board[3].text=="10:30")
			assert(is_equal_approx(r.hands[1].rotation.z,-TAU/4.))
		# Every window looks out on a street, a park or the city. The cellar has none.
		var outside=r.room.find_child("Ausblick",true,false)
		assert((outside!=null)==(p!=5),"view %d"%p)
		if outside:
			assert(r.view.get_shader_parameter("night")<.5)
			s.evening=true
			g.city._process(0.)
			r.look_out()
			assert(r.view.get_shader_parameter("night")>.6)
			s.evening=false
			r.look_out()
		assert(r.crew.all(func(a): return a.apron),"staff without apron %d"%p)
		# Nobody meets a double while twelve faces are enough.
		var seen=(r.guests+([r.visitor] if r.visitor else [])).map(func(a): return a.get_meta("atelier"))
		for a in seen: assert(seen.count(a)<=ceili(seen.size()/12.),"%d double %s"%[p,a])
		assert(g.Ausbau.world(g.pos)==Vector3(g.pos.x,0,g.pos.y))
		var ground=flood(r,p,Vector2(0,r.doorstep(p)))
		assert(ground.size()>600,"%d only %d"%[p,ground.size()])
		for e in r.plan.spots+[[0,r.plan.size[1]/2.],[r.plan.lead[0],r.plan.lead[1]]]:
			var near=ground.map(func(c): return c.distance_to(Vector2(e[0],e[1]))).min()
			assert(near<1.6,"%d %s %.2f"%[p,e,near])
		# Guests on their way do not walk through furniture.
		for k in 200:
			var pose=r.stroll(r.plan.way,k*.25)
			if pose[2]: assert(ground.any(func(c): return c.distance_to(pose[0])<.45),"%d way %s"%[p,pose[0]])
		assert(r.plan.lamps.size()<=8 and r.guests.size()<=r.plan.seats.size()+r.plan.stand.size())
		# Teammates help where they stand, and only there.
		assert(r.may_help(N.HELP+p*4+1,g.pos) and !r.may_help(N.HELP+((p+1)%6)*4,g.pos) and !r.may_help(N.HELP+p*4,cafe))
		# A talk opens the page of this shop, with the face that stands there.
		r.aim=4
		r.use()
		assert(g.page=="besuch" and g.panel.visible)
		var title=(N.PARTNERS[2] if p==3 else N.LEADS[p])[0]
		assert(g.panel.find_children("*","Label",true,false).any(func(l): return l.text==title),str(title))
		g.menu("")
		# All three jobs.
		var rep=s.net.places[p].rep
		var wish=N.demand(s,p)
		for k in 3:
			assert(!(g.biz.action(s,N.HELP+p*4+k,7) in ["Heute schon erledigt","Gerade geschlossen"]))
			assert(g.biz.action(s,N.HELP+p*4+k,1)=="Heute schon erledigt")
		if p==3: assert(s.net.places[p].seen==N.quality(s,p) and s.net.places[p].check==s.day,str(s.net.places[p]," ",N.quality(s,p)," ",s.day))
		else: assert(s.net.places[p].rep==rep+3 and N.demand(s,p)>wish,"%d rep %d %d demand %d %d"%[p,rep,s.net.places[p].rep,wish,N.demand(s,p)])
		g._process(.05)
		assert(!r.spots.any(func(mark): return mark.visible))
		r.leave()
		g._process(.05)
		assert(r.at<0 and g.pos==r.home and g.city.allowed(g.pos))
	# The shops next door: closed for beginners, then three offers each.
	var L=load("res://spielsystem/nachbarn.gd")
	for i in L.SHOPS.size():
		var p=6+i
		var credit=s.xp_credit
		s.xp_credit=0
		if L.Progress.rank(s)<L.SHOPS[i][2]: assert(r.refusal(s,p)!="" and L.closed(s,i) in g.biz.action(s,L.ORDER+i*3,1))
		s.xp_credit=maxi(credit,L.Progress.threshold(40))
		g.pos=L.SHOPS[i][3]+Vector2(0,-1. if L.SHOPS[i][3].y>14. else 1.)
		g.yaw=PI if L.SHOPS[i][3].y>14. else 0.
		assert(g.city.allowed(g.pos),"door %d"%i)
		g.target=-1
		r.doors()
		assert(r.door==i and g.target==-14,"door %d"%i)
		r.use()
		assert(r.which(g.pos)==p and r.clear(g.pos))
		g._process(.05)
		var ground=flood(r,p,Vector2(0,r.doorstep(p)))
		assert(ground.size()>500,"%d only %d"%[p,ground.size()])
		for e in r.plan.spots+[[0,r.plan.size[1]/2.]]:
			assert(ground.map(func(c): return c.distance_to(Vector2(e[0],e[1]))).min()<1.6,"%d %s"%[p,e])
		for k in 200:
			var pose=r.stroll(r.plan.way,k*.25)
			if pose[2]: assert(ground.any(func(c): return c.distance_to(pose[0])<.45),"%d way %s"%[p,pose[0]])
		assert(r.chief and r.plan.lamps.size()<=8)
		for k in 3:
			s.money=1000
			var points=L.points(s)
			var tip=g.biz.tip(s)
			assert(L.OFFERS[i][k][0] in g.biz.action(s,L.ORDER+i*3+k,1))
			assert(s.money==1000-L.OFFERS[i][k][1])
			assert(L.points(s)>=points and (i+k>0 or g.biz.tip(s)>tip))
			s.money=1000
			assert(!(L.OFFERS[i][k][0] in g.biz.action(s,L.ORDER+i*3+k,1)) and s.money==1000,"nothing twice")
		s.day+=2
		r.leave()
		g._process(.05)
		assert(r.at<0 and g.city.allowed(g.pos) and get_nodes_in_group("posies").all(func(v): return v.visible==(L.left(s,0)>0)))
	# The film never leaves the screen and starts where it ends, out of sight.
	for k in 300:
		var shot=r.scene(k*.1)
		assert(absf(shot[0].x)<2.9 and shot[0].y>.5 and shot[2]>.4)
		if k: assert(shot[0].distance_to(r.scene(k*.1-.1)[0])<.12,"film jumps %d"%k)
	assert(r.scene(0.)[0].y<.9 and r.scene(29.9)[0].y>4.5)
	await process_frame
	assert(!g.get_children().any(func(n): return str(n.name).begins_with("Filialraum")),"rooms are gone again")
	# Working takes a moment in front of the spot.
	s.day+=1
	r.travel(5)
	var goal=sheet_spot(r,5)
	g.pos=r.middle(5)+goal[0]
	g.yaw=goal[1]
	g._process(.05)
	assert(g.target==-14 and r.aim==0,str(r.aim))
	r.use()
	for k in 60: g._process(.05)
	assert(N.helped(s,5)==1)
	# The product of the house stands in front of the counter, in nobody's way.
	for p in 6:
		if !s.net.places[p].kind: s.net.places[p]=N.open_place(s,1)
		s.net.places[p].ready=0
		s.net.places[p].special=false
		r.travel(p)
		g._process(.05)
		assert(r.product==null)
		var q=Vector2(r.SHOW[p][0],r.SHOW[p][1])
		assert(r.clear(r.middle(p)+q),"free floor %d"%p)
		for e in r.plan.way+r.plan.spots+r.plan.stand: assert(q.distance_to(Vector2(e[0],e[1]))>.6,str([p,e]))
		s.net.places[p].special=true
		g._process(.05)
		assert(r.product!=null and !r.clear(r.middle(p)+q))
		assert(r.clear(r.middle(p)+Vector2(0,r.doorstep(p))))
	# Coats and skirts put on inside take the light of the room, not the sun.
	r.close()
	r.travel(1)
	for i in 3: g._process(.05)
	var worn=0
	for a in r.guests+([r.visitor] if r.visitor else []):
		if !a.garment: continue
		worn+=1
		assert(a.garment.layers==r.LAYER,str(a.garment.layers))
	s.day=22
	g._process(.05)
	for a in r.guests+r.crew:
		for part in a.find_children("*","MeshInstance3D",true,false): assert(part.layers==r.LAYER,str(part.name))
	s.day=8
	assert(worn>0)
	# The colour of the chain hangs in every shop and changes at once.
	for p in 6:
		r.close()
		r.travel(p)
		s.net.look=0
		g._process(.05)
		assert(r.banner==null)
		s.net.look=2
		g._process(.05)
		assert(r.banner!=null and r.banner.mesh.resource_path.ends_with("Kette2.res") and r.banner.layers==r.LAYER)
		var area=r.banner.transform*r.banner.mesh.get_aabb()
		assert(absf(area.get_center().x)<r.plan.size[0]/2. and absf(area.get_center().z)<r.plan.size[1]/2.,str(p,area))
	s.net.look=0
	# A new coffee machine stands exactly once, over the old one.
	for p in 6:
		r.close()
		s.net.places[p].boost=0
		r.travel(p)
		for i in 2: g._process(.05)
		assert(r.brewer==null)
		s.net.places[p].boost=s.day+20
		for i in 3: g._process(.05)
		assert(r.brewer!=null and r.room.get_children().filter(func(n): return n is MeshInstance3D and n.mesh==r.brewer.mesh).size()==1)
		s.net.places[p].boost=0
	# Partners look as happy as they are and show the dish they were allowed to sell.
	var own=s.net.places[2].duplicate(true)
	s.net.places[2].merge({"kind":2,"partner":1,"lead":-1,"special":false,"mood":20},true)
	r.close()
	r.travel(2)
	g._process(.05)
	var sour=r.chief.calm
	assert(r.product==null and sour<.2)
	s.net.places[2].merge({"wish":2,"mood":70},true)
	N.answer(s,2,true)
	g._process(.05)
	assert(r.product!=null and r.chief.calm>.8,str(r.chief.calm))
	s.net.places[2]=own
	r.close()
	s.event={"id":16,"day":s.day,"choice":2,"stage":2}
	r.travel(1)
	g._process(.05)
	assert(r.board[1].text=="FÄLLT AUS" and !r.train.visible)
	s.event={}
	r.travel(5)
	g._process(.05)
	# A sold shop sends everybody home.
	s.net.places[5]=N.empty()
	g._process(.05)
	assert(g.pos==r.home)
	assert(g.role_for_order(N.HELP+5)==0)
	# In a full house 24 guests differ in face or coat, neighbours always in the face.
	for first in 36:
		var faces=[]
		var seen={}
		for k in 24:
			var who=load("res://stadt/filialraum.gd").stranger(12+(first+k*7)%36,faces)
			assert(who>=12 and who<48)
			assert(!seen.has([who%12,who>=24]))
			seen[[who%12,who>=24]]=true
			for j in range(maxi(0,k-5),k): assert(faces[j]%12!=who%12)
	print("FILIALRAUM OK")
	quit()
func sheet_spot(r,p):
	var e=r.sheet(p).get_meta("plan").spots[0]
	var spot=Vector2(e[0],e[1])
	for k in 32:
		var from=spot+Vector2.from_angle(k*TAU/32.)*1.1
		if r.clear(r.middle(p)+from):
			var d=spot-from
			return [from,atan2(-d.x,-d.y)]
	return [spot,0.]
