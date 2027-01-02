extends SceneTree
# Keeps the effects of klang.py as resources. Names after --, without any all of them.
func _initialize():
	var names=OS.get_cmdline_user_args()
	for key in names if names else ["holz","stein","weg","auf","zu","kasse","klack","feder","pfeil","hebel","reissen","brett"]:
		var clip=AudioStreamWAV.load_from_file("/tmp/kiezton/"+key+".wav")
		assert(clip and clip.get_length()>.08)
		assert(ResourceSaver.save(clip,"res://kern/klang/"+key+".res",ResourceSaver.FLAG_COMPRESS)==OK)
	quit()
