extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.lesson.active=false
	var s=g.state
	var data=g.biz.District
	var first=data.demand(s)
	assert(data.appeal(s)==0)
	# Every project makes the café more attractive, and the list adds up.
	s.district=1
	assert(data.factors(s)[0][1]==4 and data.appeal(s)==4 and data.demand(s)<first)
	s.crumbs=[[Vector2.ZERO,0],[Vector2.ONE,0]]
	assert(data.factors(s)[4][1]==-6 and data.demand(s)>first)
	s.crumbs=[]
	s.open=true
	for i in 4: s.tables[i]=s.time
	assert(data.bottleneck(s)[0]=="Alle Plätze belegt" and data.demand(s)>1.3)
	s.tables[0]=-1.
	assert(data.bottleneck(s)[0]=="Nur noch ein Platz frei")
	g.menu("viertel")
	assert(g.screens.district.selected==9)
	var before=g.screens.key()
	s.tables[1]=-1.
	assert(g.screens.key()!=before)
	for k in 10:
		g.screens.district.pick(g.screens,k)
		assert(g.panel.get_child_count()>10)
	print("REICHWEITE OK")
	quit()
