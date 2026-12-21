extends RefCounted

# Use a valid, completely empty slot, including any recoverable partial save.
static func attach(game):
	var profiles=game.Profiles
	for slot in range(profiles.SLOT_COUNT-1,-1,-1):
		var path=profiles.filename(slot)
		if FileAccess.file_exists(path) or FileAccess.file_exists(path+".bak") or FileAccess.file_exists(path+".tmp"):
			continue
		game.slot=slot
		game.tree_exited.connect(func(): profiles.erase_slot(slot), CONNECT_ONE_SHOT)
		return
	game.slot=-1
	assert(false,"Für diesen Test XDG_DATA_HOME auf ein leeres Verzeichnis setzen")
