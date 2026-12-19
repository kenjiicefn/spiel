extends Control
const P = preload("res://progress.gd")
var choice = -1
const B = preload("res://betrieb.gd")
const F = preload("res://fonts/nunito.ttf")
const INK = "142e29"
const SOFT = "576e65"
const BG = "f4f1e8"
const PAPER = "fffdf7"
const GOLD = "ffbd72"
const GREEN = "206750"
const MINT = "9ce4bd"
const TABS = ["desk", "buy", "team", "expand", "decor", "finance", "journal"]
const LABELS = ["Übersicht", "Einkauf", "Personal", "Ausbau", "Ambiente", "Bilanz", "Stadtplan"]
var g
var root
var signature = ""
var refresh_timer = 0.0
var selected = -1
var status
var paused = false
var selected_market = -1
func setup(parent):
	g = parent
	root = g.panel
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for n in [g.hud, g.tracker]:
		n.position = Vector2(-1500, -1200)
	g.note.position = Vector2(350, 716)
	g.note.size = Vector2(740, 58)
	g.note.add_theme_stylebox_override("normal", style("143a32", 20))
	g.note.add_theme_color_override("font_color", Color(MINT))
	g.hint.position = Vector2(456, 646)
	g.hint.size = Vector2(528, 49)
func style(c, r = 12):
	var s = StyleBoxFlat.new()
	s.bg_color = Color(c)
	s.set_corner_radius_all(r)
	return s
func place(o, x, y, w, h):
	o.position = Vector2(x, y)
	o.size = Vector2(w, h)
	root.add_child(o)
	return o
func box(x, y, w, h, c, r = 14):
	var a = Panel.new()
	a.add_theme_stylebox_override("panel", style(c, r))
	a.mouse_filter = MOUSE_FILTER_IGNORE
	return place(a, x, y, w, h)
func txt(t, x, y, w, h, sz = 20, c = INK, align = 0, wrap = false):
	var a = Label.new()
	a.text = t
	a.add_theme_font_override("font", F)
	a.add_theme_font_size_override("font_size", sz)
	a.add_theme_color_override("font_color", Color(c))
	a.horizontal_alignment = align
	a.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	if wrap: a.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	a.mouse_filter = MOUSE_FILTER_IGNORE
	return place(a, x, y, w, h)
func btn(t, x, y, w, h, cb, color = GREEN, sz = 19, off = false):
	var a = Button.new()
	a.text = t
	a.add_theme_font_override("font", F)
	a.add_theme_font_size_override("font_size", sz)
	var light = color in [GOLD, MINT, BG, PAPER, "e2ebe3", "ede6d7"]
	for k in ["normal", "pressed", "hover", "disabled"]:
		var tone = Color(color)
		if k == "pressed": tone = tone.darkened(0.24)
		if k == "hover": tone = tone.darkened(0.1) if light else tone.lightened(0.14)
		if k == "disabled": tone = Color("eae8df")
		a.add_theme_stylebox_override(k, style(tone, 12))
		a.add_theme_color_override("font_" + ("" if k == "normal" else k + "_") + "color", Color("737b74" if k == "disabled" else (INK if light else PAPER)))
	a.focus_mode = Control.FOCUS_NONE
	a.disabled = off
	a.mouse_default_cursor_shape = CURSOR_ARROW if off else CURSOR_POINTING_HAND
	a.pressed.connect(cb)
	return place(a, x, y, w, h)
func tab(t, x, y, w, h, name, c = GREEN):
	btn(t, x, y, w, h, g.menu.bind(name), c)
func meter(x, y, w, tone, rate):
	box(x, y, w, 8, "e3e7dd", 4)
	if rate > 0: box(x, y, maxf(8, w * minf(1, rate)), 8, tone, 4)
func clear():
	for c in root.get_children():
		root.remove_child(c)
		c.queue_free()
	status = null
func open(name):
	choice = -1
	queue_redraw()
	if name == "journal":
		selected = g.destination if g.destination >= 0 else (12 if g.state.shipment >= 0 else (13 if g.pos.y > 6 else g.job()[0]))
	if name == "market": selected_market = g.target
	refresh()
func key():
	var s = g.state
	return str([s.skills, s.cleared, s.money, s.crew, s.stock, s.pantry, s.shipment, s.carrier, s.pickup, s.sold, s.open, s.runs, s.pricing, s.terrace, s.oven, s.brand, s.strings, s.theme, s.evening])
func refresh():
	clear()
	var name = g.page
	if name == "": return
	signature = key()
	box(0, 0, 1440, 810, "0a1d1b73" if name != "home" else "051d1a23", 0)
	if name in TABS or name == "board":
		shell(name)
		match name:
			"desk": overview()
			"board": board()
			"buy": purchase()
			"team": personnel()
			"expand": expansion()
			"decor": decor()
			"finance": finance()
			"journal": atlas()
	elif name in ["oven", "market"]: station(name)
	else: front(name)
func front(name):
	var dark = "20473e"
	box(55, 58, 502, 690, "0c2723f4", 24)
	box(91, 100, 47, 45, GOLD, 14)
	txt("K", 92, 98, 45, 47, 32, INK, 1)
	txt("K I E Z    /    K A F F E E", 155, 101, 365, 40, 22, PAPER)
	var title = {"slots": "Café auswählen", "home": "Dein Café", "join": "Koop beitreten", "wait": "Verbindung", "pause": "Deine Schicht", "options": "Einstellungen"}[name]
	txt(title, 92, 170, 452, 65, 41, PAPER)
	match name:
		"slots":
			txt("Koop   /   Host" if g.launch_online else "Solo   /   Automatische Speicherung", 94, 238, 431, 32, 18, MINT)
			for i in 3:
				var slot = g.Profiles.load_slot(i)
				var desc = "Neues Café eröffnen"
				if !slot.is_empty():
					desc = slot.get("brand", "Kiez / Kaffee") + "    ·    %d €" % slot.money
				btn("%02d    /    %s" % [i + 1, desc], 92, 297 + i * 86, 428, 68, g.open_slot.bind(i), GOLD if i == 0 else dark, 18)
			txt("In jedem Slot kannst du alleine oder gemeinsam im lokalen Netz weiterspielen.", 94, 568, 413, 76, 17, MINT, 0, true)
			tab("Zurück", 92, 659, 428, 51, "home", dark)
		"home":
			txt("NEUSTADT     /     CAFÉ SIMULATOR", 94, 238, 440, 29, 17, MINT)
			btn("Café öffnen   ·   Solo", 92, 302, 428, 60, g.choose_slot.bind(false), GOLD, 21)
			btn("Koop starten   ·   1 bis 6", 92, 378, 428, 55, g.choose_slot.bind(true), dark)
			tab("Im lokalen Netz beitreten", 92, 445, 428, 55, "join", dark)
			tab("Einstellungen", 92, 512, 428, 55, "options", dark)
			btn("Beenden", 92, 579, 428, 55, g.quit, dark)
			txt("V 0.6     /     CAFÉ-TALENTE", 93, 674, 412, 30, 15, "a2b9ae")
		"pause":
			txt("Koop läuft weiter" if g.online else "Spiel pausiert", 94, 235, 425, 35, 20, MINT)
			btn("Weiter", 92, 297, 428, 52, g.resume, GOLD)
			tab("Cafébüro", 92, 361, 428, 52, "desk", dark)
			tab("Stadtplan & Nebenaufträge", 92, 425, 428, 52, "journal", dark)
			btn("Zurück hinter die Theke", 92, 489, 428, 52, g.reset_position, dark)
			tab("Einstellungen", 92, 553, 428, 52, "options", dark)
			btn("Speichern & Hauptmenü" if g.host else "Verlassen", 92, 617, 428, 52, g.leave, dark)
		"join", "wait":
			if name == "join":
				g.ip = LineEdit.new()
				g.ip.placeholder_text = "Lokale IP des Hosts"
				g.ip.add_theme_font_size_override("font_size", 23)
				place(g.ip, 92, 289, 428, 57)
				g.ip.grab_focus()
				btn("Verbinden", 92, 368, 428, 57, g.join_game, GOLD)
			else: txt("Warte auf das Café …", 92, 289, 428, 60, 21, MINT)
			btn("Zurück", 92, 454, 428, 52, g.leave, dark)
		"options":
			var settings = [["Maus", "mouse", 0.0005, 0.006, 0.0001, 0.0024], ["Sichtfeld", "view", 55.0, 91.0, 1.0, 69.0], ["Musik", "music", 0.0, 1.0, 0.01, 0.16], ["Effekte", "effects", 0.0, 1.0, 0.01, 0.65]]
			for i in 4:
				var entry = settings[i]
				txt(entry[0], 92, 261 + i * 53, 146, 40, 19, PAPER)
				var bar = HSlider.new()
				bar.min_value = entry[2]
				bar.max_value = entry[3]
				bar.step = entry[4]
				bar.value = g.options.get_value("game", entry[1], entry[5])
				bar.value_changed.connect(g.preference.bind(entry[1]))
				place(bar, 249, 270 + i * 53, 264, 31)
			btn("Vollbild umschalten", 92, 480, 428, 50, g.fullscreen, dark)
			txt("WASD laufen   ·   Shift sprinten   ·   E benutzen\nM Cafébüro   ·   Tab Stadtplan   ·   Esc Pause", 92, 549, 442, 61, 17, MINT)
			tab("Zurück", 92, 634, 428, 52, "pause" if g.playing else "home", GOLD)
func shell(name):
	box(56, 42, 1328, 715, BG, 25)
	box(56, 42, 1328, 84, INK, 22)
	box(56, 90, 1328, 36, INK, 0)
	txt("K / K", 87, 53, 92, 60, 28, GOLD)
	for i in TABS.size():
		btn(LABELS[i], 177 + i * 127, 60, 124, 47, g.menu.bind(TABS[i]), GOLD if name == TABS[i] else INK, 18)
	txt("%d €" % g.state.money, 1070, 58, 200, 47, 26, MINT, 2)
	btn("×", 1302, 59, 50, 48, g.resume, "2a4e43", 29)
func header(t, sub):
	txt(t, 94, 144, 758, 52, 34)
	txt(sub, 96, 198, 1220, 33, 19, SOFT)
func supply():
	var s = g.state
	if s.shipment < 0: return "Keine offene Lieferung"
	var name = B.PACKS[s.shipment][0]
	if g.carrying: return "Zum Lager rechts vom Ofen"
	if s.carrier > 0: return "Team bringt die Ware ins Lager"
	if s.pickup >= 0: return "Mika holt " + name
	if s.time >= s.arrival: return name + " liegt vor der Tür"
	return name + " in %d s" % ceili(s.arrival - s.time)
func overview():
	var s = g.state
	header("Schicht %02d   /   %d Gäste heute" % [s.shift, s.daily], "Nach zehn Verkäufen erhältst du einen Bonus. Persönlicher Service bringt zusätzliches Trinkgeld.")
	btn("Laden schließen" if s.open else "Laden öffnen", 1126, 151, 224, 45, g.send.bind(11), GREEN if !s.open else "e2ebe3")
	box(94, 255, 620, 212, PAPER)
	txt("TAGESZIEL", 120, 276, 330, 31, 16, SOFT)
	tab("Tafel   ·   %d P." % P.points(s), 526, 305, 158, 49, "board", GOLD)
	txt("%d / 10 Gäste" % s.daily, 120, 308, 362, 49, 32)
	meter(121, 380, 561, GREEN, s.daily / 10.0)
	txt("Selbst bedient   %d      ·      Umsatz   %d €" % [s.manual, s.sales], 120, 403, 570, 42, 19, SOFT)
	box(734, 255, 612, 212, INK)
	var upcoming = -1
	for i in 3:
		if s.skills[i] and !s.crew[i]: upcoming = i;break
	var item = g.wanted()
	txt("NÄCHSTER SCHRITT", 762, 276, 545, 31, 16, GOLD)
	var heading = "Café ausbauen"
	var goal = "Neue Geräte und Sitzplätze steigern deinen Umsatz."
	var target = "expand"
	if upcoming >= 0:
		var person = B.TEAM[upcoming]
		heading = person[0] + " einstellen"
		goal = "%s   ·   %d €" % [person[1], person[3]]
		target = "team"
	if P.points(s) > 0 or s.skills.count(0) == 16:
		heading = P.status(s)
		goal = "Pro Aufstieg 1 Punkt   ·   %d verfügbar" % P.points(s)
		target = "board"
	if g.biz.missing(s, item) >= 0 or s.shipment >= 0:
		heading = "Wareneingang"
		goal = supply() if s.shipment >= 0 else "Vorrat fehlt für " + g.FOOD[item]
		target = "buy"
	txt(heading, 762, 309, 543, 44, 28, PAPER)
	txt(goal, 762, 358, 565, 34, 18, MINT)
	tab("Ansehen", 762, 404, 166, 43, target, GOLD)
	box(94, 488, 1252, 217, PAPER)
	txt("Bestand", 121, 505, 430, 45, 25)
	for i in 4:
		var x = 122 + i * 307
		txt(B.ING[i], x, 566, 182, 32, 20, SOFT)
		txt(str(s.pantry[i]), x + 170, 566, 90, 32, 21, INK, 2)
		meter(x, 609, 260, "c2663f" if s.pantry[i] < 3 else GREEN, s.pantry[i] / 16.0)
		txt("%d × %s fertig" % [s.stock[i], g.FOOD[i]], x, 638, 289, 35, 17, SOFT)
func purchase():
	var s = g.state
	header("Waren bestellen", "Der Kurier legt deine Bestellung nach %d Sekunden vor dem Eingang ab. Nimm das Paket und bring es ins Lager rechts vom Ofen." % (6 if s.skills[7] else 12))
	for i in 5:
		var p = B.PACKS[i]
		var y = 247 + i * 91
		box(94, y, 800, 80, PAPER)
		txt(p[0], 114, y + 6, 555, 34, 22)
		var info = []
		for j in 4:
			if p[2][j]: info.append("%d %s" % [p[2][j], B.ING[j]])
		txt("   ·   ".join(info), 114, y + 38, 591, 31, 17, SOFT)
		if i == 4 and !s.skills[6]:
			tab("Zur Tafel", 689, y + 15, 182, 49, "board", GOLD)
			continue
		btn("%d €    Bestellen" % p[1], 689, y + 15, 182, 49, g.send.bind(21 + i), GREEN, 18, s.shipment >= 0 or s.money < p[1])
	box(918, 247, 428, 445, INK)
	txt("Lager", 943, 260, 375, 49, 25, PAPER)
	for j in 4:
		txt(B.ING[j], 944, 316 + j * 43, 250, 39, 19, MINT)
		txt(str(s.pantry[j]), 1190, 316 + j * 43, 123, 39, 20, PAPER, 2)
	status = txt(supply(), 944, 508, 377, 71, 20, GOLD, 0, true)
	if g.carrying: btn("Zum Lagerregal", 943, 609, 377, 52, route.bind(14), GOLD)
	elif s.shipment >= 0: btn("Zum Wareneingang", 943, 609, 377, 52, route.bind(12), GOLD)
	elif s.money < 6 and g.biz.missing(s, g.wanted()) >= 0: btn("Kostenlose Starthilfe", 943, 609, 377, 52, g.send.bind(26), GOLD)
	else: tab("Personal organisieren", 943, 609, 377, 52, "team", MINT)
func personnel():
	var s = g.state
	header("Dein Team", "%d Gäste insgesamt   ·   Einmalig einstellen und nach Bedarf pausieren. Lohn fällt nur für erledigte Aufgaben an." % s.sold)
	for i in 3:
		var x = 94 + i * 424
		var m = B.TEAM[i]
		var hired = s.crew[i]
		box(x, 251, 404, 454, PAPER)
		box(x + 24, 280, 63, 63, [GOLD, MINT, "d7cedf"][i], 32)
		txt(m[0][0], x + 24, 279, 63, 63, 29, INK, 1)
		txt(m[0], x + 105, 275, 236, 39, 27)
		txt(m[1], x + 106, 313, 232, 33, 18, SOFT)
		txt(m[4], x + 25, 364, 348, 107, 20, INK, 0, true)
		var enabled = s.skills[i] > 0
		var state = ["Verfügbar" if enabled else "Noch gesperrt", "Im Dienst", "In Pause"][hired]
		txt(state, x + 25, 488, 349, 38, 21, GREEN)
		meter(x + 25, 543, 354, GREEN, 1.0 if enabled else 0.0)
		txt("%d Aufgaben erledigt" % s.staff_tasks[i] if hired else "Einstellung   ·   %d €" % m[3], x + 25, 555, 345, 34, 17, SOFT)
		if !enabled:
			tab("Zur Tafel", x + 25, 620, 354, 56, "board", GOLD)
			continue
		btn(["Einstellen   ·   %d €" % m[3], "Pause starten", "Weiterarbeiten"][hired], x + 25, 620, 354, 56, g.send.bind(18 + i), GREEN if hired != 1 else "e2ebe3", 19, !enabled or ( !hired and s.money < m[3]))
func expansion():
	header("Café ausbauen", "Jede Anschaffung bleibt dauerhaft in deinem Café. Der Umbau ist sofort fertig.")
	for i in 6:
		var upgrade = B.EXPAND[i]
		var owned = g.state[upgrade[4]]
		var x = 94 + (i % 3) * 424
		var y = 251 + floori(i / 3.0) * 235
		box(x, y, 404, 214, PAPER)
		txt(upgrade[1], x + 24, y + 18, 350, 48, 25)
		txt(upgrade[2], x + 24, y + 67, 360, 46, 18, SOFT, 0, true)
		if !g.state.skills[P.node(upgrade[0])]:
			tab("Zur Tafel   ·   1 Punkt", x + 23, y + 139, 356, 51, "board", GOLD)
			continue
		btn("Eingerichtet" if owned else "Kaufen   ·   %d €" % upgrade[3], x + 23, y + 139, 356, 51, g.send.bind(upgrade[0]), GREEN, 19, owned or g.state.money < upgrade[3])
func finance():
	var s = g.state
	header("Kassenbuch", "Der Preis bestimmt, wie lange es bis zum nächsten Gast dauert. Schneller persönlicher Service bringt bis zu 3 € Trinkgeld.")
	for i in 3:
		var x = 94 + 424 * i
		box(x, 248, 405, 132, PAPER)
		txt(["Hauspreis", "Standard", "Spezialität"][i], x + 21, 261, 218, 40, 23)
		txt(["Listenpreis  ·  2,4 s", "+1 €  ·  4 s", "+3 €  ·  7 s"][i], x + 21, 313, 231, 39, 19, SOFT)
		btn("Aktiv" if s.pricing == i else "Wählen", x + 245, 291, 138, 48, g.send.bind(27 + i), MINT if s.pricing == i else GREEN)
	for i in 2:
		var x = 94 + i * 636
		box(x, 401, 615, 302, PAPER)
		if i == 1 and s.report.is_empty():
			txt("Erster Abschluss", x + 24, 425, 549, 37, 24)
			txt("Nach zehn Verkäufen siehst du hier das Ergebnis der letzten Schicht.", x + 24, 488, 530, 94, 20, SOFT, 0, true)
			continue
		var r = s.report if i else [s.shift, s.sales, s.expenses, s.payroll, 0, s.manual]
		txt(("Abschluss" if i else "Laufend") + "   /   Schicht %02d" % r[0], x + 24, 420, 550, 39, 24)
		for j in 5:
			txt(["Einnahmen", "Einkauf & Ausbau", "Löhne", "Bonus", "Ergebnis"][j], x + 24, 473 + j * 39, 337, 36, 18, SOFT)
			txt("%+d €" % [r[1], - r[2], - r[3], r[4], r[1] - r[2] - r[3] + r[4]][j], x + 340, 473 + j * 39, 243, 36, 20, GREEN, 2)
func choose(j):
	selected = j
	refresh()
func route(j):
	g.destination = j
	g.guide.calculate(j)
	g.resume()
func atlas():
	var task = g.job()
	var s = g.state
	var nav = g.guide
	nav.calculate(selected)
	var map = place(Control.new(), 78, 143, 830, 606)
	map.draw.connect(nav.map_draw.bind(map))
	for j in [5, 6, 7, 8, 9, 10, 11, 13]:
		var p = nav.xy(nav.GOALS[j])
		var hit = Button.new()
		hit.flat = true
		hit.focus_mode = Control.FOCUS_NONE
		hit.mouse_default_cursor_shape = CURSOR_POINTING_HAND
		hit.tooltip_text = nav.TITLES[j]
		hit.pressed.connect(choose.bind(j))
		hit.position = p - Vector2(39, 44 if j in [10, 13] else 16)
		hit.size = Vector2(77, 60)
		map.add_child(hit)
	txt("Weg planen", 937, 147, 400, 47, 30)
	txt("Wähle ein Ziel auf der Karte.", 938, 196, 401, 32, 18, SOFT)
	box(936, 248, 420, 163, PAPER)
	txt(nav.TITLES[selected], 954, 262, 282, 37, 23)
	txt("%d m" % ceili(nav.metres), 1224, 262, 113, 37, 19, GREEN, 2)
	btn("Route starten", 954, 309, 212, 44, route.bind(selected))
	btn("Beenden", 1175, 309, 160, 44, route.bind(-1), "e2ebe3")
	btn("Café", 954, 361, 123, 40, choose.bind(13), "e2ebe3", 17)
	btn("Wareneingang", 1088, 361, 246, 40, choose.bind(12), "e2ebe3", 17)
	box(936, 428, 420, 297, INK)
	txt("NEBENAUFTRAG     /     %d €" % task[3], 955, 441, 378, 29, 16, GOLD)
	txt(task[4], 955, 475, 382, 35, 23, PAPER)
	txt(task[5], 955, 514, 378, 88, 17, PAPER, 0, true)
	txt("%d / %d × %s   ·   %s" % [s.stock[task[1]], task[2], g.FOOD[task[1]], g.NAMES[task[0]]], 955, 605, 393, 42, 18, MINT)
	btn("Auftragsziel zeigen", 954, 657, 382, 47, choose.bind(task[0]), GOLD)
func station(name):
	var oven = name == "oven"
	var s = g.state
	var i = selected_market
	box(447, 171, 546, 469, BG, 22)
	txt("Backstube" if oven else g.NAMES[i], 480, 200, 401, 59, 32)
	txt("%d €" % s.money, 825, 201, 133, 56, 22, GREEN, 2)
	if oven:
		txt("Teig   %d       Käse   %d" % [s.pantry[2], s.pantry[3]], 481, 272, 477, 37, 20, SOFT)
		btn("Croissant backen   ·   1 Teig", 481, 334, 476, 62, cook.bind(2))
		if !s.skills[3]: tab("Kontaktgrill   ·   Zur Tafel", 481, 412, 476, 62, "board", GOLD)
		else: btn("Toast   ·   1 Teig + 1 Käse" if s.oven else "Kontaktgrill kaufen   ·   35 €", 481, 412, 476, 62, cook.bind(3 if s.oven else 7))
	else:
		var task = g.job()
		var active = task[0] == i
		txt("Lieferung   ·   %d × %s" % [task[2], g.FOOD[task[1]]] if active else "Kein Auftrag an diesem Ort", 481, 272, 477, 37, 20, SOFT)
		if active: btn("Ausliefern   +%d €" % task[3], 481, 334, 476, 62, g.deliver.bind(i))
		else: tab("Zum Stadtplan", 481, 334, 476, 62, "journal")
		if i >= 9: btn(["14 Milch", "18 Bohnen", "15 Teig + 8 Käse"][i - 9] + "   ·   %d €" % ([6, 8, 7][i - 9] - 2 * s.skills[8]), 481, 412, 476, 62, cook.bind(14 + i - 9))
	btn("Zurück", 481, 543, 476, 56, g.resume, "e2ebe3")
func cook(i):
	g.send(i)
	g.resume()
func step(dt):
	refresh_timer -= dt
	if g.page == "":
		queue_redraw()
	elif g.page in TABS or g.page in ["market", "oven", "board"]:
		if refresh_timer < 0:
			refresh_timer = 0.3
			if key() != signature and !(get_viewport().gui_get_focus_owner() is LineEdit): refresh()
			elif is_instance_valid(status): status.text = supply()
func tag(x, y, w, h, t, c, sz = 18):
	draw_string(F, Vector2(x, y + h * 0.5 + sz * 0.34), t, HORIZONTAL_ALIGNMENT_LEFT, w, sz, Color(c))
func _draw():
	if !g.playing or g.page != "": return
	var s = g.state
	var w = g.wanted()
	var wait = g.biz.interval(s) - (s.time - s.last)
	var text = "Geschlossen"
	var info = "Im Cafébüro wieder öffnen"
	var col = MINT
	if s.open:
		text = g.order_name()
		var miss = g.biz.missing(s, w)
		if wait > 0: info = "Nächster Gast in %.1f s" % wait
		elif s.stock[w] > 0: info = "Bereit   ·   An der Kasse servieren"
		elif s.jobs[w] > 0: info = "Zubereitung   ·   %.1f s" % s.jobs[w]
		elif miss >= 0:
			info = B.ING[miss] + " fehlt   ·   Cafébüro"
			col = GOLD
		else: info = ["Espressomaschine", "Milchkaffeemaschine", "Backofen", "Backofen"][w]
		if g.basket().size() > 1 and !s.stock[w] and wait <= 0: info = g.FOOD[w] + "   ·   " + info
	draw_style_box(style("102c26ec", 17), Rect2(25, 23, 373, 99))
	tag(48, 31, 244, 41, text, PAPER, 21 if text.length() > 14 else 26)
	tag(48, 75, 324, 33, info, col, 17)
	if s.open: tag(299, 35, 89, 34, "%d €" % g.offer(), GOLD, 21)
	var x = size.x - 364
	draw_style_box(style("102c26ec", 17), Rect2(x, 23, 338, 108))
	tag(x + 18, 31, 140, 38, "%d €" % s.money, GOLD, 24)
	tag(x + 143, 33, 196, 37, "Schicht %02d   ·   %d/10" % [s.shift, s.daily], PAPER, 17)
	draw_style_box(style("3b5b51", 4), Rect2(x + 18, 110, 300, 6))
	tag(x + 18, 68, 307, 31, P.status(s) + "   ·   %d P." % P.points(s), MINT, 16)
	if P.fraction(s) > 0: draw_style_box(style(MINT, 4), Rect2(x + 18, 110, 300 * P.fraction(s), 6))
	if s.shipment >= 0:
		draw_style_box(style("102c26ed", 12), Rect2(25, 130, 373, 49))
		tag(44, 134, 335, 40, supply(), GOLD, 17)
	var i = g.target
	if i in [0, 1] and s.jobs[i] > 0:
		var ratio = 1.0 - s.jobs[i] / maxf(0.01, s.lengths[i])
		draw_style_box(style(INK, 15), Rect2(500, 544, 440, 92))
		tag(523, 552, 411, 39, "Extraktion   ·   " + (("Perfekt" if s.precision[i] else "Standard") if s.attempt[i] else "Im grünen Bereich antippen"), PAPER, 17)
		draw_style_box(style("55655f", 7), Rect2(522, 605, 396, 10))
		draw_style_box(style(MINT, 5), Rect2(720, 605, 127, 10))
		draw_circle(Vector2(522 + clampf(ratio, 0.0, 1.0) * 396, 610), 9, Color(GOLD))
	var mid = size * 0.5
	draw_circle(mid, 3.8, Color("132d28aa"))
	draw_circle(mid, 2.1, Color(PAPER))
func decor():
	var s = g.state
	header("Dein Café", "Der Name erscheint über dem Eingang, an der Preistafel und auf den Kundendisplays.")
	box(94, 247, 1252, 104, PAPER)
	var entry = LineEdit.new()
	entry.text = s.brand
	entry.max_length = 18
	entry.editable = g.host
	entry.add_theme_font_override("font", F)
	entry.add_theme_font_size_override("font_size", 22)
	entry.add_theme_stylebox_override("normal", style("e2ebe3"))
	entry.add_theme_color_override("font_color", Color(INK))
	entry.add_theme_color_override("caret_color", Color(INK))
	entry.alignment = HORIZONTAL_ALIGNMENT_CENTER
	entry.text_submitted.connect(g.rename_shop)
	place(entry, 118, 271, 506, 55)
	btn("Name ändern" if g.host else "Nur Host", 647, 271, 216, 55, func(): g.rename_shop(entry.text), GREEN, 18, !g.host)
	btn("Tageslicht" if s.evening else "Abendlicht", 893, 271, 194, 55, g.send.bind(44), INK)
	btn("Lichter montiert" if s.strings else "Lichter  ·  24 €", 1106, 271, 215, 55, g.send.bind(45), GOLD, 18, s.strings or s.money < 24)
	var palette = [["244b43", "a46c41", "ac5c38"], ["6c312b", "bd744e", "e3c9a8"], ["1c354e", "81644d", "627386"]]
	for i in 3:
		var x = 94 + i * 424
		box(x, 378, 404, 316, PAPER)
		for j in 3: box(x + 24 + 122 * j, 402, 110, 112, palette[i][j], 14)
		txt(["Kiezklassiker", "Terrakotta", "Hafenblau"][i], x + 26, 536, 345, 44, 25)
		btn("Ausgewählt" if s.theme == i else "Übernehmen", x + 24, 611, 357, 55, g.send.bind(41 + i), MINT if s.theme == i else GREEN)

func choose_skill(id):
	choice = id if choice != id else -1
	refresh()
func spend(id):
	choice = -1
	g.send(48 + id)
func board():
	var s = g.state
	var free = P.points(s)
	txt("Freischalttafel", 92, 144, 394, 54, 34)
	txt(P.status(s), 513, 147, 455, 49, 22, GREEN)
	meter(514, 198, 376, GREEN, P.fraction(s))
	box(1057, 149, 287, 56, INK)
	txt("%d Punkte verfügbar" % free, 1057, 149, 287, 56, 21, GOLD, 1)
	txt("Gast +10 XP    /    Tisch +5    /    Schicht +20    /    Auftrag +25      ·      Pro Aufstieg ein Punkt. Käufe kosten zusätzlich Geld.", 93, 218, 1260, 34, 17, SOFT)
	for col in 4:
		var x = 92 + col * 317
		box(x, 266, 302, 395, INK, 17)
		txt(P.PATHS[col], x + 16, 274, 265, 40, 22, GOLD, 1)
		for j in 4:
			var master = j == 3
			var id = 12 + col if master else col * 3 + j
			var data = P.MASTER[col] if master else P.NODES[id]
			var y = 321 + j * 83
			var bought = s.skills[id]
			var full = bought >= (data[2] if master else 1)
			var available = P.ready(s, id)
			var title = data[0] + ("   %d/%d" % [bought, data[2]] if master else ("   ✓" if full else ""))
			var tile = btn("", x + 12, y, 278, 74, choose_skill.bind(id), GOLD if choice == id else (MINT if full else (PAPER if available else "e2ebe3")))
			tile.tooltip_text = data[1]
			txt(title, x + 19, y + 6, 264, 31, 19, INK, 1)
			txt(data[1] if available or full else "Erst alle drei oben freischalten", x + 16, y + 35, 270, 31, 15, SOFT, 1)
	var desc = "Wähle ein Talent. Die ersten drei jeder Spalte sind frei wählbar."
	if !g.host: desc = "Nur der Host kann gemeinsame Punkte ausgeben."
	elif choice >= 0:
		var data = P.NODES[choice] if choice < 12 else P.MASTER[choice - 12]
		desc = data[0] + "   ·   " + data[1]
		if !P.ready(s, choice): desc += "   ·   " + ("Bereits freigeschaltet" if s.skills[choice] else "Gesperrt")
	txt(desc, 95, 674, 899, 51, 17, INK)
	btn("1 Punkt einsetzen", 1044, 675, 299, 48, spend.bind(choice), GREEN, 18, !g.host or choice < 0 or free < 1 or !P.ready(s, choice))
