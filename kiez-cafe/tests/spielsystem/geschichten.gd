extends SceneTree
# Three chapters for each regular: when they open, what an answer costs and brings.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var T=g.biz.M.Stories
	assert(T.LIST.size()==T.Regulars.NAMES.size() and T.waiting(s).is_empty())
	assert(g.role_for_order(T.ORDER+23)==1 and g.biz.action(s,T.ORDER,1)=="Gerade gibt es nichts zu entscheiden")
	var good=0
	for guest in 12:
		assert(T.LIST[guest].size()==3)
		for chapter in 3:
			var tale=T.LIST[guest][chapter]
			assert(tale.size()==4 and tale[1].length()<=112,tale[0]+str(tale[1].length()))
			for k in 2:
				var gain=tale[2+k][3]
				# No answer is a mere loss.
				assert(gain.size()==4 and gain[1]>0 and gain[2]<=4)
				good+=1
	assert(good==72)
	s.day=5
	s.money=500
	s.loyalty={3:[4,3]}
	assert(T.waiting(s)==[3] and T.open(s,3)==0)
	var xp=s.xp_credit
	assert("35 €" in g.biz.action(s,T.ORDER+6,1))
	assert(s.money==500-10+35 and s.xp_credit==xp+20 and s.stories[3][0]==1)
	# The next chapter needs more stamps and another day.
	s.loyalty={3:[9,7]}
	assert(T.waiting(s).is_empty())
	s.day=6
	assert(T.open(s,3)==1)
	s.money=5
	assert("nötig" in g.biz.action(s,T.ORDER+7,1) and s.stories[3][0]==1)
	s.money=100
	g.biz.action(s,T.ORDER+7,1)
	assert(s.money==60 and s.buzz==[8,.88])
	s.loyalty={3:[20,12]}
	s.day=7
	s.money=100
	g.biz.action(s,T.ORDER+7,1)
	s.day=8
	assert(T.told(s,3)[0]==3 and T.open(s,3)==-1 and T.waiting(s).is_empty())
	# The phone reports it, the page shows every state.
	s.loyalty={0:[4,3],1:[9,7],2:[20,12]}
	assert(g.screens.phone.messages(g).filter(func(m): return m[0].begins_with("erzählt")).size()==3)
	for guest in [0,3,5]:
		g.screens.inspect_guest(guest)
		await process_frame
	# An old save without stories starts with the first chapter.
	s.erase("stories")
	assert(T.open(s,0)==0)
	g.biz.M.init(s)
	assert(s.stories=={})
	print("GESCHICHTEN OK")
	quit()
