extends Node3D
var rain=GPUParticles3D.new()
var snow=GPUParticles3D.new()
var puddles=Node3D.new()
var current=-1

func _ready():
	add_child(rain)
	add_child(snow)
	add_child(puddles)
	if DisplayServer.get_name()=="headless": return
	for layer in [rain,snow]:
		layer.emitting=false
		layer.position=Vector3(0,8,14)
		layer.amount=1350 if layer==rain else 740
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
		layer.process_material=motion
		var drop=BoxMesh.new()
		drop.size=Vector3(.007,.15,.007) if layer==rain else Vector3.ONE*.029
		var mat=StandardMaterial3D.new()
		mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color=Color(.75,.86,.98,.44) if layer==rain else Color(.94,.97,1.,.92)
		drop.material=mat
		layer.draw_pass_1=drop
		layer.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for i in 16:
		var patch=MeshInstance3D.new()
		patch.mesh=CylinderMesh.new()
		patch.position=Vector3(-19+2.6*i,-.063,11.3+fmod(i*2.35,5.1))
		patch.scale=Vector3(1.3+.38*sin(i),.001,.49+.16*cos(i))
		var wet=StandardMaterial3D.new()
		wet.albedo_color=Color("343f48")
		wet.roughness=.12
		wet.metallic=.55
		patch.material_override=wet
		puddles.add_child(patch)
	puddles.hide()

func refresh(s):
	if DisplayServer.get_name()=="headless": return
	var mode=s.get("weather",0)
	if mode==2 and floori((s.get("day",1)-1)/7.)%4==3: mode=3
	if mode==current: return
	current=mode
	rain.emitting=mode==2
	snow.emitting=mode==3
	puddles.visible=rain.emitting
