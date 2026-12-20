extends SceneTree
const Rule=preload("res://spielsystem/tischruhe.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g._process(.01)
	var s=g.state
	var table=g.guests.TABLES[0]
	g.pos=table
	g.jump_height=g.city.support(table)
	g.jump_speed=0.
	assert(g.jump_height>.75 and is_finite(g.jump_height))
	s.time=15.
	Rule.check(g,s)
	assert(s.complaints==0)
	s.visits[0]=[10.,0,1]
	s.tables[0]=10.
	Rule.check(g,s)
	assert(s.complaints==0)
	s.time=21.
	g.jump_speed=-1.
	Rule.check(g,s)
	assert(s.complaints==0)
	g.jump_speed=0.
	g.online=true
	g.poses={2:[table,0.,g.jump_height]}
	Rule.check(g,s)
	Rule.check(g,s)
	assert(s.complaints==1 and s.ratings==1 and s.stars_total==1)
	g.online=false
	g.save()
	g.start(false)
	s=g.state
	g.online=true
	g.poses={2:[table,0.,g.city.support(table)]}
	Rule.check(g,s)
	assert(s.complaints==1)
	s.time=44.
	Rule.check(g,s)
	assert(s.complaints==1)
	s.visits[1]=[35.,0,1]
	s.tables[0]=35.
	Rule.check(g,s)
	assert(s.complaints==2)
	print("TISCHRUHE OK")
	quit()
