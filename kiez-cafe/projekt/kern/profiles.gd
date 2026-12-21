extends RefCounted



static func filename(i):
	return "user://cafe.save" if i == 0 else "user://cafe%d.save" % (i + 1)

static func valid(value):
	return value is Dictionary and typeof(value.get("money")) in [TYPE_INT,TYPE_FLOAT] and value.get("sold") is int and value.get("stock") is Array and value.stock.size()>=4

static func read_file(path):
	if !FileAccess.file_exists(path): return {}
	var f=FileAccess.open(path,FileAccess.READ)
	if !f or f.get_length()<8: return {}
	# store_var writes a length-prefixed Variant. Reject truncated writes first.
	if f.get_32()!=f.get_length()-4: return {}
	f.seek(0)
	var value=f.get_var()
	return value if valid(value) else {}

static func load_slot(i,source=null):
	if i<0 or i>=SLOT_COUNT: return {}
	for suffix in ["",".bak",".tmp"]:
		var value=read_file(filename(i)+suffix)
		if !value.is_empty():
			if source!=null: source.append(suffix)
			return value
	return {}

static func store(i,state):
	if i<0 or i>=SLOT_COUNT or !valid(state): return false
	var path=filename(i)
	var dir=DirAccess.open("user://")
	if !dir: return false
	# Preserve a recovered first save before reusing the staging path.
	if dir.file_exists(path+".tmp") and !read_file(path+".tmp").is_empty() and read_file(path).is_empty() and read_file(path+".bak").is_empty():
		if dir.rename(path+".tmp",path+".bak")!=OK: return false
	var f=FileAccess.open(path+".tmp",FileAccess.WRITE)
	if !f: return false
	f.store_var(state)
	f.flush()
	var ok=f.get_error()==OK
	f.close()
	if !ok or read_file(path+".tmp").is_empty(): return false
	# Only a readable primary may replace the last known good backup.
	if !read_file(path).is_empty():
		if dir.rename(path,path+".bak")!=OK: return false
	return dir.rename(path+".tmp",path)==OK

const SLOT_COUNT=12
static func erase_slot(i:int):
	if i<0 or i>=SLOT_COUNT: return false
	var path=filename(i)
	for suffix in [".tmp",".bak",""]:
		if FileAccess.file_exists(path+suffix) and DirAccess.remove_absolute(path+suffix)!=OK: return false
	return true
