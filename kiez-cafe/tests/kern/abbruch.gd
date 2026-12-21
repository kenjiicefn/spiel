extends SceneTree
func _initialize(): run.call_deferred()
func run():
	var loader=load("res://kern/start.tscn").instantiate()
	root.add_child(loader)
	while !loader.thread.is_started(): await process_frame
	loader.queue_free()
	await process_frame
	await process_frame
	print("ABBRUCH OK")
	quit()
