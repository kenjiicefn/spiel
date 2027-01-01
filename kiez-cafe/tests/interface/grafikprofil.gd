extends SceneTree
# The settings page switches between the automatic and a fixed graphics profile.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.menu("options")
	var view=load("res://interface/grafik.gd")
	var saved=ConfigFile.new()
	for level in [-1,1,-1,3]:
		view.choose(g.screens,level)
		assert(g.Graphics.automatic(g.options)==(level<0))
		if level>=0: assert(g.Graphics.index(g.options)==level)
		assert(saved.load("user://settings.cfg")==OK and saved.get_value("game","graphics_auto")==(level<0))
	print("GRAFIKPROFIL OK")
	quit()
