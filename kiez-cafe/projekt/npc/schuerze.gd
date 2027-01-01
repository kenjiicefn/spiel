extends RefCounted

# Uniform apron. It wears a paint of its own because it folds over the legs of
# whoever wears it. Shops with colours of their own pass a tone.
static func fit(actor,plate=false,tone=""):
	var h=.92 if actor.small() else 1.
	# The apron lies close to the jumper, a quilted vest would poke through.
	if actor.fabric.get_shader_parameter("style")==4: actor.fabric.set_shader_parameter("style",0)
	var cloth=ShaderMaterial.new()
	cloth.shader=preload("res://npc/schuerze.gdshader")
	cloth.set_shader_parameter("tall",h)
	if tone!="": cloth.set_shader_parameter("dye",Color(tone))
	var apron=preload("res://npc/modell.gd").put(actor,"Uniformschuerze",Vector3.ZERO,cloth)
	apron.scale.y=h
	actor.apron=cloth
	if plate: preload("res://npc/modell.gd").put(actor,"Plakette").scale.y=h
