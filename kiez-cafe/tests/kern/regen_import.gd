extends SceneTree
func _initialize():
	var src=OS.get_environment("KIEZ_OUT")
	if src.is_empty(): src="/tmp/kiezton"
	var clip=AudioStreamWAV.load_from_file(src.path_join("regen.wav"))
	assert(clip and clip.get_length()>5.9)
	clip.loop_mode=AudioStreamWAV.LOOP_FORWARD
	clip.loop_end=int(clip.get_length()*clip.mix_rate)
	assert(ResourceSaver.save(clip,"res://kern/klang/regen.res",ResourceSaver.FLAG_COMPRESS)==OK)
	print("REGEN ",clip.loop_end)
	quit()
