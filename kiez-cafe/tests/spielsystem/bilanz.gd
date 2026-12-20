extends SceneTree
const W=preload("res://spielsystem/winter.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	preload("testprofil.gd").attach(g)
	g.start(false)
	var s=g.state
	var initial=5000
	s.money=initial
	s.open=true
	W.admin(s)
	for day in 30:
		var start_money=s.money
		for sec in 720:
			s.time+=1.
			W.advance(s)
			assert(s.pantry.min()>=0 and s.winter.stock.min()>=0)
		var sold=s.winter.sold
		g.Service.close(s)
		var r=s.receipt
		var net=r[1]-r[2]-r[3]+r[4]
		assert(net==s.money-start_money,str([day,net,s.money-start_money,r]))
		g.Service.close(s)
		assert(s.money==start_money+net)
		s.open=false
		s.minute=1200.
		g.order(11)
		g.start(false)
		s=g.state
		assert(s.winter.sold==sold and s.day==day+2)
	assert(s.winter.sold>1000)
	print("BILANZ OK 30 Tage · ",s.winter.sold," Verkäufe · ",s.money-initial," € Ergebnis")
	quit()
