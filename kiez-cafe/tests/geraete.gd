extends SceneTree
func _initialize():
	run.call_deferred()

func interact(g):
	var key=InputEventKey.new()
	key.keycode=KEY_E
	key.pressed=true
	g._input(key)

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.state.oven=true
	g.pos=Vector2(3.88,-3)
	g.yaw=0.
	g._process(.01)
	assert(g.target==28)
	interact(g)
	g._process(1.)
	g._process(.01)
	assert(g.team.tools3d.lid.rotation.x>-.2 and g.team.tools3d.bread.visible)
	g._process(4.)
	g._process(.01)
	assert(g.state.stock[3]==1 and g.team.tools3d.green.visible)
	g.pos=Vector2(4.4,-6.8)
	g.yaw=-PI/2
	g._process(.01)
	assert(g.target==29)
	interact(g)
	g._process(.01)
	assert(g.build.active and g.team.tools3d.handheld.visible)
	g.build.finish(g)
	g._process(.01)
	assert(g.team.tools3d.scanner.visible and !g.team.tools3d.handheld.visible)
	print("GERAETE OK")
	g.queue_free()
	quit()
