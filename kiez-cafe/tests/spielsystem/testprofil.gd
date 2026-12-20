extends RefCounted

# Keep save/reload tests independent, even when running in one user directory.
static func attach(game):
	var path=""
	while true:
		game.slot=1000+randi()%1000000000
		path=game.Profiles.filename(game.slot)
		if !FileAccess.file_exists(path) and !FileAccess.file_exists(path+".bak") and !FileAccess.file_exists(path+".tmp"): break
	game.tree_exited.connect(func():
		for suffix in ["",".bak",".tmp"]:
			if FileAccess.file_exists(path+suffix):
				DirAccess.remove_absolute(ProjectSettings.globalize_path(path+suffix))
	)
