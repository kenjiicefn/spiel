extends Node3D
var rain=GPUParticles3D.new()
var snow=GPUParticles3D.new()
# Second shower and second snowfall over the open market court.
var court
var flurry
# Leaves in autumn and petals in spring, drifting from the trees.
var drift=GPUParticles3D.new()
var current=-1
var look=[]

func _ready():
	add_child(rain)
	add_child(snow)
	add_child(drift)
	if DisplayServer.get_name()=="headless": return
	for layer in [rain,snow]:
		layer.emitting=false
		layer.position=Vector3(0,8,14)
		layer.amount=1350 if layer==rain else 1100
		layer.lifetime=1.1 if layer==rain else 6.
		layer.visibility_aabb=AABB(Vector3(-33,-12,-8),Vector3(66,14,16))
		var motion=ParticleProcessMaterial.new()
		motion.emission_shape=ParticleProcessMaterial.EMISSION_SHAPE_BOX
		motion.emission_box_extents=Vector3(30,.15,6.6)
		motion.direction=Vector3(.09,-1,0)
		motion.spread=3. if layer==rain else 12.
		motion.initial_velocity_min=8. if layer==rain else 1.4
		motion.initial_velocity_max=motion.initial_velocity_min*1.22
		motion.gravity=Vector3(.2,-1.,0) if layer==rain else Vector3(.1,-.12,0)
		if layer==snow:
			# Thick flakes, otherwise they vanish in front of bright walls.
			motion.scale_min=1.5
			motion.scale_max=2.8
		layer.process_material=motion
		var mat=StandardMaterial3D.new()
		mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color=Color(.75,.86,.98,.44) if layer==rain else Color(.94,.97,1.,.92)
		# Drops and flakes right in front of the eyes fade out.
		mat.distance_fade_mode=BaseMaterial3D.DISTANCE_FADE_PIXEL_ALPHA
		mat.distance_fade_min_distance=.3
		mat.distance_fade_max_distance=1.1
		layer.material_override=mat
		layer.draw_pass_1=load("res://stadt/modelle/%s.res"%("Regentropfen" if layer==rain else "Schneeflocke"))
		if layer==snow:
			mat.billboard_mode=BaseMaterial3D.BILLBOARD_PARTICLES
			mat.billboard_keep_scale=true
		layer.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	court=rain.duplicate()
	court.position=Vector3(24,8,29.4)
	court.amount=620
	court.process_material=rain.process_material.duplicate()
	court.process_material.emission_box_extents=Vector3(7.2,.15,6.8)
	court.visibility_aabb=AABB(Vector3(-9,-12,-8),Vector3(18,14,16))
	add_child(court)
	snow.preprocess=6.
	flurry=snow.duplicate()
	flurry.position=court.position
	flurry.amount=620
	flurry.process_material=snow.process_material.duplicate()
	flurry.process_material.emission_box_extents=Vector3(9.,.15,6.8)
	flurry.visibility_aabb=AABB(Vector3(-11,-12,-8),Vector3(22,14,16))
	add_child(flurry)
	drift.emitting=false
	drift.position=Vector3(0,4.3,14)
	drift.amount=170
	drift.lifetime=7.
	drift.preprocess=7.
	drift.visibility_aabb=AABB(Vector3(-36,-6,-8),Vector3(72,8,16))
	drift.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	drift.draw_pass_1=load("res://stadt/modelle/Blatt.res")
	var fall=ParticleProcessMaterial.new()
	fall.emission_shape=ParticleProcessMaterial.EMISSION_SHAPE_BOX
	fall.emission_box_extents=Vector3(32,.9,6.2)
	fall.direction=Vector3(.35,-1,.1)
	fall.spread=14.
	fall.initial_velocity_min=.45
	fall.initial_velocity_max=.72
	fall.gravity=Vector3.ZERO
	drift.process_material=fall
	drift.material_override=ShaderMaterial.new()
	drift.material_override.shader=preload("res://stadt/blatt.gdshader")

func leaves(season,dry):
	drift.emitting=dry and season in [0,2]
	drift.visible=drift.emitting
	if !drift.emitting: return
	var fall=drift.process_material
	fall.scale_min=.045 if season==0 else .1
	fall.scale_max=fall.scale_min*1.4
	drift.material_override.set_shader_parameter("tone0",Color("eb9fa9" if season==0 else "b8651f"))
	drift.material_override.set_shader_parameter("tone1",Color("fbdcd7" if season==0 else "dcab3a"))

const Kit=preload("res://stadt/bausatz.gd")
const Management=preload("res://spielsystem/management.gd")

func refresh(s,seasonal={},garlands=[]):
	var mode=s.get("weather",0)
	var season=Management.season(s)
	if look!=[season,mode]:
		if DisplayServer.get_name()!="headless": leaves(season,mode<2)
		look=[season,mode]
		Kit.season(season,mode==2)
		for id in seasonal: seasonal[id].visible=id==season
		for i in garlands.size(): garlands[i].visible=i==maxi(0,season-1)
		if is_inside_tree():
			get_tree().set_group("springbrunnen","visible",season!=3)
			preload("res://stadt/hofwand.gd").winter(get_tree(),season==3)
	if DisplayServer.get_name()=="headless": return
	if mode==2 and season==3: mode=3
	if mode==current: return
	current=mode
	rain.emitting=mode==2
	snow.emitting=mode==3
	court.emitting=rain.emitting
	flurry.emitting=snow.emitting
	# The surface shader wets the ground and draws the puddles.
	if ProjectSettings.has_setting("shader_globals/wet"):
		RenderingServer.global_shader_parameter_set("wet",1. if rain.emitting else 0.)
