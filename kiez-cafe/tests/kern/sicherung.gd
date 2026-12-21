extends SceneTree
const P=preload("res://kern/profiles.gd")

func _initialize():
	# Require a fresh profile to protect real saves.
	var path=P.filename(11)
	for ext in ["",".bak",".tmp"]: assert(!FileAccess.file_exists(path+ext))
	var s={"money":60,"stock":[0,0,0,0],"sold":0}
	assert(!P.store(-1,s) and !P.store(12,s))
	assert(P.store(11,s))
	assert(DirAccess.rename_absolute(path,path+".tmp")==OK)
	assert(P.load_slot(11).money==60)
	s.money=70
	assert(P.store(11,s))
	assert(P.read_file(path+".bak").money==60)
	var broken=FileAccess.open(path,FileAccess.WRITE)
	broken.store_32(512)
	broken.store_32(0)
	broken.close()
	assert(P.load_slot(11).money==60)
	s.money=80
	assert(P.store(11,s))
	assert(P.read_file(path+".bak").money==60)
	assert(!P.store(11,{}))
	assert(P.load_slot(11).money==80)
	s.money=90
	assert(P.store(11,s))
	assert(P.read_file(path+".bak").money==80)
	assert(P.erase_slot(11) and P.load_slot(11).is_empty())
	print("SICHERUNG OK")
	quit()
