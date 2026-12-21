extends SceneTree
func _initialize(): run.call_deferred()

func run():
	assert(ProjectSettings.get_setting("application/run/main_scene")=="res://kern/start.tscn")
	var loader=load("res://kern/start.tscn").instantiate()
	root.add_child(loader)
	current_scene=loader
	if DisplayServer.get_name()!="headless":
		await RenderingServer.frame_post_draw
		root.get_texture().get_image().save_png("user://laden.png")
	await scene_changed
	assert(current_scene.scene_file_path=="res://game.tscn")
	assert(current_scene.page=="home" and !current_scene.playing)
	# Let the city attach deferred RPC nodes before the scene is torn down.
	await process_frame
	await process_frame
	assert(current_scene.has_node("DepotCooling"))
	print("CAFESTART OK")
	quit()
