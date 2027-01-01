extends SceneTree
# The slower curve of the levels: a save from before keeps its level, a new one
# is left alone, and the last level stays a long way off.
const P=preload("res://ausbau/progress.gd")
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	assert(P.threshold(2)==30 and P.threshold(100)>90000)
	for level in [1,2,7,38,62,99,100]:
		var old=g.state.duplicate(true)
		old.erase("curve")
		old.sold=level*3
		old.xp_credit=0
		old.xp_credit=(level-1)*(30+5*(level-2))+3-P.earned(old)
		g.restore(old)
		assert(P.rank(g.state)==level,str(level))
		var credit=g.state.xp_credit
		g.restore(g.state.duplicate(true))
		assert(g.state.xp_credit==credit and g.state.curve==1)
	print("LEVELKURVE OK")
	quit()
