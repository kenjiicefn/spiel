extends RefCounted
# The world fills every window shape. Menus are laid out for 1440 × 810 and
# stay in the middle, the camera never sees less than in 16:9.
const BASE=Vector2(1440,810)

static func margin(seen): return ((seen-BASE)*.5).max(Vector2.ZERO).floor()

# A window taller than 16:9 keeps the width of the picture and gains height.
static func lens(view,seen):
	return rad_to_deg(2.*atan(tan(deg_to_rad(view)*.5)*maxf(1.,seen.y*BASE.x/(seen.x*BASE.y))))

static func fit(g):
	var seen=g.get_viewport().get_visible_rect().size
	g.cam.fov=lens(g.options.get_value("game","view",69.),seen)
	var before=g.ui.offset
	g.ui.offset=margin(seen)
	for layer in [g.screens,g.guide,g.panel]:
		layer.set_anchors_preset(Control.PRESET_TOP_LEFT)
		layer.position=Vector2.ZERO
		layer.size=BASE
	# Shades behind the menus reach to the edge of the window.
	if g.page!="" and before!=g.ui.offset: g.screens.refresh()
