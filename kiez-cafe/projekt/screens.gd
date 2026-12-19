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
	if name=="home": cart.fill(0)
	if name == "journal":
		selected = g.destination if g.destination >= 0 else (12 if g.state.shipment >= 0 else (13 if g.pos.y > 6 else g.job()[0]))
	if name == "market": selected_market = g.target
	refresh()
func key():
	var s = g.state
	return str([s.free_pos,s.turns,s.licences,s.furniture,s.special_sales,s.permits,s.layout,s.skills, s.cleared, s.day,s.minute>=1200,s.money, s.crew, s.stock, s.pantry, s.shipment, s.carrier, s.pickup, s.sold, s.open, s.runs, s.pricing, s.terrace, s.oven, s.brand, s.strings, s.theme, s.evening])
func refresh():
	clear()
	var name = g.page
	if name == "": return
	signature = key()
	box(0, 0, 1440, 810, "0a1d1b73" if name != "home" else "051d1a23", 0)
	if name in TABS or name in ["board","projects","layout","atelier","recipes","baking","depot","plan"]:
		shell(name)
		match name:
			"desk": overview()
			"atelier": design_shop()
			"plan": design_plan()
			"recipes","baking": recipes(name=="baking")
			"depot": depot()
			"board": board()
			"layout": layout()
			"projects": projects()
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
			txt("ATELIER     /     CAFÉ-TALENTE", 93, 674, 412, 30, 15, "a2b9ae")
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
	var name = s.package_name
	if g.carrying: return "Ins Lager hinter dem Ofen"
	if s.carrier > 0: return "Team bringt die Ware ins Lager"
	if s.pickup >= 0: return "Mika holt " + name
	if s.time >= s.arrival: return name + " liegt vor der Tür"
	return name + " in %d s" % ceili(s.arrival - s.time)
func overview():
	var s = g.state
	header("Schicht %02d   /   %d von 10 Gästen" % [s.shift, s.daily], "Nach zehn Verkäufen erhältst du einen Bonus. Persönlicher Service bringt zusätzliches Trinkgeld.")
	btn("Laden schließen" if s.open else ("Nächster Tag" if s.minute>=1200 else "Laden öffnen"), 1126, 151, 224, 45, g.send.bind(11), GREEN if !s.open else "e2ebe3")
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
	tab("Deko bestellen",824,502,222,45,"atelier",GOLD)
	tab("Neue Rezepte",1063,502,250,45,"recipes")
	txt("Bestand", 121, 505, 430, 45, 25)
	for i in 4:
		var x = 122 + i * 307
		txt(B.ING[i], x, 566, 182, 32, 20, SOFT)
		txt(str(s.pantry[i]), x + 170, 566, 90, 32, 21, INK, 2)
		meter(x, 609, 260, "c2663f" if s.pantry[i] < 3 else GREEN, s.pantry[i] / 16.0)
		txt("%d × %s fertig" % [s.stock[i], g.FOOD[i]], x, 638, 289, 35, 17, SOFT)
var cart=[0,0,0,0,0,0,0,0]
var aisle=0
func change_cart(id,amount):
	cart[id]=clampi(cart[id]+amount,0,9)
	refresh()
func select_aisle(index):
	aisle=index
	refresh()
func empty_cart():
	cart.fill(0)
	refresh()
func purchase():
	var s=g.state
	var total=g.biz.quote(cart)
	txt("Einkauf",94,143,315,57,35)
	for j in 3:
		btn(["Sortiment","Vorratspakete","Warenkorb"][j],429+j*190,151,179,46,select_aisle.bind(j),INK if aisle==j else "e2ebe3",17)
	txt("Bestand     ·     %d Bohnen      /      %d Milch      /      %d Teig      /      %d Käse"%s.pantry,95,205,1080,35,18,SOFT)
	var ids=[[1,2,5,6],[0,3,4,7],[]][aisle]
	if aisle==2:
		for j in cart.size():
			if cart[j]>0: ids.append(j)
		if !ids.size(): txt("Noch keine Artikel ausgewählt",118,334,648,43,22,SOFT)
	for k in ids.size():
		var i=ids[k]
		var item=B.PACKS[i]
		var x=94+k%2*405
		var y=249+floori(k/2.)*(113 if aisle==2 else 225)
		var short=aisle==2
		box(x,y,391,104 if short else 210,PAPER)
		box(x+15,y+16,8,27,["bd7547","774436","72a9b5","c89c53","306552","cca468","e9b23e","934535"][i],4)
		txt(item[0],x+34,y+10,258,37,20)
		txt("%d €"%item[1],x+277,y+10,97,37,21,GREEN,2)
		if !short:
			var parts=[]
			for j in 4:
				if item[2][j]: parts.append("%d %s"%[item[2][j],B.ING[j]])
			txt("  ·  ".join(parts),x+22,y+54,350,68,17,SOFT,0,true)
		var by=y+(50 if short else 146)
		if i==4 and !s.skills[6]:
			tab("Großhandel freischalten",x+22,by,345,44,"board",GOLD)
		else:
			btn("−",x+21,by,53,43,change_cart.bind(i,-1),"e2ebe3",24,cart[i]==0)
			txt(str(cart[i]),x+75,by,59,43,20,INK,1)
			btn("+",x+136,by,54,43,change_cart.bind(i,1),GREEN,23,cart[i]>=9)
			txt("%d €"%[item[1]*cart[i]],x+208,by,158,43,19,SOFT,2)
	box(915,249,433,436,INK)
	txt("Warenkorb",942,268,292,44,26,PAPER)
	txt("%d €"%total[1],1190,268,129,44,26,GOLD,2)
	for j in 4:
		txt(B.ING[j],942,330+j*34,195,31,18,MINT)
		txt("+%d"%total[2][j],1168,330+j*34,147,31,18,PAPER,2)
	status=txt(supply() if s.shipment>=0 else "Lieferung in %d s   ·   frei Haus"%(6 if s.skills[7] else 12),942,471,390,58,18,GOLD,0,true)
	if s.shipment>=0:
		btn("Route zum Lager" if g.carrying else "Zur Haustür",942,546,378,54,route.bind(14 if g.carrying else 12),GOLD)
	elif s.money<6 and g.biz.missing(s,g.wanted())>=0:
		btn("Starthilfe",942,546,378,54,g.send.bind(26),GOLD)
	else:
		btn("Bestellen   ·   %d €"%total[1],942,546,378,54,g.checkout,GOLD,19,total[1]<=0 or s.money<total[1])
	btn("Warenkorb leeren",942,617,378,44,empty_cart,"285449",17)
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
		var first=[2,4,7][i]
		var state = ["Verfügbar" if enabled else "Noch gesperrt", "Im Dienst", "In Pause"][hired]
		txt(state, x + 25, 488, 349, 38, 21, GREEN)
		meter(x + 25, 543, 354, GREEN, 1.0 if enabled else 0.0)
		txt("%d Aufgaben erledigt" % s.staff_tasks[i] if hired else "Einstellung   ·   %d €" % m[3], x + 25, 555, 345, 34, 17, SOFT)
		if !enabled:
			tab("Zur Tafel", x + 25, 620, 354, 56, "board", GOLD)
			continue
		if !hired and s.day<first:
			btn("Ab Tag %d"%first,x+25,620,354,56,g.resume,GREEN,19,true)
			continue
		btn(["Einstellen   ·   %d €" % m[3], "Pause starten", "Weiterarbeiten"][hired], x + 25, 620, 354, 56, g.send.bind(18 + i), GREEN if hired != 1 else "e2ebe3", 19, !enabled or ( !hired and s.money < m[3]))
func expansion():
	tab("Möbel stellen",1100,150,240,46,"layout",GOLD)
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
	for j in [5, 6, 7, 8, 9, 10, 11, 13,15,16]:
		if j>=15 and !s.permits[j-15]: continue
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
		tab("Donuts & Patisserie",481,485,476,47,"baking",GOLD)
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
		if i == 8: tab("Markteinkauf",481,412,476,62,"depot",GOLD)
		if i >= 9: btn(["14 Milch", "18 Bohnen", "15 Teig + 8 Käse"][i - 9] + "   ·   %d €" % ([6, 8, 7][i - 9] - 2 * s.skills[8]), 481, 412, 476, 62, cook.bind(14 + i - 9))
	btn("Zurück", 481, 543, 476, 56, g.resume, "e2ebe3")
func cook(i):
	g.send(i)
	g.resume()
func step(dt):
	refresh_timer -= dt
	if g.page == "":
		queue_redraw()
	elif g.page in TABS or g.page in ["market", "oven", "board","projects","layout","atelier","recipes","baking","depot","plan"]:
		if refresh_timer < 0:
			refresh_timer = 0.3
			if key() != signature and !(get_viewport().gui_get_focus_owner() is LineEdit): refresh()
			elif g.state.shipment>=0 and is_instance_valid(status): status.text = supply()
func tag(x, y, w, h, t, c, sz = 18):
	draw_string(F, Vector2(x, y + h * 0.5 + sz * 0.34), t, HORIZONTAL_ALIGNMENT_LEFT, w, sz, Color(c))
func _draw():
	if !g.playing or g.page != "": return
	var s = g.state
	var w = g.wanted()
	var wait = s.arrive-s.time
	var text = "Geschlossen"
	var info = "Im Cafébüro wieder öffnen"
	var col = MINT
	if s.open:
		text = g.order_name()
		var miss = g.biz.missing(s, w)
		if wait > 0: text="Geöffnet"; info="Zeit für Vorbereitungen"
		elif s.stock[w] > 0: info = "Bereit   ·   An der Kasse servieren"
		elif s.jobs[w] > 0: info = "Zubereitung   ·   %.1f s" % s.jobs[w]
		elif miss >= 0:
			info = B.ING[miss] + " fehlt   ·   Cafébüro"
			col = GOLD
		else: info = ["Espressomaschine", "Milchkaffeemaschine", "Backofen", "Backofen"][w] if w<4 else "Ofen   ·   Donuts & Patisserie"
		if g.basket().size() > 1 and !s.stock[w] and wait <= 0: info = g.FOOD[w] + "   ·   " + info
	draw_style_box(style("102c26ec", 17), Rect2(25, 23, 373, 99))
	tag(48, 31, 244, 41, text, PAPER, 21 if text.length() > 14 else 26)
	tag(48, 75, 324, 33, info, col, 17)
	if s.open and wait<=0: tag(299, 35, 89, 34, "%d €" % g.offer(), GOLD, 21)
	var x = size.x - 364
	draw_style_box(style("102c26ec", 17), Rect2(x, 23, 338, 108))
	tag(x + 18, 31, 140, 38, "%d €" % s.money, GOLD, 24)
	tag(x + 143, 33, 196, 37, "Tag %d   ·   %02d:%02d" % [s.day,int(s.minute/60),int(s.minute)%60], PAPER, 17)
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
	tab("Deko & Einrichtung",1065,150,275,45,"atelier",GOLD)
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
	tab("Projekte",898,151,145,49,"projects",GOLD)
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

func projects():
	var s=g.state
	header("Projekte   /   %d Punkte"%P.points(s),"Jedes Projekt kostet einen Talentpunkt und den angegebenen Betrag. Jan lässt eine Portion für den Laden übrig.")
	tab("Zur Tafel",1110,150,235,48,"board",GOLD)
	for i in 6:
		var plan=B.PLANS[i]
		var x=94+(i%3)*424
		var y=251+floori(i/3.)*235
		box(x,y,404,214,PAPER)
		txt(plan[0],x+24,y+18,350,48,25)
		txt(plan[1],x+24,y+67,360,61,17,SOFT,0,true)
		var off=!g.host or s.permits[i] or s.day<plan[2] or s.money<plan[3] or P.points(s)<1
		btn("Aktiv" if s.permits[i] else "Tag %d   ·   1 Punkt + %d €"%[plan[2],plan[3]],x+24,y+145,356,49,g.send.bind(72+i),GREEN,18,off)
func layout():
	header("Möbel stellen","Freie Tischgruppen im Hauptraum lassen sich in 25-cm-Schritten seitlich verschieben. Im Koop baut der Host um.")
	tab("Zum Ausbau",1110,150,235,48,"expand",GOLD)
	for i in 4:
		var x=100+i%2*635
		var y=249+floori(i/2.)*225
		box(x,y,595,200,PAPER)
		txt(["Links · Theke","Rechts · Theke","Links · Fenster","Rechts · Fenster"][i],x+25,y+21,400,41,23)
		txt("Belegt" if g.state.tables[i]>=0 else "%+d cm zur Wand"%(25*g.state.layout[i]),x+25,y+68,414,32,18,SOFT)
		for j in 2:
			btn(["Zur Mitte","Zur Wand"][j],x+24+j*278,y+119,260,53,g.send.bind(64+i*2+j),GREEN,18,!g.host or g.state.tables[i]>=0 or g.state.layout[i]==[-3,2][j])

const Shop=preload("res://sortiment.gd")
var selected_decor=0
func inspect_decor(i):
	selected_decor=i
	refresh()

func design_shop():
	var s=g.state
	header("Wohnstudio","Bestellen, vor dem Café abholen und am Lagerregal einräumen. Danach wählt der Host den Standort.")
	tab("Tische umstellen",1102,147,231,46,"layout",GOLD)
	for i in 6:
		var y=247+i*76
		var loc=s.furniture[i]
		var line="Frei platziert" if loc==6 else Shop.SITES[loc] if loc>=0 else ("Im Lager" if loc==-1 else ("Bestellt" if s.furnishing==i else "%d €"%Shop.DECOR[i][1]))
		btn(Shop.DECOR[i][0]+"     ·     "+line,94,y,510,64,inspect_decor.bind(i),GREEN if i==selected_decor else PAPER,20)
	var id=selected_decor
	var item=Shop.DECOR[id]
	var owned=s.furniture[id]>=-1
	box(628,247,716,452,INK)
	txt(item[0],657,265,580,46,29,PAPER)
	status=txt(supply() if s.shipment>=0 else "Kostenlose Lieferung bis zur Ladentür",657,321,652,40,18,GOLD)
	for i in 6:
		var used=i in s.furniture
		var here=s.furniture[id]==i
		btn(Shop.SITES[i]+("  •" if here else ""),656+330*(i%2),382+65*floori(i/2.),314,53,g.send.bind(111+id*7+i),MINT if here else GREEN,18,!g.host or !owned or used)
	if owned:
		tab("Grundriss öffnen",656,604,305,57,"plan",MINT)
		btn("Zurück ins Lager",970,604,330,57,g.send.bind(110+7*id),GOLD,20,!g.host or s.furniture[id]<0)
	else:
		btn("Bestellt" if s.furnishing==id else "Bestellen    ·    %d €"%item[1],656,604,644,57,g.send.bind(100+id),GOLD,20,!g.host or s.shipment>=0 or s.money<item[1])

func recipes(at_oven):
	var s=g.state
	header("Patisserie   /   %d Gäste bedient"%s.sold,"Je 10 verkaufte Stück steigt der Preis der Sorte um 1 € bis maximal +3 €. Gebacken wird am Ofen.")
	if at_oven: tab("Zur Backstube",1105,148,235,45,"oven",GOLD)
	for j in 4:
		var t=Shop.TREATS[j]
		var x=94+635*(j%2)
		var y=248+231*floori(j/2.)
		box(x,y,615,213,PAPER)
		txt(t[0],x+22,y+12,345,42,26)
		txt("%d € / Stück"%g.biz.income(s,j+4),x+376,y+12,214,42,20,GREEN,2)
		txt(t[3],x+23,y+54,545,33,18,SOFT)
		if !s.licences[j]:
			meter(x+24,y+105,559,GREEN,float(s.sold)/t[1])
			btn("Ab %d Gästen   ·   Rezept für %d €"%(t.slice(1,3)),x+24,y+138,563,53,g.send.bind(80+j),GOLD,19,!g.host or s.sold<t[1] or s.money<t[2])
		else:
			txt("Verkauft  %d     /     Fertig  %d"%[s.special_sales[j],s.stock[j+4]],x+24,y+91,559,32,18,GREEN)
			if at_oven: btn("Backen",x+24,y+138,563,53,cook.bind(84+j),GREEN)
			else: txt("Freigeschaltet   ·   Am Ofen zubereiten",x+24,y+138,552,53,19,GREEN)

func depot():
	header("Depot   /   Supermarkt","Direktkauf an der Kasse. Die Zutaten kommen sofort ins Café.")
	for j in 3:
		var x=94+423*j
		box(x,253,404,379,PAPER)
		txt(["Donut-Set","Backtag","Großküche"][j],x+23,278,355,50,27)
		for k in 4:
			txt("%s   × %d"%[B.ING[k],Shop.BUNDLES[j][k]],x+24,340+k*43,355,38,19,SOFT)
		btn("Kaufen   ·   %d €"%Shop.COSTS[j],x+23,541,357,59,cook.bind(88+j),GREEN,19,g.state.money<Shop.COSTS[j])

func design_plan():
	var s=g.state
	var id=selected_decor
	header("Einrichten   /   "+Shop.DECOR[id][0],"Klicke in die helle Fläche, um die Deko zu versetzen. Der Mittelgang bleibt frei. Raster 25 cm.")
	tab("Wohnstudio",1105,148,235,45,"atelier",GOLD)
	var scale_px=54 if s.level else 78
	var width=18 if s.level else 12
	var origin=Vector2(99+6*scale_px,248)
	var plan=box(99,248,width*scale_px,6*scale_px,"e8d7b6",6)
	plan.mouse_filter=Control.MOUSE_FILTER_STOP
	plan.gui_input.connect(plan_click.bind(scale_px,id))
	for k in range(1,width): box(99+k*scale_px,248,1,6*scale_px,"d3bf99",0)
	for k in range(1,6): box(99,248+k*scale_px,width*scale_px,1,"d3bf99",0)
	box(99,248,width*scale_px,.64*scale_px,"c3b497",0)
	box(origin.x-1.42*scale_px,248,2.84*scale_px,6*scale_px,"d4c6a9",0)
	txt("THEKE",origin.x-74,249,148,33,16,INK,1)
	txt("EINGANG",origin.x-74,248+6*scale_px-34,148,32,15,INK,1)
	for p in g.guests.TABLES.slice(0,8 if s.level else 4):
		var mid=origin+p*scale_px
		for side in [-1,1]:
			box(mid.x-.31*scale_px,mid.y+(side*.81-.26)*scale_px,.62*scale_px,.52*scale_px,"987259",7)
		box(mid.x-.54*scale_px,mid.y-.54*scale_px,1.08*scale_px,1.08*scale_px,"804f35",52)
	for i in 6:
		if s.furniture[i]<0: continue
		var point=origin+Shop.point(s,i)*scale_px
		box(point.x-16,point.y-16,32,32,GREEN if i==id else SOFT,15)
		txt(str(i+1),point.x-16,point.y-16,32,32,17,PAPER,1)
	for i in 6:
		btn("%d   %s"%[i+1,Shop.DECOR[i][0]],1094,248+60*i,247,51,pick_plan.bind(i),GREEN if i==id else PAPER,17,s.furniture[i]<-1)
	btn("90° drehen",1094,622,247,58,g.send.bind(152+id),GOLD,19,!g.host or s.furniture[id]<0)

func pick_plan(id):
	selected_decor=id
	refresh()

func plan_click(event,pixels,id):
	if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
		var p=(event.position/pixels-Vector2(6,0)).snapped(Vector2(.25,.25))
		g.message(Shop.custom(g,id,p))
		refresh.call_deferred()
