extends SceneTree
# Rules of the gaming corner: parts, room, rounds, followers, sponsors and lost sleep.
const H=preload("res://spielsystem/zuhause.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	var s=g.state
	# Saves from before know nothing about it and lose nothing.
	s.home.erase("zock")
	var plain=H.rested(s)
	assert(!H.can_play(s) and H.sponsors(s)==0)
	g.order(H.ORDER+110,1)
	assert(H.corner(s).parts==[0,0,0,0,0] and H.corner(s).tone==0 and H.rested(s)==plain)
	assert(H.PLAY.parts==[0,0,0,0,0] and H.PLAY.tone==4)
	s.money=100
	assert(g.order(H.ORDER+H.ROUND+50,1)=="Hier fehlt noch etwas zum Zocken" and H.corner(s).best==0)
	g.order(H.ORDER+104,1)
	assert(s.money==40 and H.part(s,0)==1)
	assert(H.refusal_part(s,0)=="610 € fehlen")
	# The cellar has room for two grades, the big homes for all four.
	s.money=1000000
	for n in 5:
		for k in 5: g.order(H.ORDER+104+k,1)
	assert(H.parts(s)==[2,2,2,2,2] and H.refusal_part(s,1)=="Erst umziehen" and H.can_play(s))
	s.home.at=4
	s.home.owned=31
	var before=s.money
	for n in 5:
		for k in 5: g.order(H.ORDER+104+k,1)
	var sum=0
	for row in H.PRICE: sum+=row[2]+row[3]
	assert(H.parts(s)==[4,4,4,4,4] and before-s.money==sum and H.refusal_part(s,3)=="Beste Stufe")
	s.home.at=0
	assert(H.parts(s)==[2,2,2,2,2] and H.corner(s).parts==[4,4,4,4,4])
	s.home.at=4
	# Three rounds help, every further one costs sleep and brings nobody.
	plain=H.rested(s)
	assert("Rekord" in g.order(H.ORDER+H.ROUND+120,2))
	var z=H.corner(s)
	assert(z.best==1200 and z.fans==100 and z.rounds==1 and H.rested(s)==plain+8)
	g.order(H.ORDER+H.ROUND+60,1)
	g.order(H.ORDER+H.ROUND+60,1)
	assert(z.best==1200 and z.fans==200 and H.rested(s)==plain+8)
	assert("Zu lange" in g.order(H.ORDER+H.ROUND+60,1) and z.fans==200 and H.rested(s)==plain+2)
	# Sponsors pay every morning, a day without a stream costs followers.
	z.fans=1000
	s.minute=1200.
	s.open=false
	H.night(g,s)
	assert(z.rounds==0 and z.fans==1000)
	before=s.money
	H.night(g,s)
	assert(s.money==before+50-H.costs(s) and z.fans==960)
	z.fans=10000000
	assert(H.sponsors(s)==600)
	# Team members may play, only the purse buys.
	assert(g.role_for_order(H.ORDER+H.ROUND)==0 and g.role_for_order(H.LAST-1)==0 and g.role_for_order(H.ORDER+104)==1 and g.role_for_order(H.ORDER+112)==1)
	print("ZOCKEN OK")
	quit()
