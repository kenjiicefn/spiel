extends RefCounted

const NAMES=["Niedrig","Mittel","Hoch","Ultra"]
const SCALE=[.7,.85,1.,1.]
const SAMPLES=[Viewport.MSAA_DISABLED,Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X]
const RANGE=[0.,25.,44.,64.]
const LIMITS=[0,30,60,90,120,144]

static func index(options):
	return clampi(int(options.get_value("game","graphics",2)),0,3)

# A new player has never chosen a profile, then the game finds the right one.
static func automatic(options):
	return options.get_value("game","graphics_auto",!options.has_section_key("game","graphics"))

const SETTLE=4.
const MEASURE=8.
static var waited=0.
static var measured=0.
static var frames=0
static var drawn=0.
# The lowest profile that was too much for this computer since the start.
static var failed=4

# What to do after one measurement: milliseconds of the graphics card, 0 if unknown.
static func judge(level,fps,gpu,goal,limit_level):
	# A busy processor does not get faster with fewer pixels.
	if fps<goal*.85: return -1 if level>0 and (gpu<=0. or gpu>600./goal) else 0
	return 1 if level<3 and level+1<limit_level and gpu>0. and gpu<250./goal else 0

static func again():
	waited=0.
	measured=0.
	frames=0
	drawn=0.

static func watch(g,dt):
	if !g.is_processing() or !g.playing or g.page!="" or !automatic(g.options) or DisplayServer.get_name()=="headless" or !g.get_window().has_focus():
		again()
		return
	waited+=dt
	if waited<SETTLE: return
	measured+=dt
	frames+=1
	drawn+=RenderingServer.viewport_get_measured_render_time_gpu(g.get_viewport().get_viewport_rid())
	if measured<MEASURE: return
	var screen=DisplayServer.screen_get_refresh_rate()
	var goal=minf(60.,screen if screen>0. else 60.)
	if limit(g.options): goal=minf(goal,limit(g.options))
	var level=index(g.options)
	var change=judge(level,frames/measured,drawn/frames,goal,failed)
	again()
	if !change: return
	if change<0: failed=level
	g.options.set_value("game","graphics_auto",true)
	g.options.set_value("game","graphics",level+change)
	g.options.save("user://settings.cfg")
	apply(g)
	g.message("Grafik angepasst   ·   %s"%TranslationServer.translate(NAMES[level+change]))

static func limit(options):
	var fps=options.get_value("game","fps_limit",0)
	return fps if fps in LIMITS else 0

static func apply(g):
	var i=index(g.options)
	var viewport=g.get_viewport()
	# Only scale the 3D world. Text and menus remain at window resolution.
	viewport.scaling_3d_scale=SCALE[i]
	viewport.msaa_3d=SAMPLES[i]
	# Two pixels of leeway are invisible and save a fifth of all triangles.
	viewport.mesh_lod_threshold=[3.5,2.7,2.,1.][i]
	g.city.daylight.shadow_enabled=i>0
	if i>0: g.city.daylight.directional_shadow_max_distance=RANGE[i]
	preload("res://kern/sicht.gd").apply(g.city,i)
	if !g.city.has_node("Sichtblocker"): preload("res://kern/blocker.gd").build(g.city)
	viewport.use_occlusion_culling=true
	RenderingServer.viewport_set_measure_render_time(viewport.get_viewport_rid(),automatic(g.options))
	Engine.max_fps=limit(g.options)
