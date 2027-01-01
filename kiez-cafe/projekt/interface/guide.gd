extends Control

var game
var grid = AStarGrid2D.new()
var layout = ""
var route = PackedVector2Array()
var next = 0.0
var destination = -1
var metres = 0.0
const FONT = preload("res://fonts/nunito.ttf")
const GOALS = [Vector2(-2.7, -3.1), Vector2(0.15, -3.1), Vector2(2.72, -3.1), Vector2( - 0.63, -2.16), Vector2(2.74, -2.16), Vector2(1.8, 20.5), Vector2(-10.2, 20.5), Vector2(-22.2, 20.5), Vector2(24, -27.2), Vector2(14, 42.36), Vector2(24, 42.36), Vector2(34, 42.36), Vector2(-1.5, 7.5), Vector2(0, -2.5), Vector2(4.12, -8.85),Vector2(-36,20),Vector2(42,20),Vector2(11.6,23.71),Vector2(36.4,23.71)]
const TITLES = ["Espresso", "Latte", "Ofen", "Kasse", "Büro", "Kino Nova", "Blumen Mira", "Buchhaus", "Supermarkt", "Obsthof", "Rösterei", "Backstube", "Warenannahme", "Dein Café", "Wareneingang","Westend","Osttor","Wohnwerk","Bauhof"]
const GOLD = Color("f4bd6f")
const MINT = Color("72ebc0")
func setup(g):
	game = g
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	grid.region = Rect2i(-98, -60, 197, 153)
	grid.cell_size = Vector2(0.5, 0.5)
	grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	grid.default_compute_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	grid.default_estimate_heuristic = AStarGrid2D.HEURISTIC_OCTILE
	grid.update()
func rebuild():
	var city = game.city
	var current = str(city.divider.visible) + str(city.terrace.visible)+city.layout_key+str(game.state.machines)+str(game.state.projects)+str(game.state.extra)
	if layout == current: return
	layout = current
	for x in range(-98, 99):
		for z in range(-60, 93):
			var id = Vector2i(x, z)
			var p = Vector2(id) * 0.5
			grid.set_point_solid(id, !city.allowed(p))
			if p.y > 10 and p.y < 18 and abs(p.x + 9) > 1 and abs(p.x - 17) > 1 and abs(p.x - 31) > 1: grid.set_point_weight_scale(id, 1.55)
func node_at(p):
	var origin = Vector2i((p * 2).round())
	for d in 5:
		for x in range( - d, d + 1):
			for y in range( - d, d + 1):
				var v = origin + Vector2i(x, y)
				if grid.is_in_boundsv(v) and !grid.is_point_solid(v): return v
	return origin
func ground_position():
	if game.pos.x>500: return Vector2(0,7.2)
	if game.pos.x>300: return Vector2(game.pos.x-300,game.pos.y)
	if game.pos.x>90: return Vector2(10.82,-2.84)
	if game.pos.x< -90: return Vector2(-4.3,2.85)
	return game.pos

func calculate(index):
	destination = index
	route.clear()
	metres = 0.0
	if index < 0: return
	rebuild()
	route = grid.get_point_path(node_at(ground_position()), node_at(GOALS[index]))
	for j in range(1, route.size()): metres += route[j - 1].distance_to(route[j])
func step(dt):
	visible = game.pos.x<90 and game.playing and game.page == "" and game.destination >= 0
	if !visible: return
	if game.pos.distance_to(GOALS[game.destination])<1.6:
		game.message(TITLES[game.destination]+"   ·   Ziel erreicht")
		game.destination=-1
		calculate(-1)
		visible=false
		return
	next -= dt
	if next < 0 or destination != game.destination:
		calculate(game.destination)
		next = 0.23
	queue_redraw()
func _draw():
	if !visible or destination < 0: return
	var aim = game.pos
	for p in route:
		aim = p
		if aim.distance_to(game.pos) > 1.64: break
	var turn = (aim - game.pos).rotated(game.yaw)
	var angle = atan2(turn.x, - turn.y)
	var x = size.x * 0.5
	var look=game.screens.look
	var name=tr(TITLES[destination])
	var far=("%d m" % maxi(1,ceili(metres)) if route.size() else tr("Kein Weg"))
	var w=look.wide(name,19)+look.wide(far,19)+92.
	look.glass(Rect2(x-w*.5, 24, w, 50),18,look.GLASS,self)
	arrow(self, Vector2(x-w*.5+30, 50), angle, GOLD, 10)
	draw_string(FONT, Vector2(x-w*.5+54, 56), name, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, Color.WHITE)
	draw_string(FONT, Vector2(x+w*.5-20-look.wide(far,19), 56), far, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, GOLD)
	if metres > 1.6:
		for j in range(2, mini(11, route.size()), 2):
			var world = Vector3(route[j].x, 0.075, route[j].y)
			if game.cam.is_position_behind(world): continue
			var screen = game.cam.unproject_position(world)-game.ui.offset
			if screen.y < size.y * 0.53 or screen.y > size.y * 0.89: continue
			draw_circle(screen, 7.0, Color("112722bf"))
			draw_circle(screen, 4.7, GOLD)
func arrow(canvas, p, a, c, r):
	var poly = PackedVector2Array()
	for v in [Vector2(0, -1.27), Vector2(0.86, 1), Vector2(0, 0.59), Vector2( - 0.86, 1)]: poly.append(p + v.rotated(a) * r)
	canvas.draw_colored_polygon(poly, c)
func xy(p):
	return Vector2(414, 245) + p * Vector2(8.15, 7.08)
func block(canvas, x, y, w, h, tone):
	canvas.draw_rect(Rect2(xy(Vector2(x, y)), Vector2(w * 8.15, h * 7.08)), Color(tone))
func map_draw(m):
	m.draw_style_box(game.screens.style("153a34", 19), Rect2(0, 0, 830, 606))
	for i in 20:
		for j in 14:
			m.draw_circle(Vector2(17 + 42 * i, 17 + 43 * j), 1, Color("2d514a"))
	block(m, -49, 6, 98, 16, "42645c")
	block(m, 16, -30, 16, 36, "42645c")
	block(m, 6, 22, 36, 24, "356752")
	block(m, -6, -5, 18, 11, "967248")
	block(m, -5, -4, 16, 9, "b59161")
	block(m, -49, 10, 98, 8, "233b39")
	block(m, 20, -15.5, 8, 25.5, "233b39")
	block(m, 18, -30, 12, 10, "967248")
	for i in [-9, 17, 31]:
		for j in 8: block(m, i - 1, 10.3 + j, 2.1, 0.55, "8fa29a")
	for i in range(-46, 49, 4): block(m, i, 14, 1.8, 0.14, "82988c")
	for i in range(-12, 6, 4): block(m, 24, i, 0.14, 1.8, "82988c")
	for i in range(-44, 49, 8):
		if i in [20, 28]: continue
		for z in [8.8, 19.2]: m.draw_circle(xy(Vector2(i, z)), 4.8, Color("7fa37a"))
	for i in range(-42, 14, 7):
		if i < -6: block(m, i, -4, 6, 9, "294b43")
		if i < 4: block(m, i, 23, 6, 10, "294b43")
	for i in range(-27, 6, 6):
		block(m, 33, i, 10, 5, "294b43")
		block(m, 6, i, 9, 5, "294b43")
	m.draw_circle(xy(Vector2(24, 31)), 21, Color("8da8a0"))
	m.draw_circle(xy(Vector2(24, 31)), 17, Color("498c92"))
	m.draw_string(FONT, Vector2(26, 41), game.state.brand.left(24).to_upper(), 0, -1, 22, Color("e5e3c9"))
	m.draw_string(FONT, Vector2(25, 65), "NEUSTADT   /   LINDENVIERTEL", 0, -1, 13, Color("8eb9a6"))
	arrow(m, Vector2(790, 46), 0, Color.WHITE, 9)
	m.draw_string(FONT, Vector2(784, 29), "N", 0, -1, 14, Color.WHITE)
	m.draw_string(FONT, Vector2(38, 352), "L I N D E N S T R A S S E", 0, -1, 13, Color("9fb4a6"))
func markers(m):
	if destination >= 0 and route.size() > 1:
		var line = PackedVector2Array()
		for p in route: line.append(xy(p))
		m.draw_polyline(line, Color("19322d"), 8, true)
		m.draw_polyline(line, GOLD, 4.4, true)
	for j in [5, 6, 7, 8, 9, 10, 11, 13,15,16,17,18]:
		if j in [15,16] and !game.state.permits[j-15]: continue
		var p = xy(GOALS[j])
		var active = j == destination or (j == 13 and destination in [0, 1, 2, 3, 4, 12, 14])
		var col = GOLD if active else Color("f6f1dc")
		m.draw_circle(p, 9, Color("112b27"))
		m.draw_circle(p, 5, col)
		var offset = -30 if j in [13,10,16] else 30
		var place = p + Vector2(0, offset)
		if j == 13: place.x -= 18
		var w = FONT.get_string_size(tr(TITLES[j]), 0, -1, 16).x + 18
		m.draw_style_box(game.screens.style("112b27", 9), Rect2(place.x - w / 2, place.y - 14, w, 28))
		m.draw_string(FONT, place + Vector2( - w / 2, 6), tr(TITLES[j]), HORIZONTAL_ALIGNMENT_CENTER, w, 16, col)
	var logo=Vector2(361,41)
	m.draw_circle(logo,20,Color("d4ae6e"))
	m.draw_rect(Rect2(350,34,18,12),Color("173933"))
	m.draw_arc(logo+Vector2(7,-1),5,-PI*.5,PI*.5,14,Color("173933"),2.,true)
	m.draw_line(logo+Vector2(-12,8),logo+Vector2(11,8),Color("173933"),2.)
	var here = xy(ground_position())
	m.draw_circle(here, 14, Color("0c332a"))
	arrow(m, here, - game.yaw, MINT, 9.0)
	m.draw_string(FONT, Vector2(32, 576), tr("Du"), 0, -1, 17, MINT)
	arrow(m, Vector2(72, 569), 0, MINT, 7)
	m.draw_string(FONT, Vector2(111, 576), tr("Ausgewählte Route"), 0, -1, 17, GOLD)
