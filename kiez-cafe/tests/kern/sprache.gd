extends SceneTree
# English is laid over the German game: the table has to be complete and the
# assembled sentences have to find their numbers and names again.
const Sprache=preload("res://kern/sprache.gd")
const CASES={
	"Einstellungen":"Settings",
	"Noch 3 × Espresso nötig":"3 × Espresso still needed",
	"Tisch 4 frei   ·   2 € Trinkgeld":"Table 4 free   ·   2 € tip",
	"Schicht geschafft!   +25 € Bonus":"Shift complete!   +25 € bonus",
	"Tag 3  ·  09:05   Lager · Türsignal geprüft, Fehlalarm":"Day 3  ·  09:05   Storage · Door signal checked, false alarm",
	"„Hafer-Latte ist genau richtig.“":"“Oat Latte is just right.”",
	"Bon   #101":"Receipt   #101",
	"3 × Espresso + 1 × Käsekuchen":"3 × Espresso + 1 × Cheesecake",
	"€ 45 / 100 %":"€ 45 / 100 %"
}
func _initialize(): run.call_deferred()
func marks(text):
	var found=[]
	for hit in RegEx.create_from_string("%[-+0-9.]*[a-z%]").search_all(text): found.append(hit.get_string())
	return found
func run():
	var texts=load("res://kern/englisch.gd").TEXTE
	for german in texts:
		var english=texts[german]
		assert(marks(german)==marks(english),"Platzhalter: "+german)
		assert(german.begins_with(" ")==english.begins_with(" ") and (german.ends_with(" ") and !german.ends_with("-"))==(english.ends_with(" ") and !german.ends_with("-")),"Leerzeichen: "+german)
		assert(german.count("\n")==english.count("\n"),"Zeilen: "+german)
	assert(Sprache.current()=="de" and root.tr("Einstellungen")=="Einstellungen")
	Sprache.use("en")
	for german in CASES: assert(root.tr(german)==CASES[german],german+" -> "+root.tr(german))
	# Names chosen by players stay as they are.
	assert(root.tr("Milch")=="Milk")
	# The same number format everywhere, and no German word on a button.
	assert(root.tr("1.395 €")=="1,395 €" and root.tr("Kaufen   ·   190.000 €")=="Buy   ·   190,000 €",root.tr("1.395 €"))
	assert(root.tr("Verkaufen")=="Sell" and root.tr("Raumbau")=="Structure" and root.tr("Klick")=="Click")
	Sprache.protect({"brand":"Milch","blend_name":["Kaffee",""]})
	assert(root.tr("Milch")=="Milch" and root.tr("Kaffee")=="Kaffee" and root.tr("Bohnen")=="Beans")
	Sprache.names.clear()
	var start=Time.get_ticks_usec()
	for i in 500: root.tr("Noch %d s bis zur Lieferung von %s"%[i,"Milch"])
	var cost=(Time.get_ticks_usec()-start)/500.
	print("JE NEUEM TEXT %d us"%cost)
	assert(cost<3000.)
	Sprache.use("de")
	assert(root.tr("Milch")=="Milch" and TranslationServer.get_locale()=="de")
	print("SPRACHE OK")
	quit()
