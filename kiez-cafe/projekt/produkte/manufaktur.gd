extends RefCounted
const Modell=preload("res://produkte/modell.gd")

static func glass(n,p,size):
	var m=StandardMaterial3D.new()
	m.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color=Color(.52,.77,.82,.16)
	m.roughness=.09
	m.metallic=.35
	var pane=Modell.put(n,"Scheibe",p,m)
	pane.scale=size
	pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
