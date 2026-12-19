extends SceneTree
func _initialize(): run.call_deferred()

func travel(g,velocity,frames):
	for i in frames:
		g.Jump.move_axis(g,velocity/60.)
		g.jump_step(1./60.)

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin_base(g)
	g._process(.01)
	g.pos=Vector2(0,-2.4)
	g.jump_speed=g.Jump.TAKEOFF
	travel(g,Vector2(0,5),48)
	assert(g.pos.y<=-1.67 and g.jump_height==0)
	g.pos=Vector2(6.6,-.8)
	assert(g.city.allowed(g.pos))
	assert(g.city.wing.stairs.visible)
	g.jump_speed=g.Jump.TAKEOFF
	travel(g,Vector2(0,5),46)
	assert(g.pos.y>2. and g.jump_height==0)
	g.pos=Vector2(114.22,0)
	travel(g,Vector2(-3,0),15)
	assert(g.pos.x>113.7)
	g.jump_speed=g.Jump.TAKEOFF
	travel(g,Vector2(-3,0),29)
	assert(g.pos.x<13.4 and g.jump_height>1.)
	travel(g,Vector2.ZERO,60)
	assert(g.jump_height==0 and g.city.allowed(g.pos))
	g.pos=Vector2(2.,7.23)
	g.jump_speed=g.Jump.TAKEOFF
	travel(g,Vector2(5,0),46)
	assert(g.pos.x>4. and g.jump_height==0)
	var centre=g.guests.TABLES[0]
	g.pos=centre+Vector2(1.63,0)
	g.jump_speed=g.Jump.TAKEOFF
	travel(g,Vector2(-5,0),43)
	travel(g,Vector2.ZERO,24)
	assert(g.pos.x<centre.x-.85 and g.jump_height==0)
	print("SPRUNG OK")
	g.queue_free()
	quit()
