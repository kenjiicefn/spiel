extends SceneTree
# The prompt turns the wording of the game into keys, name, price and numbers.
func _initialize(): run.call_deferred()
func run():
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	await process_frame
	g.set_process(false)
	var look=g.screens.look
	var p=look.parse("E · Kiez-Bibliothek   86 €   ·   Wirkung bereits voll\nAufgestellt 2 · Lager 0 · Korb 1 · Limit 4\nR · Farbe wechseln   /   Original")
	assert(p.keys==["E"] and p.title=="Kiez-Bibliothek" and p.price=="86 €")
	assert(p.sub==["Wirkung bereits voll"])
	assert(p.stats==[["Aufgestellt","2"],["Lager","0"],["Korb","1"],["Limit","4"]])
	assert(p.actions==[["R","Farbe wechseln","Original"]] and p.notes.is_empty())
	p=look.parse("Touch-Terminal   ·   E zum Bestellen   /   F · Probesitzen")
	assert(p.keys==["E"] and p.title=="Touch-Terminal" and p.sub==["Zum Bestellen"])
	assert(p.actions==[["F","Probesitzen",""]],str(p))
	p=look.parse("E / F · Badtür")
	assert(p.keys==["E","F"] and p.title=="Badtür")
	p=look.parse("Jetzt E   ·   Perfekte Extraktion")
	assert(p.keys==["E"] and p.title=="Perfekte Extraktion")
	p=look.parse("Möbelscanner nehmen · V")
	assert(p.keys==["V"] and p.title=="Möbelscanner nehmen")
	p=look.parse("E · Banane   3 €\nLager 4 · Korb 0 · 2 Rezepte · +3 € · 4 Tage\nMit Milch im selben Korb 2 € sparen")
	assert(p.price=="3 €" and p.stats.size()==2 and p.notes.size()==4,str(p))
	# Nothing the game says is lost on the way.
	for text in ["E   ·   Latte zubereiten","Tisch 4 abräumen   ·   +3 €","E · Küchenbon 03 · 2 × Espresso · Vorrat","E · Speisekarte    /    Bewegen · Aufstehen"]:
		p=look.parse(text)
		var all=" ".join(p.keys)+p.title+p.price+" ".join(p.sub)+str(p.actions)
		for word in text.replace("·"," ").replace("/"," ").split(" ",false): assert(word in all,text+" "+all)
	assert(look.grouped(1234567)=="1.234.567" and look.grouped(-950)=="−950" and look.grouped(0)=="0")
	# On a gamepad the button names are keys as well.
	g.controls.pad=true
	p=look.parse(g.controls.named("E · Kiez-Bibliothek   86 €\nR · Farbe wechseln"))
	assert(p.keys==["A"] and p.actions[0][0]=="RB",str(p))
	print("ANZEIGE OK")
	quit()
