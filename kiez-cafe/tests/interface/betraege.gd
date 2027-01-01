extends SceneTree
# Amounts from a thousand on carry a separator everywhere, in both languages.
const Language=preload("res://kern/sprache.gd")
func _initialize(): run.call_deferred()
func run():
	for pair in [["7140 € fehlen","7.140 € fehlen"],["999 €","999 €"],["12.000 €","12.000 €"],["-1500 €","-1.500 €"],["1234567 € und 5000 €","1.234.567 € und 5.000 €"],["Tag 2024","Tag 2024"]]:
		assert(Language.euros(pair[0])==pair[1],pair[0])
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.start(false)
	g.lesson.active=false
	g.state.money=60
	var digits=RegEx.create_from_string("(?<![\\d.,])\\d{4,} €")
	for page in ["zuhause","machines","expand","netz","finance","team","buy"]:
		g.menu(page)
		for c in g.screens.find_children("*","Control",true,false):
			if c is Button or c is Label: assert(!digits.search(c.text),page+": "+c.text)
	Language.use("en")
	assert(root.tr("7.140 € fehlen")=="7,140 € short",root.tr("7.140 € fehlen"))
	assert(root.tr("140 € fehlen")=="140 € short")
	Language.use("de")
	print("BETRAEGE OK")
	quit()
