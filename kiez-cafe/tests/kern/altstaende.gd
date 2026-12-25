extends SceneTree
# Saves written by the original old versions load without losing anything.
# Each file was stored by the project of that version, taken from git history.
const FOLDER="res://../tests/kern/altstaende/"
const FILES={"0.8.8.save":342,"0.9.1.save":1732,"0.9.5.save":1732,"0.9.6.save":1732,"0.9.7.save":1732,"2026-12-24.save":1732}
func _initialize(): run.call_deferred()
func run():
	var Profiles=preload("res://kern/profiles.gd")
	for name in FILES:
		var old=Profiles.read_file(FOLDER+name)
		assert(!old.is_empty(),name)
		var g=load("res://game.tscn").instantiate()
		root.add_child(g)
		g.set_process(false)
		g.slot=11
		Profiles.erase_slot(11)
		assert(Profiles.store(11,old))
		g.start(false)
		var s=g.state
		assert(s.money==FILES[name] and s.level,name)
		if name=="0.8.8.save": assert(s.stock[5]==7 and s.licences[1] and s.extra[0][1]==Vector2(2.2,4.))
		else: assert(s.stock[8]==5 and s.machines[0] and s.extra[0][0]==14 and s.extra[0][1]==Vector2(-2,3),name)
		# Everything the current version needs has been added.
		for key in g.original: if key!="wc_open": assert(s.has(key),name+" "+key)
		for i in 30: g._process(.1)
		g.save()
		var again=Profiles.load_slot(11)
		assert(again.extra==s.extra and again.level and again.size()>=old.size(),name)
		Profiles.erase_slot(11)
		g.playing=false
		g.queue_free()
		await process_frame
		print("ALTSTAND ",name," OK")
	print("ALTSTAENDE OK")
	quit()
