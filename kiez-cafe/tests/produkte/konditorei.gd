extends SceneTree

func _initialize():
	run.call_deferred()

func run():
	var table=Node3D.new()
	root.add_child(table)
	var form=preload("res://produkte/barista.gd").new(table)
	for i in 5:
		var id=[2,4,5,6,7][i]
		var item=form.bake(id,Vector3((i-2)*.26,0,0))
		var mesh=item.find_children("*","MeshInstance3D",true,false)[0]
		var bounds=mesh.transform*mesh.get_aabb()
		assert(absf(bounds.position.y)<.001 and bounds.size.y<.15)
		assert(bounds.size.x>.14 and bounds.size.x<.25)
		var tones={}
		for k in mesh.mesh.get_surface_count():
			var painted=mesh.mesh.surface_get_arrays(k)[Mesh.ARRAY_COLOR]
			if painted:
				for c in painted: tones[c.to_html(false)]=true
			else: tones["flaeche%d"%k]=true
		assert(tones.size()>=2)
	form.cake(Vector3(0,0,-2),null,0) # Seasonal tray uses variant 0.
	var pack=form.pouch()
	assert(pack==form.pouch() and pack.get_surface_count()==1)
	var arrays=pack.surface_get_arrays(0)
	var uv=arrays[Mesh.ARRAY_TEX_UV]
	assert(uv.size()==arrays[Mesh.ARRAY_VERTEX].size())
	for j in uv.size():
		var vertex=arrays[Mesh.ARRAY_VERTEX][j]
		# The print is not mirrored on the back. Near the side seams both halves meet.
		var side=uv[j].x-.5
		var front=absf(side-vertex.x)<.003
		var back=absf(side+vertex.x)<.003
		assert(front if vertex.z>.08 else (back if vertex.z<-.08 and vertex.y>.001 and vertex.y<.999 else front or back),str(vertex))
		assert(absf(uv[j].y-clampf(.975-vertex.y*1.05,.01,.975))<.003)
	if "--photo" in OS.get_cmdline_user_args():
		var g=load("res://game.tscn").instantiate()
		root.add_child(g)
		g.set_process(false)
		g.Service.admin(g)
		g._process(.01)
		g.ui.hide()
		g.note.hide()
		table.position=Vector3(0,1.05,-.61)
		for i in 2:
			var bag=form.part(pack,Vector3(.75,.0,0),load("res://ware/pack2.png"))
			bag.scale=Vector3(.188,.331,.156)
			g.state.evening=i==1
			g.state.minute=1180 if i else 680
			g._process(.01)
			g.cam.position=Vector3(.08,1.77,.4) if i==0 else Vector3(.3,1.84,1.2)
			g.cam.look_at(Vector3(.08,1.14,-.61))
			g.cam.fov=43
			await RenderingServer.frame_post_draw
			root.get_texture().get_image().save_png("/tmp/backstube%d.png"%i)
			bag.free()
		g.queue_free()
	table.queue_free()
	await process_frame
	print("KONDITOREI OK")
	quit()
