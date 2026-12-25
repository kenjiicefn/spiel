extends SceneTree
# Reading props appear with the order, stay on the table and leave with the guest.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.menu("")
	var s=g.state
	s.time=300.
	s.tables.fill(-1.)
	var cards=g.guests.cards
	assert(cards.size()==g.guests.TABLES.size())
	for j in 4:
		s.tables[j]=286.
		s.get_or_add("table_orders",{})[j]=[286.,j]
	g.guests.update_dishes(s)
	var kinds={}
	for j in 4:
		var prop=cards[j][1]
		assert(prop.visible and prop.is_visible_in_tree())
		kinds[prop.scene_file_path]=1
		for mesh in prop.find_children("*","MeshInstance3D",true,false):
			for k in 8:
				var p=mesh.global_transform*mesh.get_aabb().get_endpoint(k)
				assert(Vector2(p.x,p.z).distance_to(g.guests.TABLES[j])<.68)
				assert(p.y>.76)
	assert(kinds.size()==4)
	s.time=320.
	g.guests.update_dishes(s)
	for j in 4: assert(!cards[j][1].visible)
	print("TISCHLEKTUERE OK")
	quit()
