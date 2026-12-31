extends SceneTree
# Every German text in the source has an English counterpart. Texts that are
# built from data are covered by tests/interface/ueberlauf.gd.
const Sprache=preload("res://kern/sprache.gd")
# Names, key hints and signs that read the same in both languages.
const SAME=["K I E Z    /    K A F F E E","B E R L I N   /   K I E Z K A F F E E","L I N D E N S T R A S S E","A  /  X","LB  /  RB","+4 °C","−18 °C","B • KC 1414","A  /  01"]
# Key hints are replaced by kern/steuerung.gd itself.
const SKIP=["res://kern/englisch.gd","res://kern/sprache.gd","res://kern/steuerung.gd"]
var checked=0
var gaps=[]
func _initialize(): run.call_deferred()

func sources(folder):
	var found=[]
	for name in DirAccess.get_directories_at(folder):
		if !name.begins_with("."): found+=sources(folder.path_join(name))
	for name in DirAccess.get_files_at(folder):
		if name.ends_with(".gd"): found.append(folder.path_join(name))
	return found

func run():
	Sprache.use("en")
	Sprache.gaps={}
	var literal=RegEx.create_from_string('"((?:[^"\\\\]|\\\\.)*)"')
	var spoken=RegEx.create_from_string("[A-ZÄÖÜ].*[ äöüÄÖÜß]|[ äöüÄÖÜß].*[A-ZÄÖÜ]")
	# Drawing commands of the icons.
	var drawing=RegEx.create_from_string("^M[-0-9.]+ [-0-9.]+[a-zA-Z ]")
	for path in sources("res://"):
		if path in SKIP: continue
		var row=0
		for line in FileAccess.get_file_as_string(path).split("\n"):
			row+=1
			if line.strip_edges().begins_with("#"): continue
			for hit in literal.search_all(line):
				var text=hit.get_string(1).c_unescape()
				if text.length()<4 or "://" in text.left(8) or text in SAME or !spoken.search(text) or drawing.search(text): continue
				checked+=1
				var before=Sprache.gaps.size()
				TranslationServer.translate(text)
				if Sprache.gaps.size()>before: gaps.append("%s:%d  %s"%[path,row,text.c_escape()])
	# The check has to notice an unknown sentence.
	var before=Sprache.gaps.size()
	TranslationServer.translate("Quietschvergnügte Kaffeetanten")
	assert(Sprache.gaps.size()>before)
	Sprache.gaps=null
	Sprache.use("de")
	Sprache.release()
	for gap in gaps: print("LUECKE ",gap)
	assert(checked>1500 and gaps.is_empty(),str(checked," ",gaps.size()))
	print("SPRACHLUECKEN OK ",checked)
	quit()
