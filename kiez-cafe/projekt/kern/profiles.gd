extends RefCounted



static func filename(i):
	return "user://cafe.save" if i == 0 else "user://cafe%d.save" % (i + 1)

static func load_slot(i):
	for suffix in ["", ".bak"]:
		var path = filename(i) + suffix
		if !FileAccess.file_exists(path): continue
		var f = FileAccess.open(path, FileAccess.READ)
		if !f or f.get_length() < 4: continue
		var value = f.get_var()
		if value is Dictionary and value.has("money") and value.has("stock") and value.has("sold"):
			return value
	return {}

static func store(i, state):
	var path = filename(i)
	var f = FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if !f: return false
	f.store_var(state)
	f.flush()
	if f.get_error() != OK: return false
	f.close()
	var dir = DirAccess.open("user://")
	if FileAccess.file_exists(path):
		if dir.file_exists(path + ".bak") and dir.remove(path + ".bak") != OK: return false
		if dir.rename(path, path + ".bak") != OK: return false
	return dir.rename(path + ".tmp", path) == OK

const SLOT_COUNT=12
static func erase_slot(i:int):
	if i<0 or i>=SLOT_COUNT: return false
	var path=filename(i)
	for suffix in [".tmp",".bak",""]:
		if FileAccess.file_exists(path+suffix) and DirAccess.remove_absolute(path+suffix)!=OK: return false
	return true
