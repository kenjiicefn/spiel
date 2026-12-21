extends SceneTree
func _initialize():
	for key in ["holz","stein","weg","auf","zu","glocke","mahlwerk","kasse"]:
		var clip=AudioStreamWAV.load_from_file("/tmp/kiezton/"+key+".wav")
		assert(clip and clip.get_length()>.19)
		assert(ResourceSaver.save(clip,"res://kern/klang/"+key+".res",ResourceSaver.FLAG_COMPRESS)==OK)
	quit()
