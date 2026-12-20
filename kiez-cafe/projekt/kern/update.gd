extends RefCounted

static func select(g):
	var dialog=FileDialog.new()
	dialog.access=FileDialog.ACCESS_FILESYSTEM
	dialog.file_mode=FileDialog.FILE_MODE_OPEN_FILE
	dialog.filters=PackedStringArray(["*.zip ; Kiezkaffee Windows"])
	dialog.title="Vertrauenswürdiges Windows-Update auswählen und starten"
	dialog.use_native_dialog=true
	g.add_child(dialog)
	dialog.file_selected.connect(confirm_update.bind(g))
	dialog.visibility_changed.connect(func():
		if not dialog.visible: dialog.queue_free())
	dialog.popup_centered_ratio(.72)

static func confirm_update(path,g):
	var prompt=ConfirmationDialog.new()
	prompt.title="Windows-Update"
	prompt.dialog_text="Nur eigene oder vertrauenswürdige Pakete starten.\n"+path.get_file()+" jetzt installieren und starten?"
	prompt.confirmed.connect(install.bind(path,g))
	prompt.confirmed.connect(prompt.queue_free)
	prompt.canceled.connect(prompt.queue_free)
	g.add_child(prompt)
	prompt.popup_centered()

static func install(path,g):
	var zip=ZIPReader.new()
	if zip.open(path)!=OK:
		g.message("ZIP nicht lesbar")
		return
	var version=zip.read_file("Version.txt").get_string_from_utf8().strip_edges()
	var valid=RegEx.new()
	valid.compile("^0[.]([0-9]{1,3})[.]([0-9]{1,3})$")
	var match_version=valid.search(version)
	var installed=valid.search(str(ProjectSettings.get_setting("application/config/version")).trim_suffix("-test"))
	if !match_version or !installed or serial(match_version)<=serial(installed):
		g.message("Bitte ein neueres Atelier-Update wählen")
		return
	var exe="Atelier-"+version+".exe"
	var data=zip.read_file(exe)
	var hash=HashingContext.new()
	hash.start(HashingContext.HASH_SHA256)
	hash.update(data)
	if data.size()<1000000 or data.slice(0,2).get_string_from_ascii()!="MZ" or hash.finish().hex_encode()!=zip.read_file("Atelier.sha256").get_string_from_ascii().strip_edges():
		g.message("Update unvollständig oder beschädigt")
		return
	var dest=OS.get_executable_path().get_base_dir().path_join(exe)
	if not FileAccess.file_exists(dest):
		var out=FileAccess.open(dest+".part",FileAccess.WRITE)
		if not out or not out.store_buffer(data):
			g.message("Update konnte nicht gespeichert werden")
			return
		out.close()
		if DirAccess.rename_absolute(dest+".part",dest)!=OK:
			g.message("Schreibrechte im Spielordner prüfen")
			return
	if FileAccess.get_sha256(dest)!=zip.read_file("Atelier.sha256").get_string_from_ascii().strip_edges() or OS.create_process(dest,[])<0:
		g.message("Update konnte nicht gestartet werden")
		return
	g.quit()


static func serial(parsed):
	return int(parsed.get_string(1))*1000+int(parsed.get_string(2))
