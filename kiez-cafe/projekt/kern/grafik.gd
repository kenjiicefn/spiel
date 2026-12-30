extends RefCounted

const NAMES=["Niedrig","Mittel","Hoch","Ultra"]
const SCALE=[.7,.85,1.,1.]
const SAMPLES=[Viewport.MSAA_DISABLED,Viewport.MSAA_DISABLED,Viewport.MSAA_2X,Viewport.MSAA_4X]
const RANGE=[0.,25.,44.,64.]
const LIMITS=[0,30,60,90,120,144]

static func index(options):
	return clampi(int(options.get_value("game","graphics",2)),0,3)

static func limit(options):
	var fps=options.get_value("game","fps_limit",0)
	return fps if fps in LIMITS else 0

static func apply(g):
	var i=index(g.options)
	var viewport=g.get_viewport()
	# Only scale the 3D world. Text and menus remain at window resolution.
	viewport.scaling_3d_scale=SCALE[i]
	viewport.msaa_3d=SAMPLES[i]
	viewport.mesh_lod_threshold=[3.,2.,1.,.6][i]
	g.city.daylight.shadow_enabled=i>0
	if i>0: g.city.daylight.directional_shadow_max_distance=RANGE[i]
	preload("res://kern/sicht.gd").apply(g.city,i)
	if !g.city.has_node("Sichtblocker"): preload("res://kern/blocker.gd").build(g.city)
	viewport.use_occlusion_culling=true
	Engine.max_fps=limit(g.options)
