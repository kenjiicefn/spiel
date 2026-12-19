extends SceneTree
func _initialize():
	run.call_deferred()

func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.shot=true
	g.start(false)
	g.menu("desktop")
	assert(g.screens.icons.size()==12)
	for app in g.screens.APPS: g.menu(app[0])
	g.resume()
	g.destination=3
	g.pos=g.guide.GOALS[3]
	g.guide.step(.1)
	g.pos=Vector2(0,4)
	g.guide.step(.1)
	assert(g.destination==-1 and !g.guide.visible)
	g.state.arrive=0
	g._process(.01)
	assert(g.city.register.text==g.city.tabs[0].text and "ESPRESSO" in g.city.tabs[0].text)
	print("BUERO OK")
	g.queue_free()
	quit()
