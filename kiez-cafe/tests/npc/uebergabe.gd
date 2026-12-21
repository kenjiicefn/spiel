extends SceneTree
func _initialize(): run.call_deferred()

class Floor extends Node:
	var closed=true
	func allowed(p):
		return absf(p.x)<2. and absf(p.y)<2. and (absf(p.x-.1)>.04 or (!closed and p.y>.6))

func run():
	var nav=preload("res://npc/wege.gd").new()
	var floor_node=Floor.new()
	root.add_child(floor_node)
	nav.city=floor_node
	nav.service=true
	var points=[Vector2.ZERO,Vector2(1,0)]
	assert(nav.solve(points,false).is_empty())
	floor_node.closed=false
	nav.floor_cells.clear()
	var detour=nav.solve(points,false)
	assert(detour.size()>2)
	for j in range(1,detour.size()): assert(nav.clear_line(detour[j-1],detour[j]))
	floor_node.queue_free()
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.Service.admin(g)
	g._process(.01)
	g.ui.hide()
	g.note.hide()
	var s=g.state
	var team=g.team
	s.shipment=0
	s.pickup=-1.
	s.arrival=20.
	s.courier_until=29.
	for amount in [5,25]:
		s.cargo=[amount,0,0,0]
		for frame in range(-60,1):
			s.time=20.+frame*.02
			team.update(s,g.biz,.02,0)
			team.goods_in_transit(s,g.cam,{},false,.02)
			assert(team.courier_box.visible!=team.parcel.visible)
			if frame==-1:
				assert(team.courier_box.position.distance_to(team.parcel.position)<.01)
				assert(team.courier_box.scale==team.parcel.scale)
			if frame==-45 and "--photo" in OS.get_cmdline_user_args():
				s.evening=amount==25
				s.minute=1180 if s.evening else 660
				g._process(.01)
				for pedestrian in g.people: pedestrian.hide()
				team.goods_in_transit(s,g.cam,{},false,.02)
				g.cam.position=team.driver.position+Vector3(1.41,1.44,1.28)
				g.cam.look_at(team.driver.position+Vector3.UP)
				await RenderingServer.frame_post_draw
				root.get_texture().get_image().save_png("/tmp/paket%d.png"%amount)
	s.pickup=20.
	s.parcel_loaded=false
	s.stars[0]=5
	g.city.passage._process(1.)
	for frame in 361:
		s.time=20.+frame*.05
		if frame==169: s.parcel_loaded=true
		team.update(s,g.biz,.05,0)
		if frame==168: assert(team.parcel.visible and !team.carry.visible)
		if frame==169:
			assert(!team.parcel.visible and team.carry.visible)
			assert(team.carry.position.distance_to(team.parcel.position)<.06)
		if frame==185 and "--photo" in OS.get_cmdline_user_args():
			team.goods_in_transit(s,g.cam,{},false,.05)
			g.cam.position=Vector3(-2.8,1.57,6.45)
			g.cam.look_at(team.carry.position)
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/mika.png")
	assert(team.staff[0].position.distance_to(g.biz.ROUTE.front())<.12)
	# A sealed route cannot become a seated pose just because time passes.
	var old=g.guests.paths.city
	var barrier=Floor.new()
	root.add_child(barrier)
	g.guests.paths.city=barrier
	g.guests.paths.routes.clear()
	g.guests.paths.floor_cells.clear()
	s.open=false
	s.visits[0]=[s.time-10.,8,0]
	var pose=g.guests.pose(s,0,0.)
	assert(pose[3]==0. and pose[0]!=g.guests.chair(8))
	g.guests.paths.city=old
	barrier.queue_free()
	print("ÜBERGABE OK")
	g.queue_free()
	await process_frame
	quit()
