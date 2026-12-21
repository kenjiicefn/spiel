extends SceneTree

func _initialize(): run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	s.open=true
	s.sold=0
	s.lost=0
	s.arrive=s.time-4.
	s.requested=0
	s.parallel_item=2
	s.kiosk_tail=[3,1]
	g.Lounge.update(g)
	var addresses=[]
	for i in 4:
		var row=g.Lounge.receipt(g,i)
		assert(!addresses.has(row.station))
		addresses.append(row.station)
		assert(row.number==str(101+i))
		assert(row.items=="1× "+g.FOOD[[0,2,3,1][i]])
	assert(addresses==["T1A","T2A","T1B","T2B"])
	s.stock[0]=1
	s.arrive=s.time
	for phase in 3:
		s.time=s.arrive+(phase+.5)*g.Lounge.Timing.STEP
		assert(g.Lounge.receipt(g,0).phase==phase)
		assert(g.biz.sell(s,true,true,true)=="Kartenzahlung läuft")
		assert(s.sold==0 and s.stock[0]==1)
	s.time=s.arrive+g.Lounge.Timing.SALE-.01
	assert(g.Lounge.receipt(g,0).phase==3)
	assert(g.biz.sell(s,false)=="Kartenzahlung läuft")
	for i in 25:
		g.Lounge.archive(g,i,"Ausgegeben")
	assert(s.terminal_log.size()==24 and s.terminal_log.front().amount==24)
	var snapshot=bytes_to_var(var_to_bytes(s))
	assert(snapshot.terminal_log==s.terminal_log)
	print("KIOSK OK")
	quit()
