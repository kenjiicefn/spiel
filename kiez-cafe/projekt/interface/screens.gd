extends Control
const Office=preload("res://interface/buero.gd")
const Preview=preload("res://interface/vorschau.gd")
const P = preload("res://ausbau/progress.gd")
var choice = -1
var academy=false
const B = preload("res://spielsystem/betrieb.gd")
const F = preload("res://fonts/nunito.ttf")
const TITLE=preload("res://fonts/fredoka.ttf")
const INK = "122c29"
const SOFT = "52655f"
const BG = "f3edde"
const PAPER = "ffffff"
const GOLD = "f6bc75"
const GREEN = "206750"
const MINT = "b6dfc9"
const Living=preload("res://interface/zuhause.gd")
const TABS = ["desk", "buy", "team", "expand", "decor", "finance", "journal"]
const LABELS = ["Übersicht", "Einkauf", "Personal", "Ausbau", "Ambiente", "Bilanz", "Stadtplan"]
var g
var figur=preload("res://interface/figur.gd").new()
var koopfigur=preload("res://interface/koopfigur.gd").new()
var root
var signature = ""
var refresh_timer = 0.0
var selected = -1
var status
var desk_time
var paused = false
var selected_market = -1
var customer=-1
var work=preload("res://interface/arbeitsplatz.gd").new()
var tech=preload("res://interface/technik.gd").new()

var look=preload("res://interface/anzeige.gd").new()
const Shopping=preload("res://interface/marktkorb.gd")
var padding=preload("res://interface/gamepad.gd").new()
var table_menu=preload("res://interface/tischkarte.gd").new()
func _input(event):
	if g.page=="table_menu" and table_menu.handle(self,event):
		get_viewport().set_input_as_handled()
		return
	if g.page!="" and padding.handle(self,event):
		get_viewport().set_input_as_handled()
		return
	if event is InputEventJoypadButton and event.pressed and g.page!="" and event.button_index in [JOY_BUTTON_DPAD_DOWN,JOY_BUTTON_DPAD_UP,JOY_BUTTON_DPAD_LEFT,JOY_BUTTON_DPAD_RIGHT]:
		if !get_viewport().gui_get_focus_owner():
			var button=padding.choose(self)
			if button:
				button.grab_focus()
				get_viewport().set_input_as_handled()
				return
	if event is InputEventKey and event.pressed and !event.echo and event.keycode==KEY_C:
		if g.playing and g.page=="marktkorb":
			g.resume()
			get_viewport().set_input_as_handled()
			return
		if g.playing and g.page=="" and !g.lesson.active and !g.build.active and g.get("shops")!=null and !g.shops.pending and !g.shops.cart.is_empty():
			g.menu("marktkorb")
			get_viewport().set_input_as_handled()
			return
	if event is InputEventKey and event.pressed and !event.echo and !g.lesson.active and work.group(work.current)>=0 and g.page in [work.current,"winter"]:
		if event.ctrl_pressed and event.keycode==KEY_K:
			g.menu("finden")
			get_viewport().set_input_as_handled()
			return
		if event.alt_pressed and event.keycode==KEY_LEFT and work.history:
			work.back(self)
			get_viewport().set_input_as_handled()
			return
	if event is InputEventKey and event.pressed and !event.echo and event.keycode==KEY_T:
		if g.playing and g.page=="" and !g.lesson.active and !g.build.active and tech.permitted(g):
			g.menu("technik")
			get_viewport().set_input_as_handled()

func setup(parent):
	koopfigur.name="Koopfigur"
	parent.add_child(koopfigur)
	padding.setup.call_deferred(self)
	g = parent
	root = g.panel
	dress()
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for n in [g.hud, g.tracker]:
		n.position = Vector2(-1500, -1200)
	g.note.position = Vector2(350, 716)
	g.note.size = Vector2(740, 48)
	g.note.add_theme_stylebox_override("normal", style("0e1d1bee", 24))
	g.note.add_theme_color_override("font_color", Color(MINT))
	look.setup(self)
func style(c, r = 12):
	var s = StyleBoxFlat.new()
	s.bg_color = Color(c)
	s.set_corner_radius_all(r)
	return s
# The whole window in menu units. Menus sit in the middle of wider ones.
func whole(): return Rect2(-g.ui.offset,get_viewport_rect().size)
func place(o, x, y, w, h):
	o.position = Vector2(x, y)
	o.size = Vector2(w, h)
	# Labels and buttons grow with their text. Tests compare with the planned field.
	o.set_meta("field",Vector2(w,h))
	root.add_child(o)
	return o
func box(x, y, w, h, c, r = 16):
	var a = Panel.new()
	var face=style(c,mini(r,int(h*.5)))
	# White cards lift a little off the page.
	if c==PAPER and h>40:
		face.shadow_color=Color(.05,.15,.12,.07)
		face.shadow_size=6
		face.shadow_offset=Vector2(0,2)
	a.add_theme_stylebox_override("panel", face)
	a.mouse_filter = MOUSE_FILTER_IGNORE
	return place(a, x, y, w, h)
# Longer words, for instance in another language, get smaller type instead of
# running into their neighbours.
static func fitting(font,t,w,h,sz,wrap):
	t=String(TranslationServer.translate(t))
	var small=maxi(11,roundi(sz*.72))
	while sz>small:
		var need=font.get_multiline_string_size(t,HORIZONTAL_ALIGNMENT_LEFT,w if wrap else -1.,sz)
		if (wrap or need.x<=w) and need.y<=h+sz*.45: break
		sz-=1
	return sz
func txt(t, x, y, w, h, sz = 20, c = INK, align = 0, wrap = false):
	var a = Label.new()
	t=preload("res://kern/sprache.gd").euros(t)
	a.text = t
	var font=TITLE if sz>=28 else F
	a.add_theme_font_override("font",font)
	a.add_theme_font_size_override("font_size",fitting(font,t,w,h,sz,wrap))
	a.add_theme_color_override("font_color", Color(c))
	a.horizontal_alignment = align
	a.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	if wrap: a.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	a.mouse_filter = MOUSE_FILTER_IGNORE
	return place(a, x, y, w, h)
func btn(t, x, y, w, h, cb, color = GREEN, sz = 19, off = false):
	var a = Button.new()
	t=preload("res://kern/sprache.gd").euros(t)
	a.text = t
	var font=TITLE if sz>=28 else F
	a.add_theme_font_override("font",font)
	a.add_theme_font_size_override("font_size",fitting(font,t,w-8,h,sz,false))
	var light = color in ["ffffff","e1efea","f1f5f4","e4f0e9","edf1ef",GOLD, MINT, BG, PAPER, "e2ebe3", "ede6d7"]
	for k in ["normal", "pressed", "hover", "disabled"]:
		var tone = Color(color)
		if k == "pressed": tone = tone.darkened(0.24)
		if k == "hover": tone = tone.darkened(0.1) if light else tone.lightened(0.19)
		if k == "hover" and color==PAPER: tone=Color("f1e4cb")
		if k == "disabled": tone = Color("eae8df" if light or !night() else "19332e")
		a.add_theme_stylebox_override(k, style(tone, mini(11,int(h*.32))))
		a.add_theme_color_override("font_" + ("" if k == "normal" else k + "_") + "color", Color(("737b74" if light or !night() else "6d857b") if k == "disabled" else (INK if light else PAPER)))
	# The marked button keeps its own text colour, white on gold cannot be read.
	a.add_theme_color_override("font_focus_color",Color(INK if light else PAPER))
	var focus_ring=style("00000000",mini(12,int(h*.34)))
	focus_ring.set_border_width_all(3)
	focus_ring.border_color=Color(INK if color==GOLD else "da812a")
	a.add_theme_stylebox_override("focus",focus_ring)
	a.focus_mode = Control.FOCUS_ALL if !off else Control.FOCUS_NONE
	a.disabled = off
	a.mouse_default_cursor_shape = CURSOR_ARROW if off else CURSOR_POINTING_HAND
	a.pressed.connect(cb)
	return place(a, x, y, w, h)
# Pages on dark green instead of the light office paper.
func night(): return g.page in ["home","slots","freunde","lobby","join","wait","pause","options"]

# Sliders and text fields in the colours of the café.
func dress():
	var look=Theme.new()
	look.default_font=F
	var rail=style("0a1c19",5)
	rail.content_margin_top=5
	rail.content_margin_bottom=5
	var filled=style(GOLD,5)
	filled.content_margin_top=5
	filled.content_margin_bottom=5
	look.set_stylebox("slider","HSlider",rail)
	look.set_stylebox("grabber_area","HSlider",filled)
	look.set_stylebox("grabber_area_highlight","HSlider",filled)
	var dot=GradientTexture2D.new()
	dot.width=44
	dot.height=44
	dot.fill=GradientTexture2D.FILL_RADIAL
	dot.fill_from=Vector2(.5,.5)
	dot.fill_to=Vector2(.5,0.)
	dot.gradient=Gradient.new()
	dot.gradient.offsets=PackedFloat32Array([0.,.48,.56,1.])
	dot.gradient.colors=PackedColorArray([Color(PAPER),Color(PAPER),Color(PAPER,0.),Color(PAPER,0.)])
	for name in ["grabber","grabber_highlight","grabber_disabled"]: look.set_icon(name,"HSlider",dot)
	for state in ["normal","focus"]:
		var field=style("0a1c19",9)
		field.content_margin_left=15
		field.content_margin_right=15
		field.set_border_width_all(2)
		field.border_color=Color(GOLD if state=="focus" else "35584f")
		look.set_stylebox(state,"LineEdit",field)
	look.set_color("font_color","LineEdit",Color(PAPER))
	look.set_color("font_placeholder_color","LineEdit",Color("8fa79d"))
	look.set_color("caret_color","LineEdit",Color(GOLD))
	g.panel.theme=look

func tab(t, x, y, w, h, name, c = GREEN):
	btn(t, x, y, w, h, g.menu.bind(name), c)
func meter(x, y, w, tone, rate):
	box(x, y, w, 8, "e3e7dd", 4)
	if rate > 0: box(x, y, maxf(8, w * minf(1, rate)), 8, tone, 4)
func clear():
	for c in root.get_children():
		if tech.preserve(c,g.page):
			continue
		root.remove_child(c)
		c.queue_free()
	status = null
var category=0
var dish=-1
var ticket=[]
var card_page=0
func open(name):
	academy=false
	if name=="table_menu": table_menu.index=0
	# Menus end at y=760, their messages sit below and never cover a button.
	g.note.position=Vector2(350,766 if name!="" else 716)
	g.note.size=Vector2(740,38 if name!="" else 48)
	g.note.add_theme_font_size_override("font_size",17 if name!="" else 19)
	if name=="home":
		recipe_page=0
		phone.seen.clear()
	if name=="figur":
		figur=preload("res://interface/figur.gd").new()
		figur.load_profile()
	if name=="terminal": dish=-1
	choice = -1
	queue_redraw()
	if name=="home": cart.fill(0)
	if name == "journal":
		selected = g.destination if g.destination >= 0 else (12 if g.state.shipment >= 0 else (13 if g.pos.y > 6 else g.job()[0]))
	if name=="pay":
		customer=g.state.sold+g.state.get("lost",0)
		ticket.clear()
		card_page=0
	# Whoever opens the page from elsewhere still aims at a door, a piece of furniture or nothing.
	if name == "market": selected_market = clampi(g.target,0,g.NAMES.size()-1)
	refresh()
func key():
	var s = g.state
	if g.page=="board":
		return str([P.xp(s),s.skills,s.permits,s.mastery,s.get("academy",[]),g.can_manage(4)])
	if g.page=="teamroom":
		return str([s.money>0,s.get("vault",0),s.get("vault_log",[]),s.get("guard_log",[]),s.get("cctv",[]),g.can_manage(1)])
	if g.page=="phone": return phone.key(g)
	if g.page=="technik":
		return str([s.money,s.get("cctv",[]),s.get("exit_scan",false),s.get("scan_count",0),g.can_manage(1),tech.permitted(g)])
	# Keep Blender previews and focused buttons alive while unrelated NPC timers run.
	if g.page=="winter" and winter_tab==3 and work.stock_list in [2,3]:
		return str([s.money,s.day,s.winter.fit,s.get("fruit_lots",{}),s.get("fruit_losses",[]),s.get("fruit",[]),s.get("fruit_menu",{}),g.can_manage(1),preload("res://spielsystem/winter.gd").capacity(s)])
	if g.page=="viertel": return str([s.money,s.day,s.minute>=1200,s.district,s.get("interior",0),s.campaign,s.ad_today,district.live(g)])
	if g.page=="security": return str([s.money,s.get("security",0),s.get("safety_stats",[]),s.get("guard_shift",0),s.get("guard_active",false),s.get("guard_log",[])])
	if g.page=="anliegen" and s.has("bond"): return preload("res://interface/anliegen.gd").key(s,g)
	if g.page=="staedte" and s.has("net"): return preload("res://interface/staedte.gd").key(s,g)
	if g.page=="ereignis" and s.has("event"): return str([s.day,s.event,s.event_log,s.event_next,s.money,g.can_manage(1)])
	if g.page=="besuch" and s.has("net"): return preload("res://interface/besuch.gd").key(g,s)
	if g.page=="brief": return str([s.home.get("post",{}),s.money,g.can_manage(1)])
	if g.page=="erfolge": return str([s.get("awards",{}),s.sold,s.day,s.cleared,s.money])
	if g.page=="abgaben" and s.has("tax_base"): return str([s.day,s.tax_base,s.insured,g.can_manage(1)])
	if g.page in ["richtung","eigenschaften"] and s.has("concept"): return preload("res://interface/konzept.gd").key(s,g)
	if g.page=="netz" and s.has("net"):
		return str([s.net,s.rival,s.branch_goods,s.money,s.van,s.network,s.day,s.minute>=1200.])
	if g.page=="kaffee" and s.has("brewer"):
		return str([s.brewer,s.brewer_own,s.mill,s.mill_own,s.bean,s.grind,s.dose,s.foam,s.shot,s.roaster,s.roast,int(s.time) if s.roasting else 0,s.money,s.device_wear[0],s.device_wear[1],s.weather])
	if g.page=="hausrezept" and s.has("blend"): return str([s.blend,s.blend_name,s.blend_stats,s.pricing,g.can_manage(4)])
	if g.page=="wartung":
		return str([s.money,s.minute>=1200,s.oven,s.machines,s.device_wear,s.jobs.map(func(t): return t>0)])
	if g.page=="schichten" and s.has("leave_until"):
		return str([s.day,s.minute>=1200,s.money,s.roster,s.duty,s.crew,s.care,s.sick,s.leave_until,s.contracts,s.strain,s.stars,s.morale])
	return str([s.get("stories",{}),s.get("logo",0),s.get("paper",0),s.get("wall",0),s.get("floor",0),s.get("fruit",[]),s.get("fruit_menu",{}),s.get("fixtures",{}),s.get("cctv",[]),s.get("extra",[]),s.get("vault",0),s.get("roles",{}),g.poses.keys(),s.get("lost",0),s.get("supplier",0),s.get("network",0),s.get("wear",0),s.get("winter",{}),s.get("care",0),s.get("care_count",0),s.get("stars",[]),s.get("on_tray",[]),s.machines,(s.snack_until if g.host else g.guest_bonus_until)>s.time,s.bath,s.free_pos,s.turns,s.licences,s.furniture,s.special_sales,s.permits,s.layout,s.skills,s.get("goal_count",0),s.get("goal_wins",0),s.xp_credit,s.cleared, s.day,s.minute>=1200,s.money, s.crew, s.stock, s.pantry, s.shipment, s.carrier, s.pickup, s.sold, s.open, s.runs, s.pricing, s.terrace, s.oven, s.brand, s.strings, s.theme, s.evening])
var district=preload("res://interface/kiez.gd").new()
var recipe_page=0
func turn_recipes():
	recipe_page=1-recipe_page
	refresh()

var winter_tab=0
var winter_role=0
func winter_select(i,r):
	winter_tab=i
	if r>=0: winter_role=r
	if g.page=="winter": refresh()
	else: g.menu("winter")

var selected_machine=0
var site_message=""
var phone=preload("res://interface/telefon.gd").new()
func s_management(): return g.state.has("network")
var handbook=preload("res://interface/handbuch.gd").new()
func help_back():
	g.menu(g.previous if g.playing else "home")

func refresh():
	work.visit(self)
	clear()
	padding.after(self)
	var name = g.page
	if name=="table_menu":
		table_menu.show(self)
		return
	if name=="handbook":
		handbook.show(self)
		return
	if name == "": return
	signature=key()
	if name=="viertel" and g.state.has("district"):
		shell("expand")
		district.page(self)
		return
	if name=="finden":
		work.directory(self)
		return
	if name=="technik":
		tech.page(self)
		return
	if name=="phone":
		phone.page(self)
		return
	if name=="terminalbons":
		if !tech.permitted(g):
			g.resume()
			return
		bons.show_page(self)
		return
	if name=="teamroom":
		teamroom()
		return
	if name=="security":
		shell(name)
		security()
		return
	if name=="figur":
		figur.page(self)
		return
	if name=="home":
		Startmenue.landing(self)
		return
	var all=whole()
	# The café behind the title pages stays bright.
	if g.playing: box(all.position.x,all.position.y,all.size.x,all.size.y,"0a1d1b73",0)
	if name in ["anzeige","kaufvertrag","titelseite"]:
		if name=="anzeige": Living.paper(self)
		elif name=="titelseite": Living.front(self)
		else: Living.contract(self)
		return
	if name=="brief":
		Living.letter(self)
		return
	if name=="zuhause":
		shell("journal")
		Living.page(self)
		return
	if name in ["intro","graduation"]:
		g.lesson.dialog(self,name=="graduation")
		return
	if name in ["admin","coffee","oven","pay","abschluss"]:
		counter_page(name)
		return
	if name=="stamm" and g.biz.has_method("guest_card"):
		shell("desk")
		regulars()
		return
	if name=="ereignis" and g.state.has("event"):
		shell("desk")
		preload("res://interface/ereignis.gd").page(self)
		return
	if name=="erfolge" and g.biz.M.get_script_constant_map().has("Awards"):
		shell("desk")
		preload("res://interface/erfolge.gd").page(self)
		return
	if name=="abgaben" and g.state.has("tax_base"):
		shell("finance")
		preload("res://interface/abgaben.gd").page(self)
		return
	if name in ["richtung","eigenschaften"] and g.state.has("concept"):
		shell("expand" if name=="richtung" else "team")
		var pages=preload("res://interface/konzept.gd")
		if name=="richtung": pages.page(self)
		else: pages.talents(self)
		return
	if name=="anliegen" and g.state.has("concept"):
		shell("team")
		preload("res://interface/anliegen.gd").page(self)
		return
	if name=="staedte" and g.state.has("net"):
		shell("journal")
		preload("res://interface/staedte.gd").page(self)
		return
	if name=="besuch" and g.state.has("net"):
		preload("res://interface/besuch.gd").page(self)
		return
	if name=="netz" and g.state.has("net"):
		shell("journal")
		preload("res://interface/netz.gd").page(self)
		return
	if name=="kaffee" and g.state.has("brewer"):
		shell("recipes")
		preload("res://interface/kaffee.gd").page(self)
		return
	if name=="hausrezept" and g.state.has("blend"):
		shell("recipes")
		preload("res://interface/hausrezept.gd").page(self)
		return
	if name=="karriere":
		shell("desk")
		career()
		return
	if name=="winter":
		shell("team")
		preload("res://interface/winterbuero.gd").page(self)
		return
	if name=="marktkorb":
		Shopping.page(self)
		return
	if name=="rechte" and g.has_method("toggle_role"):
		shell("finance")
		permissions()
		return
	if name=="wartung" and g.state.has("leave_until"):
		shell("finance")
		preload("res://interface/betriebsbuch.gd").maintenance(self)
		return
	if name=="schichten" and g.state.has("roster"):
		shell("finance")
		preload("res://interface/betriebsbuch.gd").shifts(self)
		return
	if name=="leitung" and s_management():
		shell("finance")
		preload("res://interface/betriebsbuch.gd").page(self)
		return
	if name=="stellplan":
		g.Ausbau.positions(self)
		return
	if name in ["machines","estate"]:
		work.workshop(self,name=="machines")
		return
	if name=="bath":
		preload("res://ausbau/bad.gd").page(self)
		return
	if name=="terminal":
		g.Lounge.page(self)
		return
	if name=="production":
		g.Ausbau.recipes(self)
		return
	if name=="moebel":
		furniture_store()
		return
	if name=="desktop":
		desktop()
		return
	if name in TABS or name in ["board","projects","layout","atelier","recipes","baking","depot"]:
		shell(name)
		match name:
			"desk": overview()
			"atelier": design_shop()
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
	elif name=="market": station()
	else: front(name)
var slot_page=0
var deleting=-1
var removing=-1
func slots_at(page,confirm=-1):
	slot_page=page
	deleting=confirm
	refresh()

func erase_cafe(index):
	if g.playing or index!=deleting: return
	if g.Profiles.erase_slot(index): slots_at(slot_page)
	else: g.message("Löschen fehlgeschlagen")

func remove_peer(peer):
	if removing==peer:
		g.kick_guest(peer)
		removing=-1
	else: removing=peer
	refresh()

func open_cafe(index):
	var fresh=g.Profiles.load_slot(index).is_empty()
	g.open_slot(index)
	if fresh and !g.lesson.active and g.playing and g.slot==index:
		g.lesson.starter(g)

func front(name):
	var dark = "20473e"
	if g.playing: backdrop()
	else: Startmenue.shade(self)
	box(55, 58, 502, 690, "0c2723e0", 26)
	box(91, 100, 47, 45, GOLD, 14)
	txt("K", 92, 98, 45, 47, 32, INK, 1)
	txt("K I E Z    /    K A F F E E", 155, 101, 365, 40, 22, PAPER)
	var title = {"freunde":"Mit Freunden","lobby":"Online spielen", "slots": "Café auswählen", "home": "Dein Café", "join": "Koop beitreten", "wait": "Verbindung", "pause": "Deine Schicht", "options": "Einstellungen"}[name]
	txt(title, 92, 170, 452, 65, 41, PAPER)
	match name:
		"slots":
			txt("Koop   /   Host" if g.launch_online else "Solo   /   Automatische Speicherung", 94, 238, 431, 32, 18, MINT)
			for row in 3:
				var i=slot_page*3+row
				var y=290+row*88
				var slot=g.Profiles.load_slot(i)
				if deleting==i:
					btn("Abbrechen",92,y,155,78,slots_at.bind(slot_page),dark,16)
					btn("Slot %02d endgültig löschen"%(i+1),254,y,266,78,erase_cafe.bind(i),GOLD,16)
				else:
					Startmenue.save_row(self,i,slot,y,428 if slot.is_empty() else 323,open_cafe.bind(i))
					if !slot.is_empty(): btn("Löschen",421,y,99,78,slots_at.bind(slot_page,i),dark,16)
			var pages=ceili(g.Profiles.SLOT_COUNT/3.0)
			btn("Vorherige",92,565,145,54,slots_at.bind(slot_page-1),dark,16,slot_page==0)
			txt("%d / %d"%[slot_page+1,pages],239,565,134,54,19,MINT,1)
			btn("Weitere",375,565,145,54,slots_at.bind(slot_page+1),dark,16,slot_page+1>=pages)
			tab("Zurück", 92, 659, 428, 51, "freunde" if g.launch_online else "home", dark)
		"pause":
			txt(("Code   ·   "+g.room_code if g.get("room_code") else "Koop läuft weiter") if g.online else "Spiel pausiert", 94, 235, 425, 35, 20, MINT)
			btn("Weiter", 92, 297, 428, 52, g.resume, GOLD)
			if !g.lesson.active and phone.available(g.state):
				tab("Cafébüro", 92, 361, 206, 52, "desktop", dark)
				btn("Handy   ·   H",308,361,212,52,phone.toggle.bind(g),dark)
			else: tab("Cafébüro", 92, 361, 428, 52, "desktop", dark)
			if g.lesson.active: btn("Übung überspringen",92,425,428,52,g.lesson.finish.bind(g),dark)
			else: tab("Stadtplan & Nebenaufträge", 92, 425, 428, 52, "journal", dark)
			btn("Zurück hinter die Theke", 92, 489, 428, 52, g.reset_position, dark)
			tab("Einstellungen", 92, 553, 206, 52, "options", dark)
			tab("Meine Figur", 308, 553, 212, 52, "figur", dark)
			btn("Übung verlassen" if g.lesson.active else ("Speichern & Hauptmenü" if g.host else "Verlassen"), 92, 617, 428, 52, g.leave, dark)
			if g.online: tab("Zugriffsrechte   ·   Möbelscanner",92,680,428,45,"rechte",dark)
		"freunde":
			Startmenue.friends(self)
		"lobby":
			online_panel()
		"join", "wait":
			if name == "join":
				g.ip = LineEdit.new()
				g.ip.placeholder_text = "Lokale IP des Hosts"
				g.ip.add_theme_font_size_override("font_size", 23)
				place(g.ip, 92, 289, 428, 57)
				g.ip.grab_focus()
				btn("Verbinden", 92, 368, 428, 57, g.join_game, GOLD)
			else: txt("Verbinde erneut …" if g.get("retries") else "Warte auf das Café …", 92, 289, 428, 60, 21, MINT)
			btn("Zurück", 92, 454, 428, 52, g.leave, dark)
		"options":
			if g.controls.editing: preload("res://interface/grafik.gd").bindings(self)
			else: preload("res://interface/grafik.gd").show(self)
			var settings = [["Maus", "mouse", 0.0005, 0.006, 0.0001, 0.0024], ["Sichtfeld", "view", 55.0, 91.0, 1.0, 69.0], ["Musik", "music", 0.0, 1.0, 0.01, 0.16], ["Effekte", "effects", 0.0, 1.0, 0.01, 0.65], ["Straßenverkehr","traffic",0.,1.,.01,.24]]
			for i in settings.size():
				var entry = settings[i]
				txt(entry[0], 92, 259 + i * 44, 146, 40, 19, PAPER)
				var bar = HSlider.new()
				bar.min_value = entry[2]
				bar.max_value = entry[3]
				bar.step = entry[4]
				bar.value = g.options.get_value("game", entry[1], entry[5])
				bar.value_changed.connect(g.preference.bind(entry[1]))
				place(bar, 249, 257 + i * 44, 264, 31)
			btn("Vollbild umschalten", 92, 480, 206, 50, g.fullscreen, dark, 17)
			language_button(308,480,212,50,dark)
			btn("Grafik & Leistung" if g.controls.editing else "Tasten & Gamepad",92,547,428,50,g.controls.tab.bind(g),dark)
			tab("Zurück", 92, 634, 428, 52, "pause" if g.playing else "home", GOLD)
func shell(name):
	work.shell(self,name)
func header(t, sub):
	txt(t, 94, 144, 824, 52, 35)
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
	btn("Spezialitätenkassen",793,148,308,46,winter_select.bind(4,-1),GOLD,18)
	var s = g.state
	header("Schicht %02d   /   %d von 10 Gästen" % [s.shift, s.daily], "Nach zehn Verkäufen erhältst du einen Bonus. Persönlicher Service bringt zusätzliches Trinkgeld.")
	btn("Laden schließen" if s.open else ("Nächster Tag" if s.minute>=1200 else "Laden öffnen"), 1121, 148, 224, 46, g.send.bind(11), GREEN if !s.open else "e2ebe3")
	box(94, 255, 620, 212, PAPER)
	txt("Tagesziel", 120, 276, 330, 31, 16, SOFT)
	tab("Tafel   ·   %d P." % P.points(s), 526, 305, 158, 49, "board", GOLD)
	txt("%d / 10 Gäste" % s.daily, 120, 308, 362, 49, 32)
	meter(121, 380, 561, GREEN, s.daily / 10.0)
	txt("Selbst bedient   %d      ·      Umsatz   %d €" % [s.manual, s.sales], 120, 403, 570, 42, 19, SOFT)
	box(734, 255, 612, 212, INK)
	var upcoming = -1
	for i in 3:
		if s.skills[i] and !s.crew[i]: upcoming = i;break
	var item = g.wanted()
	txt("Nächster Schritt", 762, 276, 545, 31, 16, GOLD)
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
		meter(x, 609, 260, "c2663f" if s.pantry[i] < 3 else GREEN, minf(1.,float(s.pantry[i])/B.Supplies.capacity(s)))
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
	Office.purchase(self)
var bons=preload("res://interface/terminalbons.gd").new()
func teamroom():
	if !g.host and !g.allowed_role(g.multiplayer.get_unique_id(),4):
		g.resume()
		return
	var s=g.state
	box(80,60,1280,686,BG,16)
	txt("Team-PC",118,83,540,58,33)
	btn("Schließen",1128,91,191,48,g.resume,INK,18)
	tab("Kameras",656,91,174,48,"technik")
	tab("Terminalbons",842,91,222,48,"terminalbons")
	var cameras=tech.cameras(s)
	for i in 2:
		var x=118+405*i
		txt("Kamera %02d"%[i+1],x,155,360,38,21)
		tech.display(self,cameras[i] if i<cameras.size() else null,x,200,385,221,i)
	box(939,161,380,531,PAPER,10)
	txt("Tresor",963,180,320,46,24)
	txt("%d €"%s.get("vault",0),963,235,320,66,34,GREEN)
	btn("+ 50 €",963,316,152,52,g.office_action.bind(1),GREEN,18,!g.can_manage(1) or s.money<=0)
	btn("− 50 €",1133,316,161,52,g.office_action.bind(2),INK,18,!g.can_manage(1) or !s.get("vault",0))
	txt("Letzte Umbuchungen",963,399,340,36,19)
	var log=s.get("vault_log",[])
	for j in log.size():
		txt(log[j],963,444+j*40,345,37,17)
	txt("Dienst und Kasse",118,451,760,39,23)
	tab("Schichtplan",118,507,242,51,"schichten",GREEN)
	tab("Sicherheit",384,507,242,51,"security",INK)
	tab("Zugriffsrechte",650,507,242,51,"rechte",INK)
	var reports=s.get("guard_log",["Keine Meldungen"])
	for i in mini(3,reports.size()):
		txt(reports[i],118,582+i*34,790,34,17,SOFT)

func security():
	var s=g.state
	var level=s.get("security",0)
	header("Sicherheitsdienst","Alex prüft Abweichungen an Ausgabe, Kasse und Lager. Dienstzeit kostet 1 € pro Spielstunde.")
	tab("Kameras & Scanner   ·   T",1022,145,318,48,"technik")
	box(94,254,424,454,PAPER)
	Preview.face(self,18,204,266,206,false)
	txt("Alex   ·   Sicherheit",114,485,384,44,25,INK,1)
	txt(["Noch nicht im Dienst","Ladenschutz","Laden und Kasse"][level],110,535,390,34,19,GREEN,1)
	var ready=P.rank(s)>=(12 if level==0 else 20)
	var price=180 if level==0 else 360
	var caption="Voll ausgebaut" if level==2 else ("Ab Level %d"%[12,20][level] if !ready else ["Einstellen","Kassenschutz"][level]+"   ·   %d €"%price)
	btn(caption,119,611,374,55,g.send.bind(460+level),GREEN,18,!ready or !g.can_manage(4) or level==2 or s.money<price)
	box(538,254,802,454,PAPER)
	txt("Dienstplan",568,264,350,42,24)
	txt("Im Dienst" if s.get("guard_active",false) else "Außer Dienst",1060,265,239,38,18,SOFT,2)
	for j in 4:
		var active=s.get("guard_shift",0)==j
		btn(["Ganztags","Bis 14 Uhr","Ab 14 Uhr","Frei"][j],568+j*187,310,175,40,g.send.bind(462+j),GREEN if active else "e2ebe3",16,!g.can_manage(4) or !level)
	for i in 2:
		var y=362+i*69
		txt(["Level 12    ·    Ladenschutz","Level 20    ·    Kassenschutz"][i],568,y,540,32,20)
		txt(["Alex klärt Abweichungen bei der Abholung.","Alex fragt bei offenen Zahlungen nach."][i],568,y+33,593,30,17,SOFT)
		txt("Aktiv" if level>i else "Inaktiv",1140,y+6,161,46,19,GREEN if level>i else SOFT,2)
	for i in 3:
		var x=566+i*248
		box(x,508,229,78,BG)
		txt(["Geklärt","Fehlbestand","Unbezahlt"][i],x+13,512,210,29,16,SOFT)
		txt(str(s.get("safety_stats",[0,0,0])[i])+(" €" if i==2 else ""),x+13,540,209,38,23)
	var log=s.get("guard_log",[s.get("safety_news","Noch keine Vorfälle.")])
	for j in mini(log.size(),4):
		txt(log[j],568,597+j*27,740,27,16,INK if j==0 else SOFT)

func personnel():
	Office.staff(self)
func expansion():
	var tv=g.state.menu_tv
	header("Café ausbauen","Wähle ein Upgrade. Fehlt ein Talent, führt dich der Link zur passenden Tafel.")
	btn("Menü-TV aktiv" if tv else "Menü-TV kaufen  ·  320 €",1020,150,323,46,g.team_upgrade.bind("tv"),GREEN,18,tv or !g.can_manage(4) or g.state.money<320)
	for i in 6:
		var upgrade = B.EXPAND[i]
		var owned = g.state[upgrade[4]]
		var x = 94 + (i % 3) * 424
		var y = 251 + floori(i / 3.0) * 235
		box(x, y, 404, 214, PAPER)
		Preview.upgrade(self,i,x+12,y+15,110)
		txt(upgrade[1], x+132,y+14,261,40,22)
		txt(upgrade[2], x+132,y+57,255,66,17, SOFT, 0, true)
		if !g.state.skills[P.node(upgrade[0])]:
			tab("Zur Tafel   ·   1 Punkt", x + 23, y + 139, 356, 51, "board", GOLD)
			continue
		btn("Eingerichtet" if owned else "Kaufen   ·   %d €" % upgrade[3], x + 23, y + 139, 356, 51, g.send.bind(upgrade[0]), GREEN, 19, owned or g.state.money < upgrade[3])
func finance():
	work.ledger(self)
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
	preload("res://interface/stadtmodell.gd").attach(map,nav)
	for j in [5, 6, 7, 8, 9, 10, 11, 13,15,16,17,18]:
		if j in [15,16] and !s.permits[j-15]: continue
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
	if selected in [17,18]:
		txt("2 Etagen   ·   E einpacken   ·   G zurücklegen",938,194,414,44,17,GREEN)
	elif s.get("map_orders",false):
		var pack={8:0,9:2,10:1,11:3}.get(selected,-1)
		if pack>=0:
			var price=g.biz.unit_price(pack)
			var fee=g.biz.delivery_fee(price) if g.biz.has_method("delivery_fee") else 0
			price+=fee
			var line=B.PACKS[pack][0]+"   %d € inkl. %d € Versand"%[price,fee]
			if s.shipment>=0: line="Lieferung bereits bestellt"
			btn(line,938,194,408,44,g.send.bind(425+pack),GREEN,18,!g.can_manage(1) or s.shipment>=0 or s.money<price)
		else: txt("Online kaufen · Markt, Hof, Rösterei, Backstube",938,194,414,44,16,SOFT)
	elif s.has("map_orders"):
		btn("Online-Einkauf · Level 12 · 240 €",938,194,408,44,g.send.bind(424),GOLD,18,!g.can_manage(1) or g.Progress.rank(s)<12 or s.money<240)
	box(936, 248, 420, 163, PAPER)
	txt(nav.TITLES[selected], 954, 262, 282, 37, 23)
	txt("%d m" % ceili(nav.metres), 1224, 262, 113, 37, 19, GREEN, 2)
	btn("Route starten", 954, 309, 212, 44, route.bind(selected))
	btn("Route beenden", 1175, 309, 160, 44, route.bind(-1), "e2ebe3")
	btn("Café", 954, 361, 123, 40, choose.bind(13), "e2ebe3", 17)
	btn("Wareneingang", 1088, 361, 246, 40, choose.bind(12), "e2ebe3", 17)
	box(936, 428, 420, 297, INK)
	txt("Nebenauftrag   ·   %d €" % task[3], 955, 441, 378, 29, 16, GOLD)
	txt(task[4], 955, 475, 382, 35, 23, PAPER)
	txt(task[5], 955, 514, 378, 88, 17, PAPER, 0, true)
	txt("%d / %d × %s   ·   %s" % [s.stock[task[1]], task[2], g.FOOD[task[1]], g.NAMES[task[0]]], 955, 605, 393, 42, 18, MINT)
	btn("Auftragsziel zeigen", 954, 657, 382, 47, choose.bind(task[0]), GOLD)
func station():
	var i=selected_market
	var s=g.state
	box(447,171,546,469,BG,22)
	txt(g.NAMES[i],480,200,401,59,32)
	txt(look.grouped(s.money)+" €",825,201,133,56,22,GREEN,2)
	var task = g.job()
	var active = task[0] == i
	txt("Lieferung   ·   %d × %s" % [task[2], g.FOOD[task[1]]] if active else "Kein Auftrag an diesem Ort", 481, 272, 477, 37, 20, SOFT)
	if active: btn("Ausliefern   +%d €" % task[3], 481, 334, 476, 62, g.deliver.bind(i))
	else: tab("Zum Stadtplan", 481, 334, 476, 62, "journal")
	if i==8:
		tab("Lebensmittel",481,412,230,62,"depot",GOLD)
		btn("Möbel kaufen",724,412,233,62,open_showroom,GREEN)
	if i>=8: txt("Abholung ohne Gebühr   ·   Direkt im Inventar",481,482,476,40,17,GREEN,1)
	if i >= 9: btn(["14 Milch", "18 Bohnen", "15 Teig + 8 Käse"][i - 9] + "   ·   %d €" % ([6, 8, 7][i - 9] - 2 * s.skills[8]), 481, 412, 476, 62, cook.bind(14 + i - 9))
	btn("Zurück", 481, 543, 476, 56, g.resume, "e2ebe3")
func cook(i):
	g.send(i)
	g.resume()
func update_time():
	if g.page=="teamroom" and !g.host and !g.allowed_role(g.multiplayer.get_unique_id(),4):
		g.resume()
		return
	var s=g.state
	desk_time.text="Tag %d     /     %02d:%02d"%[s.day,int(s.minute/60),int(s.minute)%60]

var last_preview=0
var preview_finish=-1
var tint=StandardMaterial3D.new()

func placement_preview():
	var b=g.build
	if !b.active or b.held<0 or !is_instance_valid(b.ghost): return
	# Only the disposable full-size copy receives a tint. Leave the footprint and miniature intact.
	if last_preview!=b.ghost.get_instance_id() or preview_finish!=b.finish_id:
		last_preview=b.ghost.get_instance_id()
		preview_finish=b.finish_id
		tint.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
		tint.roughness=.45
		for part in b.ghost.get_child(0).find_children("*","GeometryInstance3D",true,false):
			part.material_override=tint
			part.material_overlay=null
	tint.albedo_color=Color("4ce89599" if b.reason=="" else "ff624b99")

var hints=preload("res://interface/lernweg.gd").new()
var drawn=[]
func step(dt):
	if g.playing:
		tech.sync(g)
		if g.page in ["technik","teamroom","terminalbons"] and !tech.permitted(g): g.resume()
		if g.page=="terminalbons": bons.update(self,dt)
	hints.step(g,dt)
	look.toast(g.note)
	koopfigur.update_players(g)
	koopfigur.calls.step(dt)
	placement_preview()
	if g.page=="desktop" and is_instance_valid(desk_time): update_time()
	if g.page in ["terminal","coffee","pay"] and signature!=key(): refresh()
	if g.page=="pay" and (customer!=g.state.sold+g.state.get("lost",0) or !g.state.open or !g.state.stock[g.wanted()]): g.resume()
	if g.page in ["atelier","terminal"] and is_instance_valid(display_model):
		display_model.rotation.y=.35+.55*sin(g.tick*.62)
	refresh_timer -= dt
	if g.page=="phone": phone.tick(g)
	if g.page == "":
		# Thirty times per second is plenty for texts, a new target shows at once.
		if g.beat.due("hud",dt,g.beat.DISPLAY) or drawn!=[g.target,g.playing]:
			drawn=[g.target,g.playing]
			queue_redraw()
	elif g.page in ["phone","hausrezept","kaffee","anliegen","staedte","netz","zuhause","brief","besuch","richtung","eigenschaften","ereignis","erfolge","abgaben","marktkorb","technik","teamroom","moebel","desktop","machines","estate","viertel","security","winter","leitung","rechte","schichten","wartung"] or g.page in TABS or g.page in ["bath","market", "oven", "board","projects","layout","atelier","recipes","baking","depot"]:
		if refresh_timer < 0:
			refresh_timer = 0.3
			if key() != signature and !(get_viewport().gui_get_focus_owner() is LineEdit): refresh()
			elif g.state.shipment>=0 and is_instance_valid(status): status.text = supply()
func tag(x, y, w, h, t, c, sz = 18):
	draw_string(F, Vector2(x, y + h * 0.5 + sz * 0.34), tr(t), HORIZONTAL_ALIGNMENT_LEFT, w, sz, Color(c))
func _draw():
	if !g.playing or g.page != "": return
	if g.build.active:
		build_hud()
		return
	if g.home.inside() or g.home.story()<3:
		Living.hud(self)
		return
	var s = g.state
	var w = g.wanted()
	var wait = s.arrive-s.time
	var text = "Geschlossen"
	var info = "Im Cafébüro wieder öffnen"
	var col = MINT
	if s.open:
		text = ("Testgast   ·   " if g.lesson.active else "")+g.order_name()
		var miss = g.biz.missing(s, w)
		if wait > 0: text="Geöffnet"; info="Zeit für Vorbereitungen"
		elif s.stock[w] > 0: info = "Bereit   ·   An der Kasse servieren"
		elif s.jobs[w] > 0: info = "Zubereitung   ·   %.1f s" % s.jobs[w]
		elif miss >= 0:
			info = B.ING[miss] + " fehlt   ·   Cafébüro"
			col = GOLD
		else: info = ["Espressomaschine", "Milchkaffeemaschine", "Backofen", "Kontaktgrill"][w] if w<4 else ("Ofen   ·   Donuts & Patisserie" if w<8 else g.Ausbau.MACHINES[int((w-8)/2)][0]+(" · Hinterküche" if s.get("rear_kitchen",false) else " · Nebenraum"))
		if g.basket().size() > 1 and !s.stock[w] and wait <= 0: info = g.FOOD[w] + "   ·   " + info
	var share=-1.
	if s_management() and !g.lesson.active and s.open and wait<=0:
		var seconds=maxf(0,g.biz.M.limit(s)-s.waiting)
		share=seconds/g.biz.M.limit(s)
		if seconds<=10:
			info="Noch %d s · Gast geht gleich"%ceili(seconds)
			col="ff7d66"
		if s.device_wear[g.biz.M.device(w)]>=100 and s.stock[w]==0 and s.jobs[w]<=0: info="Wartung im Kassenbuch nötig"
	if g.lesson.active and s.sold:
		text="Testgast bedient"
		info="Einnahmen    +%d €"%s.sales
	var ordering=s.open and wait<=0
	look.order(text,info,Color(col),"%d €"%g.offer() if ordering else "",share,w if ordering else -1)
	var y=120.
	if s.shipment>=0: y=look.strip(y,supply(),"",look.GOLD)
	preload("res://interface/ereignis.gd").hud(self,y)
	if !g.lesson.active and phone.available(s): phone.hud(self)
	var x=size.x-look.LEFT-look.RIGHT
	look.purse(x,s,P)
	y=136.
	var shopping=g.get("shops")!=null and !g.shops.cart.is_empty()
	if shopping: Shopping.hud(self,g.shops,x)
	elif !g.lesson.active and g.biz.has_method("shift_goal"): y=look.goal(x,y,g.biz.shift_goal(s))
	if !shopping and !g.lesson.active and g.biz.has_method("guest_card") and s.open:
		var card=g.biz.guest_card(s,g.biz.M.customer(s))
		var news=s.get("loyalty_news",[])
		if news.size()==3 and news[2]>s.time: y=look.regular(x,y,g.biz.guest_card(s,news[0]).name,"Treuebonus","+%d XP"%news[1])
		elif wait<=0 and card.item==s.requested: y=look.regular(x,y,card.name,"Lieblingsprodukt","%d / 12"%card.stamps)
		elif wait<=0 and g.biz.M.get("Guests") and P.rank(s)>=g.biz.M.Guests.LEVEL:
			var group=g.biz.M.Guests.GROUPS[s.get("guest_group",4)]
			y=look.regular(x,y,group[0],"",group[4])
	if !shopping: hints.draw(self,x,y)
	if g.lesson.active: g.lesson.hud(self)
	var i = g.target
	if s.trash_owner==g.multiplayer.get_unique_id(): look.line(492,"Leerkarton   ·   zum Container vor dem Café",look.GOLD)
	if i in [0,1] and !s.cups[i].is_empty() and s.jobs[i]<=0:
		look.line(580,"Vorrat %d   ·   Erste Tasse noch %d Spielminuten heiß"%[s.stock[i],ceili(s.cups[i][0][0]-s.time)])
	if i in [0, 1] and s.jobs[i] > 0:
		var ratio = 1.0 - s.jobs[i] / maxf(0.01, s.lengths[i])
		look.extraction(ratio,"Extraktion   ·   " + (("Perfekt" if s.precision[i] else "Standard") if s.attempt[i] else "Im grünen Bereich antippen"),look.PAPER)
	look.prompt(get_process_delta_time())
	complaint(s)
	koopfigur.calls.draw(self)
	look.aim()
func decor():
	var s = g.state
	tab("Deko & Einrichtung",1065,150,275,45,"atelier",GOLD)
	header("Dein Café", "Der Name erscheint über dem Eingang, an der Preistafel und auf den Kundendisplays.")
	box(94, 247, 1252, 104, PAPER)
	var entry = LineEdit.new()
	entry.text = s.brand
	entry.max_length = 18
	entry.editable = g.can_manage(4)
	entry.add_theme_font_override("font", F)
	entry.add_theme_font_size_override("font_size", 22)
	entry.add_theme_stylebox_override("normal", style("e2ebe3"))
	entry.add_theme_color_override("font_color", Color(INK))
	entry.add_theme_color_override("caret_color", Color(INK))
	entry.alignment = HORIZONTAL_ALIGNMENT_CENTER
	entry.text_submitted.connect(g.rename_shop)
	place(entry, 118, 271, 423 if s.has("logo") else 506, 55)
	if s.has("logo"): emblems(s)
	btn("Name ändern" if g.can_manage(4) else "Baurecht fehlt", 647, 271, 216, 55, func(): g.rename_shop(entry.text), GREEN, 18, !g.can_manage(4))
	btn("Tageslicht" if s.evening else "Abendlicht", 893, 271, 194, 55, g.send.bind(44), INK)
	btn("Lichter montiert" if s.strings else "Lichter  ·  24 €", 1106, 271, 215, 55, g.send.bind(45), GOLD, 18, s.strings or s.money < 24)
	var palette = [["244b43", "a46c41", "ac5c38"], ["6c312b", "bd744e", "e3c9a8"], ["1c354e", "81644d", "627386"]]
	var compact=s.has("wall")
	for i in 3:
		var x = 94 + i * 424
		box(x, 362 if compact else 378, 404, 84 if compact else 316, PAPER)
		var name=["Kiezklassiker", "Terrakotta", "Hafenblau"][i]
		if compact:
			for j in 3: box(x + 18 + 30 * j, 374, 26, 60, palette[i][j], 7)
			txt(name, x + 122, 366, 270, 32, 20)
			btn("Ausgewählt" if s.theme == i else "Übernehmen", x + 122, 401, 264, 37, g.send.bind(41 + i), MINT if s.theme == i else GREEN, 17, !g.can_manage(4))
		else:
			for j in 3: box(x + 24 + 122 * j, 402, 110, 112, palette[i][j], 14)
			txt(name, x + 26, 536, 345, 44, 25)
			btn("Ausgewählt" if s.theme == i else "Übernehmen", x + 24, 611, 357, 55, g.send.bind(41 + i), MINT if s.theme == i else GREEN)
	if !compact: return
	var style_rules=g.biz.M.get_script_constant_map().Style
	swatches("Wandfarbe",style_rules.WALLS,s.wall,style_rules.ORDER,style_rules.WALL_PRICE,453,palette[s.theme][0])
	swatches("Boden",style_rules.FLOORS,s.floor,style_rules.ORDER+10,style_rules.FLOOR_PRICE,567 if !s.has("paper") else 646,"")
	if s.has("paper"): papers(s,style_rules,561)

# Emblem next to the name on the shop front, click steps through the motifs.
func emblems(s):
	var rules=g.biz.M.get_script_constant_map().Style
	var next=(s.logo+1)%rules.LOGOS.size()
	var b=btn("" if s.logo else "Logo",553,271,71,55,g.send.bind(rules.ORDER+20+next),GOLD if !s.logo else INK,16,!g.can_manage(4))
	b.tooltip_text="Logo über dem Eingang   ·   "+rules.LOGOS[s.logo]
	if s.logo and ResourceLoader.exists("res://laden/blender/zeichen.res"):
		var icon=TextureRect.new()
		var cut=AtlasTexture.new()
		cut.atlas=load("res://laden/blender/zeichen.res")
		cut.region=Rect2(96*(s.logo-1),0,96,96)
		icon.texture=cut
		icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
		icon.mouse_filter=Control.MOUSE_FILTER_IGNORE
		place(icon,564,274,49,49)

# One row of materials. The current one is marked, others show their price.
# Wallpaper keeps the wall colour, so it is a plain choice of motifs.
func papers(s,rules,y):
	box(94,y,1252,78,PAPER)
	txt("Tapete",116,y+8,150,32,20)
	txt("%d €"%rules.PAPER_PRICE,116,y+40,150,28,17,SOFT)
	for k in rules.PAPERS.size():
		var price=rules.PAPER_PRICE if k else 0
		var active=s.paper==k
		var b=btn("",270+k*266,y+11,256,56,g.send.bind(rules.ORDER+rules.PAPER+k),MINT if active else "e2ebe3",17,active or !g.can_manage(4) or s.money<price)
		if active: b.add_theme_stylebox_override("disabled",style(MINT,8))
		var art=Control.new()
		art.mouse_filter=Control.MOUSE_FILTER_IGNORE
		art.draw.connect(motif.bind(art,k))
		place(art,278+k*266,y+18,42,42)
		txt(rules.PAPERS[k]+("   ✓" if active else ""),332+k*266,y+11,190,56,17)

func motif(art,k):
	art.draw_rect(Rect2(0,0,42,42),Color("7d9a84"))
	var light=Color("b4c9b6")
	var dark=Color("4d6655")
	if k==1:
		for i in 3:
			art.draw_rect(Rect2(3+i*14,0,8,42),light)
			art.draw_line(Vector2(1+i*14,0),Vector2(1+i*14,42),dark)
	elif k==2:
		for i in 4:
			art.draw_line(Vector2(i*14,0),Vector2(0,i*14),dark)
			art.draw_line(Vector2(42-i*14,0),Vector2(42,i*14),dark)
			art.draw_line(Vector2(i*14,42),Vector2(42,i*14),dark)
			art.draw_line(Vector2(42-i*14,42),Vector2(0,i*14),dark)
		for i in 9: art.draw_circle(Vector2(7+i%3*14,7+int(i/3)*14),2.4,light)
	elif k==3:
		art.draw_line(Vector2(21,42),Vector2(21,2),dark,1.4)
		for i in 6:
			var side=1 if i%2 else -1
			var at=Vector2(21,37-i*6)
			art.draw_colored_polygon(PackedVector2Array([at,at+Vector2(side*6,-8),at+Vector2(side*15,-7),at+Vector2(side*9,-1)]),light)

func swatches(title,entries,current,first,price,y,own):
	box(94,y,1252,102,PAPER)
	txt(title,116,y+10,150,34,20)
	txt("%d €"%price,116,y+46,150,30,17,SOFT)
	var w=1066./entries.size()
	for k in entries.size():
		var x=270+k*w
		var tone=entries[k][1] if entries[k][1]!="" else own
		var b=btn("",x,y+10,w-10,54,g.send.bind(first+k),tone,16,k==current or !g.can_manage(4) or g.state.money<price)
		b.tooltip_text=entries[k][0]
		var face=style(tone,8)
		b.add_theme_stylebox_override("disabled",face)
		if k==current:
			txt("✓",x,y+10,w-10,54,24,PAPER if Color(tone).get_luminance()<.45 else INK,1)
		txt(entries[k][0],x-4,y+66,w-2,30,15,INK if k==current else SOFT,1)

func choose_skill(id):
	choice = id if choice != id else -1
	refresh()
func spend(id):
	choice = -1
	g.send(48 + id)
	if g.host and !g.shot and g.state.skills[id] and !g.state.get("guide_seen",{}).has("first"):
		if id in [3,4,5,9,10,11]: g.menu("expand")
		elif id<3: g.menu("team")
func project_hint(s):
	for i in B.PLANS.size():
		if !s.permits[i]:
			var plan=B.PLANS[i]
			return "Projekt   ·   %s   /   ab Tag %d   /   1 Punkt + %d €"%[plan[0],plan[2],plan[3]]
	if P.training_total(s)<25: return "Akademie   ·   25 weitere Ränge ab Level 76"
	return "Alle Talente und Projekte abgeschlossen."

func switch_academy():
	academy=!academy
	choice=-1
	refresh()

func show_academy(s,free):
	txt("Je Rang ein Punkt. Die nächste Stufe erfordert das angezeigte Level.",93,218,1220,34,18,SOFT)
	for i in P.TRACKS.size():
		var y=264+i*89
		var n=P.training_rank(s,i)
		var level=P.target_level(s,i)
		box(92,y,1252,80,PAPER)
		Preview.dish(self,[1,2,8,7,0][i],100,y+1,78)
		txt(P.TRACKS[i][0],194,y,201,80,21)
		txt(P.TRACKS[i][1],402,y,320,80,17,SOFT)
		for j in 5: box(735+j*39,y+33,31,14,GREEN if n>j else "e3ebe7",7)
		txt("%d / 5"%n,941,y,85,80,18,GREEN,1)
		var locked=P.rank(s)<level
		var label="Ab Level %d"%level if locked else "1 Punkt einsetzen"
		if n==5: label="Gemeistert"
		elif !g.can_manage(4): label="Baurecht fehlt"
		elif !locked and free<1: label="Kein Punkt frei"
		btn(label,1040,y+14,280,52,g.team_upgrade.bind("academy",i),GREEN,18,n==5 or locked or free<1 or !g.can_manage(4))

func board():
	tab("Projekte",898,151,145,49,"projects",GOLD)
	var s = g.state
	var free = P.points(s)
	txt("Akademie" if academy else "Talente & Ziele",92,144,240,54,30)
	btn("Talente" if academy else "Akademie",338,151,154,49,switch_academy,GREEN)
	txt(P.status(s), 513, 147, 455, 49, 22, GREEN)
	meter(514, 198, 376, GREEN, P.fraction(s))
	box(1057, 151, 287, 49, "e1efea",12)
	txt("Verfügbare Punkte: %d" % free, 1057, 151, 287, 49, 19, GREEN, 1)
	if academy:
		show_academy(s,free)
		return
	txt("Erstes Upgrade   ·   Wähle Kontaktgrill und setze einen Punkt ein. Im Ausbau kostet der Grill 45 €." if P.rank(s)==2 and free else "Gast +10 XP    /    Tisch +5    /    Schicht +20    /    Auftrag +25      ·      Pro Aufstieg ein Punkt. Käufe kosten zusätzlich Geld.", 93, 218, 1260, 34, 17, SOFT)
	for col in 4:
		var x = 92 + col * 317
		box(x, 266, 302, 395, PAPER, 18)
		txt(P.PATHS[col], x + 24, 275, 170, 40, 22)
		var done=range(4).filter(func(j): return s.skills[12+col if j==3 else col*3+j]>=(P.MASTER[col][2] if j==3 else 1)).size()
		txt("%d / 4"%done, x + 190, 275, 90, 40, 17, SOFT, 2)
		for j in 4:
			var master = j == 3
			var id = 12 + col if master else col * 3 + j
			var data = P.MASTER[col] if master else P.NODES[id]
			var y = 321 + j * 83
			var bought = s.skills[id]
			var full = bought >= (data[2] if master else 1)
			var available = P.ready(s, id)
			var title = data[0] + ("   %d/%d" % [bought, data[2]] if master else ("   ✓" if full else ""))
			var tile = btn("", x + 12, y, 278, 74, choose_skill.bind(id), GOLD if choice == id or (id==3 and choice<0 and free==1 and P.rank(s)==2) else ("e1efea" if full else (MINT if available and free>0 else "edf1ef")))
			tile.tooltip_text = data[1]
			txt(title, x + 28, y + 6, 246, 31, 19, INK if full or available else SOFT)
			txt(data[1] if available or full else "Erst alle drei oben freischalten", x + 28, y + 35, 250, 31, 15, SOFT)
	var desc=project_hint(s)
	var mastered=true
	for id in 16:
		if P.ready(s,id):
			mastered=false
			var next=P.NODES[id] if id<12 else P.MASTER[id-12]
			desc=("Jetzt möglich   ·   " if free>0 else "Nächster Punkt   ·   ")+next[0]+"   /   "+next[1]
			break
	if !g.can_manage(4): desc = "Dir fehlt das Baurecht."
	elif choice >= 0:
		var data = P.NODES[choice] if choice < 12 else P.MASTER[choice - 12]
		desc = data[0] + "   ·   " + data[1]
		if !P.ready(s, choice): desc += "   ·   " + ("Bereits freigeschaltet" if s.skills[choice] else "Gesperrt")
	if choice in [0,1,2]: Preview.face(self,[8,5,10][choice],94,665,76,true)
	elif choice in [3,4,5,9,10,11]: Preview.upgrade(self,{3:0,4:1,5:3,9:2,10:5,11:4}[choice],94,665,76)
	elif choice in [6,7,8]: Preview.stock(self,choice-6,94,665,76)
	else: Preview.dish(self,1,94,665,76)
	txt(desc,182,674,848,51,17,INK)
	if mastered and choice<0 and g.can_manage(4):
		if s.permits.has(false) or s.permits.has(0): tab("Projekt öffnen",1044,675,299,48,"projects",GREEN)
		return
	btn("1 Punkt einsetzen", 1044, 675, 299, 48, spend.bind(choice), GREEN, 18, !g.can_manage(4) or choice < 0 or free < 1 or !P.ready(s, choice))

func projects():
	var s=g.state
	if s.has("district"): tab("Anfahrt & Werbung",800,150,285,46,"viertel",GREEN)
	header("Projekte   /   Punkte: %d"%P.points(s),"Jedes Projekt kostet einen Talentpunkt und den angegebenen Betrag. Jan lässt eine Portion für den Laden übrig.")
	tab("Zur Tafel",1110,150,235,48,"board",GOLD)
	for i in 6:
		var plan=B.PLANS[i]
		var x=94+(i%3)*424
		var y=251+floori(i/3.)*235
		box(x,y,404,214,PAPER)
		txt(plan[0],x+24,y+14,236,44,24)
		txt(plan[1],x+24,y+60,232,76,17,SOFT,0,true)
		box(x+268,y+14,122,118,"e4ede7",12)
		Preview.model(self,["laden/vorrat/FrachtBohnen.scn","laden/modelle/Milchkarton.res","ausbau/modelle/Besen.res","laden/vorrat/Karton.scn","laden/modelle/Milchkuehler.res","produkte/bar/Siebtraeger.scn"][i],x+273,y+17,112,112)
		var off=!g.can_manage(4) or s.permits[i] or s.day<plan[2] or s.money<plan[3] or P.points(s)<1
		btn("Aktiv" if s.permits[i] else "Tag %d   ·   1 Punkt + %d €"%[plan[2],plan[3]],x+24,y+145,356,49,g.send.bind(72+i),GREEN,18,off)
func layout():
	header("Möbel versetzen","B öffnet den Scanner. E nimmt auf, R dreht, X lagert ein. Sessel bleiben im Salon, Regale und Paletten im Regallager, Ofen und Milchbar in der Hinterküche.")
	tab("Wohnstudio",1105,148,235,45,"atelier",GOLD)
	var extended=g.city.has_method("sync_fixed") and g.build.has_method("fixed_span")
	var held=g.state.get("fixtures",{})
	var things=[]
	for j in (11 if extended else 4):
		var id=6+j if j<4 else 10000+j
		things.append(["Tisch %02d"%(j+1),["Gastraum","Anbau","Terrasse"][int(j/4)],id,j<4 or (g.state.level if j<8 else g.state.terrace),held.has(20000+id)])
	if extended:
		things.append([])
		for i in 3: things.append([["Theke","Tafel / TV","Regal"][i],["Servicezone","Decke","Lager"][i],10011+i,true,(i==2 and held.get(13,[true])[0]==null) or (i==1 and held.has(30012))])
		for k in g.city.pots.size(): things.append(["Pflanze %d"%(k+1),"",10014+k,true,held.has(30014+k)])
	for j in things.size():
		var x=94+j%4*315
		var y=241+int(j/4)*94
		box(x,y,302,86,PAPER)
		if things[j].is_empty():
			var ready=g.build.has_method("in_salon") and g.city.wing.salon.room.visible
			txt("Lesesalon   ·   "+("Möbel" if ready else "geschlossen"),x+14,y+3,275,34,18)
			for k in 6:
				var id=g.build.SALON+k
				btn(["S1","S2","S3","S4","T1","T2"][k],x+13+46*k,y+40,42,38,g.build.begin.bind(g,id),"e4f0e9",15,!ready or g.build.occupied(g.state,id) or !g.can_manage(8))
			continue
		var at=things[j]
		var taken=at[3] and j<11 and g.build.occupied(g.state,at[2])
		if j>=11 or j<4 or g.city.fixed_nodes.has(j):
			Preview.fitted(self,g.build.copy_model(g,at[2]),x+6,y+5,88,76)
			if !at[3]: root.get_child(-1).modulate.a=.35
		txt(at[0],x+102,y+4,105,34,18)
		txt(at[1],x+196,y+4,94,34,14,SOFT,2)
		btn("Gesperrt" if !at[3] else ("Belegt" if taken else ("Aus Inventar nehmen" if at[4] else "Versetzen")),x+102,y+40,188,38,g.build.begin.bind(g,at[2]),"e4f0e9",16,!at[3] or taken or !g.can_manage(8))

const Shop=preload("res://spielsystem/sortiment.gd")
var selected_decor=0
func inspect_decor(i):
	selected_decor=i
	refresh()

var display_model
func design_shop():
	var s=g.state
	header("Wohnstudio","Bestellungen kommen vor die Tür. Räume das Paket im Lager ein und nimm das Möbelstück hier in die Hand.")
	if g.host and !s.extra.is_empty() and s.extra[0][0]==9 and s.extra[0][1]==null:
		btn("Startregal aufstellen",589,147,254,46,g.build.begin.bind(g,10),GREEN,18)
	tab("Möbel kaufen",855,147,230,46,"moebel",INK)
	btn("Baumodus    B",1104,147,235,46,g.build.begin.bind(g),GOLD,19,!g.can_manage(8))
	for i in 6:
		var y=246+i*78
		var loc=s.furniture[i]
		var line="Im Café" if loc>=0 else ("Im Lager" if loc==-1 else ("Bestellt" if s.furnishing==i else "%d €"%Shop.DECOR[i][1]))
		var chosen=i==selected_decor
		btn("",94,y,438,68,inspect_decor.bind(i),INK if chosen else PAPER)
		Preview.fitted(self,g.build.model(g,i).duplicate(0),102,y+4,58,60)
		txt(Shop.DECOR[i][0],165,y,224,68,21,PAPER if chosen else INK)
		txt(line,381,y,129,68,17,MINT if chosen else GREEN,2)
	var id=selected_decor
	var item=Shop.DECOR[id]
	var owned=s.furniture[id]>=-1
	box(552,246,794,458,PAPER,21)
	box(568,262,330,426,"ded6c0",16)
	showroom(id)
	txt("Atelier   ·   %d von 6"%(id+1),927,280,385,36,16,SOFT)
	txt(item[0],925,320,399,60,35)
	txt(["Gedrehtes Messing und ein warmer Lichtkegel für deine Leseecke.","Schmale Blätter in einem tiefgrünen Topf mit Goldrand.","Zwei Fächer voller Schallplatten und ein Plattenspieler.","Ein hoher Terrakotta-Sockel mit einem bunten Strauß.","Die Zeiger folgen der Uhrzeit in deinem Café.","Ein kleines Steinbecken mit einer goldenen Kugel."][id],927,391,374,102,20,SOFT,0,true)
	status=txt(supply() if s.shipment>=0 else ("Im Café" if s.furniture[id]>=0 else "Im Lager" if owned else "Lieferung inklusive"),927,492,385,67,17,GREEN,0,true)
	if owned:
		btn("In die Hand nehmen",925,565,389,57,g.build.begin.bind(g,id),GREEN,20,!g.can_manage(8))
		btn("Einlagern",925,630,389,47,g.send.bind(110+7*id),BG,18,!g.can_manage(8) or s.furniture[id]<0)
	else:
		btn("Bestellt" if s.furnishing==id else "Bestellen    ·    %d €"%item[1],925,579,389,60,g.send.bind(100+id),GOLD,20,!g.can_manage(1) or s.shipment>=0 or s.money<item[1])

func recipes(at_oven):
	var s=g.state
	header("Patisserie   /   Bediente Gäste: %d"%s.sold,"Je 10 verkaufte Stück steigt der Preis der Sorte um 1 € bis maximal +3 €. Gebacken wird am Ofen.")
	if at_oven: tab("Zur Backstube",1105,148,235,45,"oven",GOLD)
	for j in 4:
		var t=Shop.TREATS[j]
		var x=94+635*(j%2)
		var y=248+231*floori(j/2.)
		box(x,y,615,213,PAPER)
		Preview.dish(self,j+4,x+13,y+3,95)
		txt(t[0],x+115,y+12,259,42,24)
		txt("%d € / Stück"%g.biz.income(s,j+4),x+376,y+12,214,42,20,GREEN,2)
		txt(t[3],x+115,y+54,485,33,17,SOFT)
		if !s.licences[j]:
			meter(x+24,y+105,559,GREEN,float(s.sold)/t[1])
			btn("Ab %d Gästen   ·   Rezept für %d €"%(t.slice(1,3)),x+24,y+138,563,53,g.send.bind(80+j),GOLD,19,!g.can_manage(1) or s.sold<t[1] or s.money<t[2])
		else:
			txt("Verkauft  %d     /     Fertig  %d"%[s.special_sales[j],s.stock[j+4]],x+24,y+91,559,32,18,GREEN)
			if at_oven: btn("Backen",x+24,y+138,563,53,cook.bind(84+j),GREEN)
			else: txt("Freigeschaltet   ·   Am Ofen zubereiten",x+24,y+138,552,53,19,GREEN)

func depot():
	header("Depot   /   Supermarkt","Einzelwaren und Vorratspakete kommen direkt ins Café.")
	var names=["Espressodose","Vollmilch","Blätterteig","Käserad"]
	for i in range(3,Shop.BUNDLES.size()):
		var k=i-3
		var x=94+317*k
		box(x,247,299,168,PAPER)
		Preview.stock(self,k,x+10,253,82)
		txt(names[k],x+102,259,190,36,22)
		txt("%d × %s   ·   Lager %d"%[Shop.BUNDLES[i][k],B.ING[k],g.state.pantry[k]],x+102,299,192,30,15,SOFT)
		var fits=g.biz.fits(g.state,Shop.BUNDLES[i])
		btn("Kaufen   ·   %d €"%Shop.COSTS[i] if fits else "Zu wenig Lagerplatz",x+17,343,265,50,cook.bind(88+i),GREEN,18,!fits or g.state.money<Shop.COSTS[i])
	for j in 3:
		var x=94+423*j
		box(x,435,404,264,PAPER)
		txt(["Donut-Set","Backtag","Großküche"][j],x+22,449,355,40,25)
		var line=0
		for k in 4:
			if Shop.BUNDLES[j][k]==0: continue
			Preview.stock(self,k,x+20+line*92,494,86)
			txt("× %d"%Shop.BUNDLES[j][k],x+14+line*92,582,98,28,18,SOFT,1)
			line+=1
		var fits=g.biz.fits(g.state,Shop.BUNDLES[j])
		btn("Kaufen   ·   %d €"%Shop.COSTS[j] if fits else "Zu wenig Lagerplatz",x+23,631,357,50,cook.bind(88+j),GREEN,18,!fits or g.state.money<Shop.COSTS[j])

func showroom(id,meal=false):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	if meal: place(holder,722,243,576,237)
	else: place(holder,568,262,330,426)
	var vp=SubViewport.new()
	vp.size=Vector2i(576,237) if meal else Vector2i(330,426)
	vp.transparent_bg=true
	vp.own_world_3d=true
	vp.msaa_3d=Viewport.MSAA_4X
	holder.add_child(vp)
	vp.render_target_update_mode=SubViewport.UPDATE_ALWAYS
	var height=.226 if meal else g.build.HEIGHT[id]
	if meal and id>=20: display_model=preload("res://produkte/spezial.gd").make(id-20)
	else: display_model=preload("res://produkte/teller.gd").make(id) if meal else g.build.copy_model(g,id)
	vp.add_child(display_model)
	var camera=Camera3D.new()
	vp.add_child(camera)
	camera.make_current()
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=height*1.35
	camera.position=Vector3(0,height*.93,3.8)
	camera.look_at(Vector3.UP*height*.49)
	if meal:
		var tall=id in [30,32,34] or id in [0,1,12,13,16,17,20,21,25,26,27,28,29]
		camera.size=.337 if tall else .244
		camera.position=Vector3(0,.61 if tall else .93,1.)
		camera.look_at(Vector3.UP*(.093 if tall else .036))
	for i in 2:
		var lamp=DirectionalLight3D.new()
		lamp.rotation_degrees=Vector3(-39,-38 if i==0 else 126,0)
		lamp.light_energy=1.35 if i==0 else .63
		vp.add_child(lamp)
	var env=Environment.new()
	env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color=Color("fff3dc")
	env.ambient_light_energy=.55
	camera.environment=env
	var base=preload("res://interface/modell.gd").put(vp,"Podest")
	base.scale=Vector3(.68*height,.024,.37*height)

func backdrop():
	var grad=Gradient.new()
	grad.offsets=PackedFloat32Array([0.,.32,.68,1.])
	grad.colors=PackedColorArray([Color("071f1cff"),Color("0a211df2"),Color("15201631"),Color("2019080a")])
	var texture=GradientTexture2D.new()
	texture.gradient=grad
	texture.width=1024
	var rect=TextureRect.new()
	rect.texture=texture
	rect.mouse_filter=Control.MOUSE_FILTER_IGNORE
	var all=whole()
	place(rect,all.position.x,all.position.y,all.size.x,all.size.y)

func language_button(x,y,w,h,color):
	if !g.has_method("set_language"): return
	# Both names stay readable, whichever language is active.
	var b=btn("English" if g.Sprache.current()=="de" else "Deutsch",x,y,w,h,g.set_language,color,17)
	b.auto_translate_mode=Node.AUTO_TRANSLATE_MODE_DISABLED
const Startmenue=preload("res://interface/startmenue.gd")

func build_hud():
	var b=g.build
	var id=b.held if b.held>=0 else b.focus
	var heading=b.label(id) if id>=0 else "Möbel anvisieren"
	if b.has_method("in_hall") and b.in_hall(id): heading=b.Regale.title(id-b.HALL)
	elif b.has_method("in_kitchen") and b.in_kitchen(id): heading=b.Kitchen.TITLE[id-b.BLOCKS]
	elif b.in_salon(id): heading="Sessel" if id<b.SALON+4 else "Couchtisch"
	elif id==10019: heading="Kasse B und PC"
	elif id>=10014: heading="Pflanze"
	elif id==10013: heading="Lagerregal"
	elif id==10011: heading="Verkaufstheke"
	elif id==10012: heading="Speisekarte / TV"
	elif id>=10000: heading="Tischgruppe %d"%(id-9999)
	elif id>=10: heading=b.title(g.state.extra[id-10][0])
	var accent=GOLD if b.held<0 else (MINT if b.reason=="" else "ff947d")
	# A kitchen device is carried without the furniture slot.
	var device=b.appliance if b.get("device_reason")!=null else -1
	if device>=0:
		heading=g.Ausbau.MACHINES[device][0]
		accent=MINT if b.device_reason=="" else "ff947d"
	var tint=Color(accent)
	look.glass(Rect2(24,24,372,92),20)
	look.put("Baumodus",46,55,15,tint)
	look.put(heading,46,90,25,look.PAPER,328)
	if b.held>=10 and b.held<10000 and g.state.extra[b.held-10][0]==9:
		look.glass(Rect2(24,124,372,78),15)
		look.put(g.controls.named(tr("Regal   ·   R dreht, Q / T ändern den Abstand"),true),46,154,16,look.GOLD,328)
		look.put(g.controls.named(tr("Grün   ·   Mit E oder Klick abstellen"),true) if !b.reason else "Rot   ·   Andere Stelle anvisieren",46,183,16,tint,328)
	var msg=b.reason if b.reason!="" else "Platz frei"
	if b.held<0: msg="Zum Aufnehmen auf ein Möbelstück schauen" if id<0 else "Klick oder E   ·   Aufnehmen"
	if device>=0:
		msg=b.device_reason
		if msg=="": msg="Platz frei" if b.target_site<0 else "Hier stand das Gerät" if b.target_site==device else "Plätze tauschen"
	look.line(604,g.controls.named(tr(msg),true),tint)
	var controls=[["Z","Zusatzmöbel zurück"],["Tab","Wohnstudio"],["V / B" if g.controls.pad else "V","Ende"]]
	if b.held>=0:
		if id>=10 and id<10000 and b.has_method("finish_name"): look.line(556,g.controls.named("F",true)+"   ·   "+tr("Oberfläche")+"   ·   "+tr(b.finish_name()),look.GOLD)
		controls=[["Klick","Platzieren"],["R","Drehen"],["Esc","Abbrechen"]]
		if id==10013 or id<10000 or (b.has_method("packable") and b.packable(id)): controls.append(["X","Einlagern"])
	if device>=0: controls=[["Klick","Abstellen"],["X","Einlagern"],["Esc","Abbrechen"]]
	look.keys(controls,656)
	draw_arc(size*.5,6,0,TAU,32,Color(accent),2,true)

const APPS=[
	["desk","Schicht","Öffnen & Bestand","M5 8h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6z M18 9h1a3 3 0 0 1 0 6h-1 M8 3v2m4-2v2m4-2v2"],
	["buy","Einkauf","Waren bestellen","M2 4h3l3 12h11l3-9H6 M10 20h.1 M18 20h.1"],
	["team","Personal","Team & Löhne","M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 21a7 7 0 0 1 14 0 M16 5q6 3 0 7 M18 15q4 1 4 6"],
	["finance","Finanzen","Preise & Bilanz","M3 3v18h18 M8 17v-6m5 6V7m5 10V4"],
	["recipes","Rezepte","Patisserie","M6 17v-5a4 4 0 0 1 1-8q5-5 10 0a4 4 0 0 1 1 8v9H6z M6 16h12"],
	["expand","Ausbau","Geräte & Fläche","M2 11l10-8 10 8M5 9v12h14V9M12 11v7m-3-3.5h6"],
	["board","Talente","Punkte verteilen","M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"],
	["projects","Projekte","Neue Ziele","M5 22V3q4-2 8 0t8 0v10q-4 2-8 0t-8 0"],
	["atelier","Wohnstudio","Deko bestellen","M7 3h10l4 11H3z M12 14v7m-5 0h10"],
	["layout","Möbel","Direkt umbauen","M5 10V6q0-3 3-3h8q3 0 3 3v4 M5 10q-4-1-3 4l1 5h18l1-5q1-5-3-4l-1 4H6z M5 19v2m14-2v2"],
	["decor","Ambiente","Name & Farben","M3 4h15v6H3z M18 7h3v7h-9v7"],
	["journal","Stadtplan","Wege & Aufträge","M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17m6-14v17"]]
var icons={}
func icon_texture(i):
	if !icons.has(i):
		var img=Image.new()
		img.load_svg_from_string('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24"><path fill="none" stroke="white" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" d="'+APPS[i][3]+'"/></svg>')
		icons[i]=ImageTexture.create_from_image(img)
	return icons[i]

func app_icon(i,x,y,d):
	var icon=TextureRect.new()
	icon.texture=icon_texture(i)
	icon.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	icon.mouse_filter=Control.MOUSE_FILTER_IGNORE
	return place(icon,x,y,d,d)

func house_menu():
	recipe_page=int(preload("res://spielsystem/winter.gd").MENU.size()>10)
	winter_select(1,-1)

var guest_focus=0
func inspect_guest(id):
	guest_focus=id
	if g.page=="stamm": refresh()
	else: g.menu("stamm")

func regulars():
	var s=g.state
	header("Stammgäste","Ab dem zweiten Besuch zählt das Lieblingsprodukt. Für einen Stempel muss der Service mindestens vier Sterne erreichen.")
	tab("Meine Karriere",1082,148,260,46,"karriere",INK)
	var stories=g.biz.M.get_script_constant_map().get("Stories")
	var tales=stories.waiting(s) if stories else []
	for i in 12:
		var record=g.biz.guest_card(s,i)
		var x=94+int(i/6)*271
		var y=255+i%6*76
		var selected=guest_focus==i
		btn("",x,y,257,65,inspect_guest.bind(i),INK if selected else PAPER)
		txt(record.name,x+15,y+4,145,32,20,GOLD if selected else INK)
		txt("%d / 12"%record.stamps,x+151,y+6,91,31,16,MINT if selected else GREEN,2)
		var news=i in tales
		txt("Möchte dir etwas erzählen" if news else (g.FOOD[record.item] if record.item>=0 else "Noch kein Besuch"),x+15,y+34,230,25,15,(GOLD if selected else GREEN) if news else (PAPER if selected else SOFT))
	var card=g.biz.guest_card(s,guest_focus)
	box(641,255,704,445,INK)
	box(655,269,270,417,"27524d")
	var portrait=preload("res://interface/figur.gd").new()
	portrait.angle=.23
	portrait.preview(self,655,286,270,400,guest_focus)
	txt(card.name,951,275,349,56,35,PAPER)
	txt(tr("Bedient   ·   %d Mal   ·   %s")%[card.visits,tr(g.FOOD[card.item] if card.item>=0 else "Noch unbekannt")],953,326,384,32,17,MINT)
	for k in 12:
		var done=k<card.stamps
		box(953+k*31,366,26,26,GOLD if done else "3a6057",13)
		if k in [2,6,11]: txt(str(k+1),953+k*31,366,26,26,13,INK if done else MINT,1)
	txt("3   /   +25 XP      7   /   +50 XP      12   /   +100 XP",953,397,384,28,14,GOLD)
	story(s,card)

# What the regular has to tell, or when the next chapter comes.
func story(s,card):
	var T=g.biz.M.get_script_constant_map().get("Stories")
	if T==null: return
	var past=T.told(s,guest_focus)
	var chapter=T.open(s,guest_focus)
	box(945,434,386,252,"0c2321",12)
	if chapter<0:
		txt("Alle Geschichten erzählt" if past[0]>=3 else "Noch keine neue Geschichte",962,446,352,36,20,GOLD)
		if past[2]!="": txt(past[2],962,486,352,62,18,PAPER,0,true)
		var level=T.Regulars.LEVELS[mini(past[0],2)]
		if past[0]<3: txt(tr("Morgen erzählt %s weiter.")%card.name if card.stamps>=level else tr("Die nächste Geschichte kommt mit %d Stempeln.")%level,962,560,352,60,17,MINT,0,true)
		return
	var tale=T.LIST[guest_focus][chapter]
	txt(tr("Kapitel %d von 3")%(chapter+1),962,440,352,24,14,MINT)
	txt(tale[0],962,461,352,34,21,GOLD)
	txt(tale[1],962,496,352,92,17,PAPER,0,true)
	for k in 2:
		var cost=T.price(g,s,tale[2+k])
		btn(tr(tale[2+k][0])+("   ·   %d €"%cost if cost else ""),962,594+k*45,352,39,g.send.bind(T.ORDER+guest_focus*2+k),GOLD if k==0 else GREEN,17,!g.can_manage(1) or s.money<cost)

func career():
	var s=g.state
	header("Meine Karriere","Deine Figur ist lokal gespeichert. Das Team sammelt Ziele und Pokale gemeinsam pro Café.")
	if g.biz.has_method("guest_card"):
		btn("Stammgäste",1082,148,260,46,inspect_guest.bind(g.biz.M.customer(s)),GREEN,18)
	var portrait=preload("res://interface/figur.gd").new()
	portrait.load_profile()
	portrait.close_up=true
	portrait.angle=-.24
	box(94,247,367,459,INK,16)
	portrait.preview(self,105,260,345,306)
	txt("Level %d von 100"%P.rank(s),116,576,315,33,18,GOLD,1)
	txt(P.status(s),109,615,335,33,17,PAPER,1)
	meter(121,663,312,MINT,P.fraction(s))
	box(482,247,861,185,PAPER)
	var wins=s.get("goal_wins",0)
	txt("Schichtziele    /    Admin-Vorschau" if g.shot and s.get("mastery",0)==25 else "Schichtziele    /    %d geschafft"%wins,505,263,782,38,23)
	var demo=g.shot and s.get("mastery",0)==25
	for i in 3:
		var limit=[1,5,15][i]
		var x=506+i*272
		var reached=demo or wins>=limit
		box(x,316,252,66,INK if reached else BG,9)
		txt(["Bronze","Silber","Gold"][i],x+16,321,125,52,19,GOLD if reached else INK)
		txt("✓" if reached else "%d / %d"%[wins,limit],x+146,321,86,52,18,MINT if reached else GREEN,2)
	txt("Der höchste Pokal steht neben dem Bürocomputer. Jedes fünfte Ziel bringt 50 XP.",507,389,807,30,16,SOFT)
	box(482,449,861,257,PAPER)
	var next="Nächstes Ziel    /    10 Gäste bedienen"
	var hint="Die letzten Verkäufe der Schicht findest du unter Finanzen."
	if g.biz.has_method("shift_goal"):
		var goal=g.biz.shift_goal(s)
		next=goal[0]+"   ·   %d / %d"%[goal[1],goal[2]]
		hint="Geschafft! Das nächste Ziel beginnt mit der neuen Schicht." if goal[3] else [
			"Bediene die Gäste selbst an der Kasse. Automatische Verkäufe zählen hier nicht.",
			"Halte Kaffee und Gebäck bereit. Jede Bestellung innerhalb von 18 Sekunden zählt.",
			"Verkaufe drei verschiedene Produkte. Doppelte Portionen zählen als eine Sorte.",
			"Drücke beim Brühen im grünen Bereich nochmals E und verkaufe die Tasse."
		][posmod(s.shift-1,4)]
	txt(next,507,468,806,43,23,INK)
	txt(hint,507,514,796,67,18,SOFT,0,true)
	tab("Talente",507,619,249,58,"board",GREEN)
	btn("Hauskarte",773,619,253,58,house_menu,INK,18)
	tab("Projekte",1043,619,263,58,"projects",GOLD)

func desktop():
	work.dashboard(self)

func check_admin(field):
	if field.text=="KIEZ-088": g.Service.admin(g)
	else: g.message("Falscher Code")

func ticket_pick(id):
	if id<0:
		ticket.pop_back()
	else:
		ticket.append(id)
	refresh()

func turn_card(delta):
	card_page+=delta
	refresh()

func checkout_ticket(method):
	if customer!=g.state.sold+g.state.get("lost",0) or !g.state.open or !g.state.stock[g.wanted()]:
		g.resume()
		return
	var order=g.basket()
	var chosen=ticket.duplicate()
	order.sort()
	chosen.sort()
	if order!=chosen:
		g.message("Der Bon stimmt nicht mit der Bestellung überein")
		return
	cook(method)

func till():
	var s=g.state
	var ids=Shop.available(s)
	var pages=ceili(ids.size()/12.)
	card_page=clampi(card_page,0,pages-1)
	box(65,62,1310,686,"503627",12)
	box(76,73,1288,664,BG,8)
	txt("Kasse A" if !s.get("express",[]).is_empty() else "An der Theke",112,94,550,58,36).add_theme_font_override("font",TITLE)
	txt("Vorrat je Sorte",114,151,430,33,18,SOFT)
	if pages>1:
		btn("‹",622,109,55,48,turn_card.bind(-1),INK,24,card_page==0)
		txt("%d / %d"%[card_page+1,pages],678,109,100,48,19,INK,1)
		btn("›",780,109,55,48,turn_card.bind(1),INK,24,card_page+1>=pages)
	for n in mini(12,ids.size()-12*card_page):
		var id=ids[n+12*card_page]
		var x=110+370*(n%2)
		var y=200+80*floori(n/2.)
		var left=s.stock[id]-ticket.count(id)
		var off=left<=0 or ticket.size()>=g.basket().size()
		btn("",x,y,354,68,ticket_pick.bind(id),PAPER,19,off)
		txt(g.FOOD[id],x+15,y,276,68,18,SOFT if off else INK)
		txt("× %d"%maxi(0,left),x+284,y,55,68,18,SOFT if off else GREEN,2)
	box(862,101,469,603,PAPER,4)
	for n in 28: box(869+n*16,699,8,9,BG,4)
	txt("BON   /   %03d"%(customer+1),890,124,300,36,17,SOFT)
	btn("×",1256,116,49,44,g.resume,BG,24)
	txt(g.order_name(),890,166,408,82,23,INK,0,true)
	box(890,256,410,2,"d6c6ab",0)
	txt("Deine Auswahl",890,272,236,42,19,GREEN)
	btn("Zurücknehmen",1135,272,164,42,ticket_pick.bind(-1),BG,16,ticket.is_empty())
	if ticket.is_empty(): txt("Links die Artikel antippen",890,331,405,47,19,SOFT)
	for i in ticket.size(): txt("1 × "+g.FOOD[ticket[i]],890,329+43*i,408,42,20)
	var full=ticket.size()==g.basket().size()
	var order=g.basket()
	var chosen=ticket.duplicate()
	chosen.sort()
	order.sort()
	var ok=chosen==order
	if full and !ok: txt("Bitte Auswahl prüfen",890,421,407,38,19,"9d432b")
	box(890,474,410,2,"d6c6ab",0)
	txt("Gesamt",890,490,190,57,22)
	txt("%d €"%g.offer(),1080,490,216,57,33,GREEN,2)
	btn("Bar kassieren",890,571,196,76,checkout_ticket.bind(4),GOLD,18,!ok)
	btn("Karte",1100,571,199,76,checkout_ticket.bind(180),GREEN,18,!ok)

func kaffee_open(unit):
	set_meta("station",unit)
	g.menu("kaffee")

func counter_page(name):
	if name=="pay":
		till()
		return
	var s=g.state
	box(336,114,768,582,BG,22)
	txt({"coffee":"Kaffeestation","pay":"Kasse","oven":"Backstube","admin":"Testcafé","abschluss":"Tagesabschluss"}[name],380,142,670,60,35)
	if name!="abschluss": btn("Schließen",380,613,680,52,g.resume if g.playing else g.leave,"e2ebe3")
	match name:
		"admin":
			txt("Alle Geräte und Rezepte testen · Ohne Speichern",380,234,670,54,22)
			var field=LineEdit.new()
			field.placeholder_text="Admin-Code"
			field.add_theme_font_size_override("font_size",24)
			place(field,380,328,680,62)
			btn("Testcafé öffnen",380,424,680,60,check_admin.bind(field))
			field.grab_focus()
		"coffee":
			var id=clampi(g.target,0,1)
			Preview.dish(self,id,930,122,130)
			if !g.lesson.active and s.has("winter") and s.winter.fit&8:
				txt("Spezialitäten",380,506,680,30,18,SOFT)
				for k in 3:
					var known=s.winter.recipes&(1<<(5+k))
					var title=["Vollmilch","Haferdrink","Mandeldrink"][k]
					var drink=["Cortado","Haferlatte","Mandelmokka"][k]
					btn("",380+232*k,540,216,58,g.send.bind(390+k),PAPER,14,!known or !g.can_manage(1))
					txt(drink,394+232*k,544,150,28,17)
					txt(title,394+232*k,569,150,24,14,SOFT)
					txt(str(s.winter.get("ready",[0,0,0])[k]),540+232*k,540,42,58,24,GREEN,2)
			if s.get("on_tray",[false,false])[id]:
				txt(g.FOOD[id],380,208,540,40,26,GREEN)
				txt("%d auf der Maschine   ·   %d gesamt"%[s.get("tray_count",[1,1])[id],s.stock[id]],380,254,680,34,19,SOFT)
				box(380,312,680,164,PAPER)
				txt("Stell die Tassen zur Seite, bevor du neu brühst.",408,328,624,48,19)
				btn("Tassen abstellen",408,388,624,64,cook.bind(id),GREEN,22)
				return
			txt(g.FOOD[id],380,208,540,40,26,GREEN)
			var Coffee=g.biz.Coffee
			var expected=Coffee.quality(s,id)
			txt("%s   ·   Qualität %d"%[Coffee.machine(s,id)[0],expected],380,254,540,34,19,SOFT)
			if !g.lesson.active: btn("Abstimmen",880,250,180,42,func(): kaffee_open(id),"e2ebe3",17,!g.can_manage(1))
			var most=1 if g.lesson.active else Coffee.capacity(s,id)
			var wide=(680.-16.*(most-1))/most
			for i in most:
				var count=i+1
				var x=380+(wide+16)*i
				var tile=btn("",x,304,wide,180,cook.bind(181+id*3+i if i<3 else Coffee.ORDER+70+id),PAPER)
				tile.tooltip_text="%d × %s"%[count,g.FOOD[id]]
				for k in count: Preview.dish(self,id,x+wide*.5-46-(count-1)*(25 if most<4 else 13)+k*(50 if most<4 else 26),312,92)
				txt("%d × %s"%[count,g.FOOD[id]],x+10,412,wide-20,54,23 if most<4 else 19,INK,1)
		"oven":
			var k=0
			for i in Shop.available(s):
				if i<2 or i>=8: continue
				var x=380+k%2*350
				var y=224+floori(k/2.)*120
				var recipe=Shop.TREATS[i-4][3] if i>=4 else ("Teig" if i==2 else "Teig + Käse")
				btn("",x,y,330,106,cook.bind(i if i<4 else 80+i),PAPER)
				var photo=TextureRect.new()
				photo.texture=load("res://ware/menu/%d.png"%i)
				photo.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
				photo.stretch_mode=TextureRect.STRETCH_KEEP_ASPECT_CENTERED
				photo.mouse_filter=Control.MOUSE_FILTER_IGNORE
				place(photo,x+2,y+5,96,96)
				txt(g.FOOD[i],x+101,y+14,217,42,21,INK)
				txt(recipe,x+101,y+54,220,32,16,SOFT)
				k+=1
		"abschluss":
			btn("Nach Hause",380,613,420,52,g.home.visit,GOLD,20)
			btn("Schließen",812,613,248,52,g.resume,"e2ebe3")
			var r=s.receipt
			if r.is_empty(): return
			var result=r[1]+r[4]-r[2]-r[3]
			var lines=["Tag %d   ·   %d kalte Getränke entsorgt"%[r[0],r[5]],"Bar %d €     Karte inkl. Service %d €"%[r[6],r[7]],"Einnahmen inkl. Aufträge und Trinkgeld    %d €"%r[1],"Schichtboni    +%d €"%r[4],"Einkauf und Ausbau    −%d €"%r[2],"Löhne    −%d €"%r[3],"Ergebnis    %+d €"%result]
			if s.has("guard_summary") and s.get("security",0)>0:
				lines[5]+="   ·   davon Alex %d €   ·   %d Meldungen"%s.guard_summary
			var detail=s.get("statement",[])
			if detail.size()==10:
				lines[4]="Ausgaben inkl. Betrieb    −%d €"%r[2]
				lines.append("Gegangen %d · Beschwerden %d · Kulanz %d € · Verderb %d"%[detail[0],detail[1],detail[2],detail[7]])
				lines.append("Miete %d · Strom %d · Wasser %d · Zins %d · Tilgung %d · Projekte +%d €"%[detail[3],detail[4],detail[5],detail[6],s.get("last_instalment",0),detail[8]])
			if s.get("duties",[0,0])!=[0,0]: lines.append("Wochensteuer %d € · Versicherung %d €"%s.duties)
			if s.get("blend_bill",0): lines[4]+="   ·   Bohnen, Sirup und Drinks %d €"%s.blend_bill
			var ad=s.get("ad_result",[])
			if ad.size()==5 and (ad[2] or ad[4]):
				lines.append("Werbung · Gäste: %d · Käufe: %d · Kosten %d € · Netto %+d € · Anfahrt %d €"%[ad[0],ad[1],ad[2],ad[3]-ad[2],ad[4]])
			var fleet=s.get("branch_result",[])
			if fleet.size()==4 and (fleet[0] or fleet[2]):
				lines.append("Lieferwagen · Touren: %d · +%d €   ·   Filialen · Gäste: %d · %+d €"%fleet)
			for i in lines.size(): txt(lines[i],380,202+i*minf(27.,274./lines.size()),680,27,21 if i==6 else 16,GREEN if i==6 else INK)
			var rater=s.get("last_reviews",[0])
			box(378,481,680,113,INK,7)
			if !rater[0]:
				txt("Heute noch keine Gästebewertungen",395,514,645,43,20,PAPER,1)
			else:
				var avg=float(rater[1]+rater[2]+rater[3]+rater[4])/(4*rater[0])
				txt("Gästestimmen   ·   Bons: %d   ·   %.1f / 5"%[rater[0],avg],398,487,635,35,19,GOLD)
				for i in 4:
					var title=["Einrichtung","Wartezeit","Wohlbefinden","Musik"][i]
					txt("%s   %.1f / 5"%[title,float(rater[i+1])/rater[0]],398+i%2*325,524+floori(i/2.)*31,318,30,17,PAPER)

var inventory_page=0
func furniture_page(index):
	inventory_page=index
	refresh()

var collection=0
func next_collection():
	collection=(collection+1)%(6 if g.build.Studio.ITEMS.size()>25 else (5 if g.build.Studio.ITEMS.size()>19 else 4))
	refresh()

func open_showroom():
	collection=1
	g.menu("moebel")

func stored_model(s,model):
	for k in s.extra.size():
		if s.extra[k][0]==model and s.extra[k][1]==null: return k
	return -1

func show_collection(k):
	collection=k
	refresh()

const COLLECTIONS=["Design","Lounge","Raumbau","Werkstatt","Module","Klassik"]
func furniture_store():
	var s=g.state
	var b=g.build
	shell("moebel")
	header("Möbelkatalog","Kanten rasten ein   ·   R dreht   ·   F wechselt die Oberfläche" if collection==5 else "Zusatzmöbel je Modell  ·  +1 alle vier Level, maximal vier")
	var count=b.Studio.ITEMS.size()
	for k in (6 if count>25 else (5 if count>19 else 4)):
		btn(COLLECTIONS[k],94+k*134,241,128,40,show_collection.bind(k),INK if k==collection else PAPER,17)
	if collection==2:
		txt("Ab Level 30   ·   Zwei Bestellseiten je Gerät im Erdgeschoss.\nZwei Monitore zeigen die Nummern bis zur Abholung.",100,607,790,96,19,GREEN,0,true)
	for row in 7:
		var i=row+[0,7,14,19,26,32][collection]
		if i>=7+count or (collection==2 and i>=19) or (collection==4 and i>=32): break
		var locked=i==14 and P.rank(s)<g.Lounge.LEVEL
		var x=94+row%2*403
		var y=291+int(row/2)*104
		var amount=b.count(s,i)
		box(x,y,395,97,PAPER)
		Preview.fitted(self,b.Studio.make(i) if i>6 else b.model(g,i).duplicate(0),x+8,y+6,88,85)
		txt(b.title(i),x+106,y+4,216,28,17)
		var gain=""
		if i>=26 and i<32 and ResourceLoader.exists("res://spielsystem/werkstatt.gd"): gain=load("res://spielsystem/werkstatt.gd").EFFECTS[i-26]
		elif g.biz.District.has_method("gain_text"): gain=g.biz.District.gain_text(s,i)
		txt(gain,x+106,y+31,276,22,14,GREEN)
		var limit=b.limit(s)
		txt("%d / %d"%[amount,limit],x+322,y+4,60,28,17,SOFT,2)
		var stored=stored_model(s,i) if amount>=limit else -1
		if stored>=0:
			btn("Platzieren   ·   Nr. %02d"%(stored+1),x+106,y+56,277,34,b.begin.bind(g,stored+10),GOLD,16,!g.can_manage(8))
		elif amount>=limit:
			txt("Alle aufgestellt",x+106,y+56,277,34,16,SOFT)
		else:
			btn("Ab Level 30" if locked else "Kaufen   ·   %d €"%b.price(i),x+106,y+56,277,34,g.team_buy.bind(i),GREEN,16,locked or !g.can_manage(1) or s.money<b.price(i))
	txt("Dein Inventar",916,241,300,40,21)
	var pages=maxi(1,ceili(s.extra.size()/6.))
	inventory_page=clampi(inventory_page,0,pages-1)
	if s.extra.is_empty(): txt("Gekaufte Zusatzmöbel erscheinen hier.",916,291,430,40,17,SOFT)
	for i in 6:
		var k=i+6*inventory_page
		if k>=s.extra.size(): break
		var item=s.extra[k]
		var y=291+i*62
		var sale=g.can_manage(8) and item[1]==null and b.has_method("sell_stored")
		box(916,y,430,56,PAPER)
		Preview.fitted(self,b.Studio.make(item[0]) if item[0]>6 else b.model(g,item[0]).duplicate(0),922,y+3,54,50)
		var paint=s.get("finishes",{}).get(str(k),0)
		var painted=paint>0 and paint<b.FINISHES.size()
		txt(b.title(item[0]).split(" · ")[0] if painted else b.title(item[0]),984,y+(4 if painted or sale else 0),132 if sale else 238,26 if painted or sale else 56,16)
		if painted or sale: txt(b.FINISHES[paint] if painted else "Im Lager",984,y+29,132 if sale else 238,22,13,SOFT)
		if sale: btn("Verkauf %d €"%floori(b.price(item[0])*.55),1122,y+10,114,36,b.sell_stored.bind(g,k),GOLD,13)
		btn("Platzieren" if item[1]==null else "Versetzen",1242,y+10,96,36,b.begin.bind(g,k+10),"e4f0e9",15,!g.can_manage(8))
	if pages>1:
		btn("‹",916,667,80,37,furniture_page.bind(inventory_page-1),"e4f0e9",22,inventory_page==0)
		txt("%d / %d"%[inventory_page+1,pages],1000,667,262,37,18,INK,1)
		btn("›",1266,667,80,37,furniture_page.bind(inventory_page+1),"e4f0e9",22,inventory_page+1>=pages)

func room_field(label,hint,y):
	txt(label,92,y,428,30,17,MINT)
	var field=LineEdit.new()
	field.placeholder_text=hint
	field.add_theme_font_size_override("font_size",19)
	field.max_length=200
	place(field,92,y+32,428,47)
	return field

func online_panel():
	var url=room_field("Gemeinsamer Server","https://…onrender.com",241)
	url.text=g.options.get_value("network","relay","")
	var passphrase=room_field("Spielpasswort","Mindestens 8 Zeichen",329)
	passphrase.max_length=64
	passphrase.secret=true
	var code=room_field("Einladungscode für Gäste","Als Host leer lassen",417)
	code.max_length=6
	var status=txt("Der Host speichert das gemeinsame Café.",92,503,428,43,16,PAPER)
	btn("Café eröffnen",92,556,206,54,func():
		if code.text!="": status.text="Als Host bitte das Codefeld leeren."
		else: status.text=g.open_room(url.text,"",passphrase.text)
	,GOLD)
	btn("Beitreten",308,556,212,54,func():
		if code.text.strip_edges()=="": status.text="Bitte den Einladungscode eingeben."
		else: status.text=g.open_room(url.text,code.text.strip_edges(),passphrase.text)
	,"286250")
	tab("Zurück",92,630,428,50,"freunde","20473e")

const RIGHTS=[["Einkauf","Waren bestellen und Geld des Cafés ausgeben"],["Personal","Leute einstellen, Dienste und Wachdienst planen"],["Ausbau","Räume, Maschinen und Rezepte freischalten"],["Scanner","Möbel kaufen, stellen und umräumen"]]
func permissions():
	header("Zugriffsrechte","Gültig bis zur Trennung. Neue Gäste starten mit allen vier Rechten.")
	var row=0
	for peer in g.poses:
		if peer==1: continue
		var y=243+row*64
		box(94,y,1244,57,PAPER)
		txt("Mitspieler %d"%(row+1),112,y+5,139,46,19)
		for j in 4:
			var flag=1<<j
			var allowed=g.allowed_role(peer,flag)
			btn(RIGHTS[j][0]+(" · an" if allowed else " · aus"),256+j*203,y+5,194,46,g.toggle_role.bind(peer,flag),GREEN if allowed else INK,18,!g.host)
		if g.host: btn("Bestätigen?" if removing==peer else "Entfernen",1080,y+5,236,46,remove_peer.bind(peer),GOLD,17)
		row+=1
	if row==0:
		box(94,243,1244,313,PAPER)
		txt("Noch keine Mitspieler verbunden.",126,268,760,52,28)
		var code=str(g.get("room_code") if g.get("room_code") else "")
		if g.online and code!="":
			txt("Gib diesen Code weiter. Deine Freunde wählen im Startmenü „Mit Freunden“ und dann „Online“.",126,330,760,64,20,SOFT,0,true)
			box(926,284,380,142,INK)
			txt("Einladungscode",950,299,332,34,18,MINT,1)
			txt(code,950,335,332,72,48,GOLD,1)
		else:
			txt("Öffne das Café im Startmenü unter „Mit Freunden“. Online bekommst du einen Code zum Weitergeben, im Heimnetz reicht deine lokale IP.",126,330,760,64,20,SOFT,0,true)
		txt("Bis zu fünf Freunde arbeiten mit. Gespeichert wird nur bei dir als Host.",126,478,1160,44,19,GREEN)
	for j in 4:
		var x=94+j*314
		box(x,576,302,128,PAPER)
		txt(RIGHTS[j][0],x+20,588,262,36,21)
		txt(RIGHTS[j][1],x+20,627,262,64,17,SOFT,0,true)

func personnel_access():
	return g.host or (g.has_method("allowed_role") and g.allowed_role(g.multiplayer.get_unique_id(),2))

func complaint(s):
	var incident=s.get("table_incident",[])
	if incident.size()!=2 or s.time>=incident[1]: return
	var index=incident[0]
	if index<0 or index>=g.guests.TABLES.size() or !g.guests.TABLES[index].is_finite(): return
	var chair=g.guests.chair(index)
	var point=g.Ausbau.world(chair)+Vector3.UP*1.72
	var spot=Vector2(720,184)
	if !g.cam.is_position_behind(point):
		var screen=g.cam.unproject_position(point)-g.ui.offset
		spot=Vector2(clampf(screen.x,253,1187),clampf(screen.y-60,196,576))
	var panel=Rect2(spot-Vector2(222,39),Vector2(444,78))
	look.glass(panel,20,Color(.47,.17,.13,.93))
	tag(panel.position.x+20,panel.position.y+7,410,31,"Hey! Runter von meinem Tisch!",PAPER,21)
	tag(panel.position.x+20,panel.position.y+40,410,29,"Tisch %d   ·   Beschwerde   ·   1 von 5 Sternen"%(index+1),GOLD,16)
