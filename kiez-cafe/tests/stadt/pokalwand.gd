extends SceneTree
# Awards stand as trophies at home, each on its own place, see stadt/pokalwand.gd.
const W=preload("res://stadt/pokalwand.gd")
const H=preload("res://spielsystem/zuhause.gd")
const A=preload("res://spielsystem/erfolge.gd")
func _initialize(): run.call_deferred()
func count(wall):
	var n=0
	for part in wall.get_children():
		if part is MultiMeshInstance3D: n+=part.multimesh.instance_count
	return n
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	var s=g.state
	H.init(s)
	s.home.story=3
	s.merge({"awards":{}})
	assert(A.table(s).size()<=W.ROW*W.ROWS and W.WORTH.length()==A.table(s).size())
	# Nothing to show on the first day, later the shelf grows with every award.
	s.awards={}
	g.home.enter_home()
	for i in 3: g._process(.05)
	assert(g.home.room.get_node_or_null("Pokalwand")==null)
	s.awards={0:1,5:3}
	for i in 3: g._process(.05)
	assert(count(g.home.room.get_node("Pokalwand"))==2)
	for i in A.table(s).size(): s.awards[i]=1
	for h in 5:
		s.home.at=h
		s.home.owned|=1<<h
		s.home.extra=(1<<25)-1
		s.home.zock.parts=[4,4,4,4,4]
		s.home.items=[3,3,3,3,3,3,3,3]
		g.home.enter_home()
		for i in 3: g._process(.05)
		var room=g.home.room
		var wall=room.get_node("Pokalwand")
		assert(count(wall)==A.table(s).size())
		# It hangs on a free piece of wall, clear of furniture, pictures, doors and windows.
		var area=wall.transform*AABB(Vector3(-.73,-.04,.03),Vector3(1.46,.89,.11))
		var size=g.home.plan.size
		assert(absf(area.get_center().x)<size[0]/2. and absf(area.get_center().z)<size[1]/2.,str(h))
		for e in g.home.plan.glass:
			var half=e[3]/2.
			var turned=absf(sin(e[5]))>.5
			var pane=AABB(Vector3(e[0]-(.2 if turned else half),e[1]-e[4]/2.,e[2]-(half if turned else .2)),Vector3(.4 if turned else e[3],e[4],e[3] if turned else .4))
			assert(!pane.intersects(area),str(["glass",h,e]))
		for m in room.find_children("*","MeshInstance3D",true,false):
			if wall.is_ancestor_of(m) or str(m.name)=="Ausblick" or !m.is_visible_in_tree(): continue
			var to=room.global_transform.affine_inverse()*m.global_transform
			if !(to*m.get_aabb()).intersects(area): continue
			var f=m.mesh.get_faces()
			for i in range(0,f.size(),3):
				var t=AABB(to*f[i],Vector3.ZERO).expand(to*f[i+1]).expand(to*f[i+2])
				assert(!(t.intersects(area) or area.encloses(t)),str([h,m.name,t]))
		# Stepping up to it opens the page.
		var front=g.home.goals.filter(func(e): return e[0]==g.home.AWARDS)
		assert(front.size()==1 and g.home.clear(g.home.spot(h)+Vector2(front[0][1],front[0][2])),str(h))
	g.home.aim=g.home.goals.find(g.home.goals.filter(func(e): return e[0]==g.home.AWARDS)[0])
	g.home.use()
	assert(g.page=="erfolge",g.page)
	print("POKALWAND OK")
	quit()
