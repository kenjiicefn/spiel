extends SceneTree
# Rules around dart, pinball and pool at home: where, records, stakes, rest.
const H=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	s.home.erase("sport")
	s.home.at=0
	s.home.owned=31
	s.minute=1230.
	assert(H.sport(s).best==[0,0,0])
	# Without the board nobody can play.
	assert("Passt nur" in g.order(H.match_order(0,100),1) and H.sport(s).best[0]==0)
	s.home.extra=1<<H.extra_of(0)
	s.money=100
	var calm=H.rested(s)
	assert(g.order(H.match_order(0,60),2)=="Neuer Rekord" and s.money==100)
	assert(H.did(s,4) and H.rested(s)==calm+2+H.worth(s,4))
	assert(g.order(H.match_order(0,50),1)=="Schöne Runde" and H.sport(s).best[0]==60)
	# Two people beaten at once, both stakes, and never again.
	assert("Paket-Paul" in g.order(H.match_order(0,200),1) and s.money==170)
	assert(g.order(H.match_order(0,210),1)=="Neuer Rekord" and s.money==170)
	g.order(H.match_order(0,540),1)
	assert(s.money==290 and H.sport(s).best[0]==540)
	# The other games live in other homes and keep their own numbers.
	s.home.at=1
	s.home.extra|=1<<H.extra_of(1)
	g.order(H.match_order(1,123450),1)
	s.home.at=2
	s.home.extra|=1<<H.extra_of(2)
	g.order(H.match_order(2,15),1)
	assert(H.sport(s).best==[540,123450,15])
	g.order(H.match_order(1,99999999),1)
	assert(H.match_order(1,99999999)<H.LAST and H.match_order(2,999999)<H.ORDER+H.SPORT[1][0])
	for k in 3:
		for e in H.GAMES[k][2]: assert(e[1]>0 and e[2]>0 and e[1]/H.GAMES[k][1]<H.SPORT[k][1])
	s.open=false
	H.night(g,s)
	assert(H.sport(s).today==0 and H.sport(s).best[0]==540)
	print("HAUSSPIELE REGELN OK")
	quit()
