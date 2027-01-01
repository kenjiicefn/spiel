extends RefCounted

# Title, menu path, instruction, target page, additional search terms.
const TOPICS=[
	["Erste Bestellung","Theke  /  Kaffeemaschine","Mit WASD laufen und mit der Maus umsehen. Links hinten die Maschine anvisieren, E drücken und einen Espresso starten.","","start kaffee maschine bohnen steuerung zubereiten"],
	["Kassieren","Theke  /  Kasse","Nimm die fertige Ware mit E und stell sie an der Kasse ab. Drücke dort noch einmal E, tippe die bestellten Artikel an und wähle Bar oder Karte.","","verkaufen gast kunden geld zahlung"],
	["Nachschub bestellen","M  /  Einkauf  /  Bestellung","Lege Waren mit + in den Warenkorb und bestelle. Das Paket wartet nach der Lieferzeit vor der Eingangstür.","buy","vorrat bohnen kaffee milch teig käse lieferung"],
	["Lieferung einräumen","Eingang  /  Lager","Nimm das Paket draußen mit E auf. Geh rechts hinter der Theke ins Lager und drücke am Wareneingang erneut E.","journal","kiste paket nachschub abholen wo"],
	["Besen und Staubsauger","M  /  Ausbau  /  Maschinen","Kaufe das Werkzeug oben rechts. Es ist sofort dabei. Geh direkt an den Schmutz und drücke G. Du musst nichts abholen.","machines","putzen schmutz müll saugroboter staubsauger reinigen sauber dreck krümel boden fegen"],
	["Schicht und Öffnung","M  /  Heute  /  Übersicht","Oben rechts in der Übersicht öffnest oder schließt du das Café. Nach Feierabend startest du dort den nächsten Tag.","desktop","tag zeit morgen öffnen schließen uhr"],
	["Zuhause und Arbeitsqualität","Tagesabschluss  /  Nach Hause","Koche, dusche, räum auf und geh ins Bett. Je besser du wohnst und schläfst, desto schneller arbeitest du am nächsten Tag. Möbel, Zockerecke und neue Wohnungen kaufst du unter Stadt, Zuhause.","zuhause","wohnung schlafen bett haus penthouse möbel müde umziehen zocken gaming rechner streamen follower sportwagen dart flipper billard"],
	["Möbel verschieben","B  /  Baumodus","Mit E aufnehmen, mit R drehen und mit E abstellen. Q und T ändern den Abstand. Rechtsklick bricht ab.","layout","scanner bauen drehen platzieren tisch stuhl inventar"],
	["Möbel kaufen","M  /  Einrichtung  /  Wohnstudio","Im Wohnwerk und Bauhof warten je zwei Etagen. E packt ein, G legt zurück. Bezahle mit E an der Kasse im Erdgeschoss.","atelier","einrichtung deko sofa schrank terminal"],
	["Geräte und Hinterküche","M  /  Ausbau  /  Maschinen","Im Maschinenpark siehst du die Geräte und ihre Anforderungen. Oben kannst du nach dem Ausbau in die Hinterküche umziehen.","machines","küche maschinenpark ofen maschine"],
	["Talente","L  /  Freischalttafel","Jeder Levelaufstieg bringt einen Punkt. Wähle eine Fähigkeit aus, um Voraussetzungen und Wirkung zu sehen.","board","xp level punkte upgrade token"],
	["Personal einstellen","M  /  Personal  /  Stammteam","Prüfe Lohn und frühesten Arbeitstag. Stelle eine Kraft ein und trainiere sie über ihre Stufe.","team","mitarbeiter reinigung barista hilfe team sterne"],
	["Stadt und Märkte","Tab  /  Stadtplan","Wähle ein Ziel auf dem Stadtplan. Im Depot aufs Regalfach zielen. E legt Ware in den Korb, G legt sie zurück. An der Kasse mit E bezahlen.","journal","karte navigation supermarkt wegweiser depot wohnen wohnwerk bauhof korb"],
	["Kellerbad","Lager  /  Treppe","Gehe im Lager zur Treppe hinunter. Schau auf die Tür und drücke F zum Öffnen oder Schließen.","bath","toilette wc klo spiegel bad"],
	["Rezepte","M  /  Speisekarte  /  Backwaren","Prüfe, wie viele Gäste du für die nächste Lizenz bedienen musst und welches Gerät du brauchst.","recipes","essen gebäck kuchen donut toast panino"],
	["Zugriffsrechte","M  /  Personal  /  Rechte","Der Host vergibt Einkauf, Personal und Bauen einzeln. Nur der Host speichert das gemeinsame Café und entfernt Gäste.","rechte","koop online multiplayer freunde berechtigungen"],
	["Spielstand löschen","Hauptmenü  /  Einzelspieler","Blättere mit Weitere durch zwölf Plätze. Wähle beim richtigen Café Löschen und bestätige erst nach Prüfung der Nummer.","","speichern slots save"],
	["Online spielen","Hauptmenü  /  Online","Alle brauchen dieselbe Version und Serveradresse. Der Host eröffnet das Café und teilt den Code aus dem Pausenmenü sowie das Spielpasswort.","","koop freunde multiplayer server lan"],
	["Kasse B","Theke  /  Express","Lies den Artikel am zweiten Display ab. Nimm das fertige Produkt und drücke hinter Kasse B auf E. Die Kartenzahlung ist in der Übergabe enthalten.","","bon mitnehmen express zweite kasse"],
	["Speisenlift","Galerie  /  Lesesalon","Die Küche bereitet Spezialitäten unten vor. Am Monitor steht zuerst Küche, dann Unterwegs. Wenn der Lift ankommt, kann der Service oben kassieren.","","lift küche galerie lieferung"],
	["Sicherheitsdienst","M  /  Personal  /  Wachdienst","Lege die Schicht für Alex fest. Der Lohn beträgt 1 € pro Spielstunde im Dienst. Im Protokoll stehen die letzten Kontrollen und offenen Zahlungen.","security","alex dienstplan schutz fehlalarm"],
	["Hochregale","Lagerhalle  /  Gang A und B","Am Regal steht der aktuelle Bestand je Sorte. Zusätzliche Kartons erscheinen oben, sobald die Menge die vorherige Ausbaustufe übersteigt.","","lagerhalle regal vorrat kapazität"],
	["Hinteres Büro","Regallager  /  rechts","Die Caféleitung öffnet die Tür mit E. Am Team-PC siehst du Verkauf und Lager. Der Tresor verwahrt Geld getrennt von der Kasse.","","tresor kamera team pc büro"],
	["Preise und Einnahmen","M  /  Finanzen  /  Kassenbuch","Öffne die Bilanz, um die Entwicklung deines Cafés zu prüfen und die Preise anzupassen.","finance","geld umsatz gewinn bilanz"],
	["Obstkarte","M  /  Einkauf  /  Vorräte","Wähle die Obstkarte und ordne jedem Gericht eine Beilage zu. Mit Spezialitäten wechselst du zur zweiten Karte. Fehlt Obst, entfällt der Zuschlag.","","frucht rezept apfel orange birne galerie"],
	["Haltbarkeit","M  /  Einkauf  /  Vorräte","Die älteste Ware geht zuerst an die Gäste. Vor dem Tageswechsel prüfen, wie viel heute abläuft. Der Kühlschrank bringt zwei zusätzliche Tage.","","verderb frische obst lager"],
	["SB-Kasse","Depot  /  Feinkost im ersten Stock","Rechts an der Rückwand steht die Schnellkasse. Mit vollem oder teilgefülltem Korb davorstellen und E drücken. Tagesrabatte werden direkt abgezogen.","","bezahlen selbstbedienung supermarkt"],
	["Probesitzen","Wohnwerk  /  Erdgeschoss","Vom Gang vor das Sitzmöbel stellen. F zum Ausprobieren, E zum Aufstehen. R wechselt die Stofffarbe, E legt das Möbel im Stand in den Korb.","","sofa stuhl sessel möbel"],
	["Handy","H  /  Handy","Drücke H, um Nachrichten, Bank, Einkauf, Team und Kalender unterwegs zu öffnen. Esc führt zurück zum Startbildschirm, H schließt das Handy.","phone","smartphone telefon app nachrichten kalender bestellen"],
	["Ereignisse","M  /  Heute  /  Ereignisse","Am Vortag erfährst du, was ansteht. Wähle eine von drei Antworten. Ohne Entscheidung gilt die letzte.","ereignis","stromausfall kontrolle hochzeit straßenfest wasser maschine"],
	["Wetter und Jahreszeiten","H  /  Handy  /  Kalender","Alle sieben Tage beginnt eine neue Jahreszeit. Bei Regen und Schnee kommen weniger Gäste, eine Terrasse gleicht das aus. Im Sommer lockt sie viele an.","phone","regen schnee winter sommer herbst frühling kalender terrasse feiertag"],
	["Eigene Rezepte","M  /  Speisekarte  /  Eigene Rezepte","Wähle Röstung, Stärke, Milch und Aroma. Der Geschmack im Kiez wechselt jede Woche. Rechts stehen Kosten und Bewertung.","hausrezept","kaffee aroma sirup hafer name"],
	["Steuer & Versicherung","M  /  Finanzen  /  Steuer & Versicherung","Jeden siebten Tag wird die Steuer abgebucht. Die Versicherung begrenzt Wasserschäden und beginnt zwei Tage nach dem Abschluss.","abgaben","wochensteuer schutz schaden"],
	["Zeigen und zurufen","Im Koop  /  Mausrad und Tasten 1 bis 4","Mausrad drücken markiert die Stelle, auf die du schaust, für alle. Am Gamepad ist es LT. Mit 1 bis 4 gibst du einen kurzen Zuruf, der über deiner Figur erscheint.","","koop mitspieler markieren ping chat hilfe freunde"],
	["Tasten & Gamepad","Einstellungen  /  Tasten & Gamepad","Wähle ein Feld und drücke die gewünschte Taste. Linker Stick zum Laufen, rechter Stick zum Umsehen. Mit A interagierst du, mit X springst du.","options","controller steuerung tastatur belegung"],
	["Anliegen und Vertrauen","M  /  Personal  /  Anliegen","Alle paar Tage hat jemand aus dem Team etwas auf dem Herzen. Antworte innerhalb von drei Tagen. Ab Vertrauen 50 und 90 bekommst du dauerhafte Vorteile.","anliegen","mika noa sam jule stimmung wunsch sorgen"],
	["Andere Städte","M  /  Stadt  /  Andere Städte","Ab Stufe 52 kaufst du Lizenzgebiete in ganz Deutschland. Schnelles Wachstum drückt die Qualität, ein Team vor Ort hebt sie. Schlechte Läden schließen wieder.","staedte","franchise leipzig hamburg köln stuttgart frankfurt münchen lizenz"],
]
# One model for each topic, in the same order.
const MODELS=[
	"produkte/bar/Siebtraeger.scn",
	"interface/modelle/HbKasse.res",
	"laden/vorrat/FrachtBohnen.scn",
	"laden/vorrat/Karton.scn",
	"ausbau/modelle/Besen.res",
	"interface/modelle/HbSchild.res",
	"stadt/wohnungen/Bett1.res",
	"laden/modelle/Tisch0.res",
	"spielsystem/modelle/Sofa16.res",
	"ausbau/kuechentechnik/Steinofen.scn",
	"interface/modelle/HbPokal.res",
	"npc/modelle/Uniformschuerze.res",
	"interface/modelle/HbPlan.res",
	"laden/keramik/WC2.scn",
	"produkte/bar/Muffin.scn",
	"npc/modelle/Namensschild.res",
	"interface/modelle/HbStand.res",
	"interface/blender/rack.scn",
	"interface/modelle/HbKasse.res",
	"interface/modelle/HbLift.res",
	"npc/modelle/Wachmarke.res",
	"laden/vorrat/Hochregal.scn",
	"interface/modelle/HbTresor.res",
	"stadt/markt/Bonstation.scn",
	"npc/atelier/orange.scn",
	"laden/modelle/Milchkarton.res",
	"produkte/bar/Handscanner.scn",
	"spielsystem/modelle/Sofa15.res",
	"interface/modelle/HbHandy.res",
	"stadt/wohnungen/Brief.res",
	"npc/blender/Schirm.scn",
	"produkte/bar/Porzellan.scn",
	"npc/blender/Tischbuch.scn",
	"interface/modelle/Zurufblase.res",
	"interface/modelle/HbGamepad.res",
	"produkte/bar/Porzellan.scn",
	"interface/modelle/KarteLand.res",
]
const ROWS=8
var picture
var matches=[]
var rows=[]
var offset=0
var count_label
var prev
var next
var field
var details
var jump
var selected=-1

func normalize(t):
	return t.to_lower().replace("ä","a").replace("ö","o").replace("ü","u").replace("ß","ss").replace("ae","a").replace("oe","o").replace("ue","u")

func search(text):
	var words=normalize(text).strip_edges().split(" ",false)
	var result=[]
	for i in TOPICS.size():
		var entry=TOPICS[i]
		var terms=normalize(entry[0]+" "+entry[1]+" "+entry[4]+" "+tr(entry[0])+" "+tr(entry[1])+" "+tr(entry[4]))
		var found=true
		for word in words:
			if !terms.contains(word): found=false
		if found: result.append(i)
	return result

func show(ui):
	ui.box(68,47,1304,716,"f6f3eb",20)
	ui.txt("Café-Handbuch",117,78,720,61,40)
	ui.txt("F2   /   Hilfe und Suche",118,139,710,32,18,ui.SOFT)
	ui.btn("Zurück   ·   Esc",1129,87,193,52,ui.help_back,ui.INK)
	field=LineEdit.new()
	field.placeholder_text="Suchen, z. B. Besen, Milch oder WC"
	field.add_theme_font_override("font",ui.F)
	field.add_theme_font_size_override("font_size",21)
	field.add_theme_color_override("font_color",Color(ui.INK))
	field.add_theme_color_override("font_placeholder_color",Color(ui.SOFT))
	field.add_theme_color_override("caret_color",Color(ui.INK))
	for state in ["normal","focus"]:
		var panel=ui.style(ui.PAPER,9)
		panel.set_border_width_all(2)
		panel.border_color=Color(ui.GREEN)
		panel.content_margin_left=17
		field.add_theme_stylebox_override(state,panel)
	field.clear_button_enabled=true
	ui.place(field,117,203,496,62)
	rows.clear()
	for i in ROWS: rows.append(ui.btn("",117,279+i*46,496,41,choose.bind(i,ui),ui.PAPER,18))
	for row in rows:
		row.alignment=HORIZONTAL_ALIGNMENT_LEFT
		for state in ["normal","hover","pressed","disabled"]: row.get_theme_stylebox(state).content_margin_left=20
	prev=ui.btn("‹",117,655,81,52,turn.bind(-1,ui),ui.GREEN,25)
	next=ui.btn("›",532,655,81,52,turn.bind(1,ui),ui.GREEN,25)
	count_label=ui.txt("",205,655,320,52,17,ui.SOFT,1)
	ui.box(654,203,667,490,ui.INK,16)
	details=[ui.txt("",698,242,578,45,18,ui.GOLD),ui.txt("",698,300,580,59,32,ui.PAPER),ui.txt("",698,371,568,126,22,ui.PAPER,0,true),ui.txt("",698,505,330,80,17,ui.MINT,0,true)]
	jump=ui.btn("Bereich öffnen",698,600,287,54,go.bind(ui),ui.GOLD)
	field.text_changed.connect(filter_rows.bind(ui))
	if ui.g.playing: field.text_submitted.connect(func(_value): go(ui))
	filter_rows("",ui)
	field.grab_focus()

func filter_rows(text,ui):
	matches=search(text)
	offset=0
	draw_rows(ui)

func turn(direction,ui):
	offset+=direction*ROWS
	draw_rows(ui)

func draw_rows(ui):
	for i in ROWS:
		rows[i].visible=i+offset<matches.size()
		if rows[i].visible: rows[i].text=TOPICS[matches[i+offset]][0]
	prev.disabled=offset==0
	next.disabled=offset+ROWS>=matches.size()
	count_label.text="%d – %d   /   %d"%( [offset+1,mini(offset+ROWS,matches.size()),matches.size()] ) if matches.size() else "Keine Treffer"
	choose(0,ui)

func choose(row,ui):
	selected=matches[offset+row] if offset+row<matches.size() else -1
	for i in ROWS:
		rows[i].text=("›   " if row==i else "")+TOPICS[matches[offset+i]][0] if rows[i].visible else ""
	var item=TOPICS[selected] if selected>=0 else ["Nichts gefunden","SUCHE","Versuche einen kürzeren Begriff wie „Besen“, „Kasse“ oder „Küche“.","",""]
	details[0].text=item[1]
	details[1].text=item[0]
	details[2].text=item[2].replace("WASD",ui.g.controls.directions())
	details[3].text=""
	draw_model(ui)
	if selected==4:
		var level=clampi(ui.g.state.get("cleaner",0),0,3) if ui.g.playing else 0
		details[3].text=["Besen ab Level 1 für 15 €","Besen vorhanden · Staubsauger ab Level 6 für 145 €","Staubsauger vorhanden · Roboter ab Level 16 für 780 €","Roboter aktiv · G zum Nachsaugen"][level]
	jump.visible=selected>=0 and ((ui.g.playing and item[3]!="") or !ui.g.playing)
	jump.text="Bereich öffnen" if ui.g.playing else "Probeschicht starten"

func draw_model(ui):
	if is_instance_valid(picture): picture.queue_free()
	picture=null
	if selected<0: return
	var source=load("res://"+MODELS[selected])
	var model
	if source is Mesh:
		model=MeshInstance3D.new()
		model.mesh=source
		model.material_override=preload("res://kern/farbe.gd").coat()
	else: model=source.instantiate()
	var bounds=extent(model,Transform3D())
	var holder=Node3D.new()
	holder.add_child(model)
	var size=bounds.size
	# The colours shade everything above the street, so the model hangs just below it.
	model.position-=bounds.get_center()+Vector3.UP*(size.y*.5+.01)
	ui.Preview.draw(ui,holder,1030,478,270,200,-size.y*.5-.01,maxf(size.y*1.12+Vector2(size.x,size.z).length()*.3,Vector2(size.x,size.z).length()*.8),-.5,.3)
	picture=ui.root.get_child(-1)

func extent(node,at):
	var all=AABB()
	if node is MeshInstance3D and node.mesh: all=at*node.mesh.get_aabb()
	for child in node.get_children():
		if !child is Node3D: continue
		var part=extent(child,at*child.transform)
		if part.size!=Vector3.ZERO: all=part if all.size==Vector3.ZERO else all.merge(part)
	return all

func go(ui):
	if !jump.visible or selected<0: return
	if ui.g.playing: ui.g.menu(TOPICS[selected][3])
	else: ui.g.lesson.begin(ui.g)
