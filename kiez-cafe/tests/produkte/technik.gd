extends SceneTree
# Add -- --photo on a graphical display for the in-game inspection views.
var g
var photos=false
func _initialize(): run.call_deferred()

func shot(frame,eye,target,key,fov=54):
	if !photos: return
	g.cam.fov=fov
	g.cam.position=frame.to_global(eye)
	g.cam.look_at(frame.to_global(target))
	await RenderingServer.frame_post_draw
	root.get_texture().get_image().save_png("/tmp/technik-"+key+".png")

func run():
	photos="--photo" in OS.get_cmdline_user_args()
	g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	g.note.hide()
	g.ui.hide()
	var s=g.state
	var tool=g.team.tools3d
	var grill=g.team.grill
	s.rear_kitchen=false
	g._process(.01)
	assert(grill.is_visible_in_tree())
	s.lengths[3]=10.
	s.jobs[3]=9.6
	tool.heat(s)
	assert(tool.cooler.drawer.position.z>.28 and !tool.bread.visible)
	await shot(grill,Vector3(-.2,.46,1.52),Vector3(0,-.4,.51),"auszug",64)
	s.jobs[3]=8.8
	tool.heat(s)
	assert(tool.bread.visible and !tool.stripes.visible and !tool.cooler.sample.visible)
	var pale=tool.toast_face.albedo_color
	s.jobs[3]=3.5
	tool.heat(s)
	assert(tool.red.visible and !tool.green.visible and tool.lid.rotation.x>-.2)
	assert(tool.progress_label.text=="GRILL  65 %")
	assert(tool.stripes.visible and tool.toast_face.albedo_color.r<pale.r)
	await shot(grill,Vector3(-.27,.48,.9),Vector3(0,.15,.07),"grill")
	s.jobs[3]=.1
	tool.heat(s)
	assert(tool.lid.rotation.x< -1.1 and tool.bread.visible)
	await shot(grill,Vector3(.22,.65,.82),Vector3(0,.27,0),"toast")
	s.jobs[3]=0.
	tool.heat(s)
	assert(!tool.bread.visible and tool.green.visible and tool.cooler.drawer.position.z==0.)
	s.rear_kitchen=true
	s.evening=true
	s.minute=1180
	g._process(.01)
	await shot(grill,Vector3(-.52,.83,1.95),Vector3(-.3,.12,0),"abend",64)
	await shot(tool.scanner,Vector3(-.22,.47,.86),Vector3(0,.28,0),"dock")
	var state={"active":true,"held":-1,"focus":-1,"reason":"","target_site":-1,"appliance":-1}
	for row in [[-1,-1,"","SUCHEN",false],[-1,3,"","GREIFEN",true],[3,3,"","FREI",true],[3,3,"Wand","STOPP",false]]:
		state.held=row[0]
		state.focus=row[1]
		state.reason=row[2]
		tool.scan(state)
		assert(tool.handheld.visible and !tool.scanner.visible)
		assert(tool.scan_label.text==row[3] and tool.diode.visible==row[4])
		if state.held==3:
			await shot(tool.scanner,Vector3(0,.52,1.65),Vector3(0,.18,0),row[3],74)
	state.held=-1
	state.focus=-1
	state.target_site=2
	for row in [[-1,"GERÄT",true],[2,"ZURÜCK",false],[3,"ZIEL",true]]:
		state.appliance=row[0]
		tool.scan(state)
		assert(tool.scan_label.text==row[1] and tool.diode.visible==row[2])
	state.active=false
	tool.scan(state)
	assert(tool.scanner.visible and !tool.handheld.visible)
	g.queue_free()
	await process_frame
	print("TECHNIK OK")
	quit()
