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
	# Everybody may feed the cat and help with the old shop.
	for i in [1680,1681,1682,1687,1740,1770,2000]: assert(g.for_all(i) and g.role_for_order(i)==0,str(i))
	for i in [47,1679,1688,1700,1750,70000]: assert(!g.for_all(i),str(i))
	print("TOURRECHTE OK")
	quit()
