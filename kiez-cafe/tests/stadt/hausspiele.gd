extends SceneTree
# Dart, pinball and pool: a simple player gets through each game, nothing leaves its
# table, and the result reaches the rules.
const H=preload("res://spielsystem/zuhause.gd")
const Dart=preload("res://stadt/dartspiel.gd")
func _initialize(): run.call_deferred()
func key(g,code,down=true):
	var e=InputEventKey.new()
	e.keycode=code
	e.pressed=down
	g._input(e)
func player(t,k):
	if k==0:
		t.target=Vector2(0,.116)
		if t.flying==null and t.wait<=0.:
			if t.held<0.: t.button("fire",true)
			elif t.held>1.: t.button("fire",false)
	elif k==1:
		if t.waiting:
			if t.held<0.: t.button("fire",true)
			elif t.held>.6: t.button("fire",false)
		else:
			for i in 2:
				var way=(t.ball.x-t.PLAN.pivots[i][0])*(1. if i==0 else -1.)
				var near=absf(t.ball.y-t.PLAN.pivots[i][1]-.01)<.05 and way>.03 and way<.11
				if near!=t.up[i]: t.button(["left","right"][i],near)
	elif !t.rolling:
		if t.held<0.:
			for n in range(1,16):
				if !t.gone[n]: t.turn=(t.spot[n]-t.spot[0]).angle()
			t.button("fire",true)
		elif t.held>1.: t.button("fire",false)
func run():
	# The board counts like a real one.
	for e in [[0,0,50],[.02,0,25],[0,.05,20],[0,.116,60],[0,.207,40],[.05,0,6],[0,-.05,3],[-.05,0,11],[.207,0,12],[0,.23,0]]:
		assert(Dart.points(Vector2(e[0],e[1]))[0]==e[2],str(e))
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.menu("")
	g.state.minute=1230.
	g.state.open=false
	for k in 3:
		g.state.home={"at":k,"owned":31,"items":[1,1,1,1,1,1,1,1],"extra":33554431,"done":0,"form":70,"bed":false,"story":3}
		H.init(g.state)
		g.home.enter_home()
		g._process(.05)
		# From the sign at the furniture into the game.
		var goal=g.home.goals.filter(func(e): return e[4]==g.home.PLAYS[k])[0]
		g.home.aim=g.home.goals.find(goal)
		g.home.use()
		assert(g.home.sitting and g.home.table!=null)
		var t=g.home.table
		var from=g.pos
		g._process(.05)
		key(g,KEY_TAB)
		assert(g.page=="" and t.mode=="title")
		key(g,KEY_E)
		key(g,KEY_E,false)
		assert(t.mode=="run" and t.score==0)
		t.dice.seed=7+k
		# The balls were racked with a draw of their own.
		if k==2:
			t.rack()
			t.place()
		var time=0.
		while t.mode=="run" and time<240.:
			player(t,k)
			t.play(1./60.)
			time+=1./60.
			if k==1: assert(absf(t.ball.x)<.3 and t.ball.y>-.62 and t.ball.y<.66 and t.ball.is_finite())
			if k==2:
				for n in 16: assert(t.gone[n] or (absf(t.spot[n].x)<1.09 and absf(t.spot[n].y)<.58))
		print("Spiel ",k,"   ",t.score," Punkte in ",int(time)," s")
		assert(t.score>0)
		t.score=[200,20000,7][k]
		t.mode="run"
		t.finish()
		g.home.match_no=k
		g.send(H.match_order(k,t.score))
		assert(H.sport(g.state).best[k]==[200,20000,7][k])
		# A second round, then up again at the same place.
		key(g,KEY_E)
		assert(t.mode=="run" and t.score==0)
		key(g,KEY_ESCAPE)
		assert(!g.home.sitting and g.home.table==null and g.pos==from)
		g._process(.05)
		assert(g.home.toys.size()==5)
	# Without a flip the ball is lost soon and never gets stuck.
	g.state.home.at=1
	var f=preload("res://stadt/flipperspiel.gd").new()
	root.add_child(f)
	for r in 12:
		f.begin()
		f.dice.seed=r
		var time=0.
		while f.mode=="run" and time<400.:
			if f.waiting: f.let_go(.5+r*.04)
			f.play(1./30.)
			time+=1./30.
		assert(f.mode=="over","round %d"%r)
	print("HAUSSPIELE OK")
	quit()
