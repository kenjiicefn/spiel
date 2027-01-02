extends SceneTree
# Every order the shop understands either needs a right of the team or passes
# main.gd ask() for everybody. Otherwise partners press E and nothing happens.
const NOTHING=["","<null>","Ungültige Auswahl","Unbekannte Aktion","Ungültiger Auftrag"]
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.Service.admin(g)
	g.state.money=900000
	var reached=0
	for i in range(48,2000):
		# Ranges with their own check of the distance in ask().
		if g.role_for_order(i) or i in [78,79,84,85,86,87,88,89,90,91,92,93,94,1270,1271] or (i>=180 and i<224) or (i>=1560 and i<1584): continue
		if g.for_all(i):
			reached+=1
			continue
		var said=str(g.biz.action(g.state.duplicate(true),i,1))
		assert(said in NOTHING,"%d reaches nobody but the host: %s"%[i,said])
	assert(reached>=24,str(reached))
	print("MITSPIELER OK")
	quit()
