extends SceneTree
# Co-op guests need the purse for tours, the building permit for van and branch.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	for i in range(1101,1105): assert(g.role_for_order(i)==1,str(i))
	for i in [1100,1110,1111,1112]: assert(g.role_for_order(i)==4,str(i))
	assert(g.role_for_order(870)==1 and g.role_for_order(1010)==4)
	print("TOURRECHTE OK")
	quit()
