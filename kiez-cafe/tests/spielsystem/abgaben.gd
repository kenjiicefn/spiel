extends SceneTree
# Weekly tax, insurance premium and milestones.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	var s=g.state
	var D=g.biz.M.Duties
	var A=g.biz.M.Awards
	s.day=6
	s.settled=5
	s.tax_base=450
	s.insured=1
	s.sales=0
	s.expenses=0
	s.payroll=0
	s.ledger=[0,0,0,0]
	var cash=s.money
	g.biz.M.close(s)
	var fees=s.statement[9]
	assert(s.duties==[0,4] and s.money==cash-fees-4 and s.expenses==fees+4 and s.tax_base==450-fees-4)
	s.day=7
	s.insured=0
	s.tax_base=450
	s.expenses=0
	cash=s.money
	g.biz.M.close(s)
	fees=s.statement[9]
	var levy=floori((450-fees-100)*.1)
	assert(levy>0 and s.duties==[levy,0] and s.money==cash-fees-levy and s.expenses==fees+levy and s.tax_base==0)
	# Closing twice charges once, a loss is never taxed.
	cash=s.money
	g.biz.M.close(s)
	assert(s.money==cash)
	s.tax_base=-300
	assert(D.tax(s)==0 and D.due_day(s)==7)
	# Old progress is recorded silently, new progress once with experience.
	s.erase("awards")
	s.sold=120
	s.day=2
	var xp=s.xp_credit
	A.step(g,s)
	assert(s.awards.has(0) and s.awards.has(1) and s.xp_credit==xp)
	s.sold=1000
	s.time=100.
	s.award_check=0.
	A.step(g,s)
	assert(s.awards.has(2) and s.xp_credit==xp+A.XP)
	s.time=200.
	A.step(g,s)
	assert(s.xp_credit==xp+A.XP)
	print("ABGABEN OK")
	quit()
