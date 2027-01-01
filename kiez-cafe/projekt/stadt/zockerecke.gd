extends RefCounted
# The gaming corner: puts together what the player owns, models in tests/stadt/zockerecke.py.
const PATH="res://stadt/zocker/"
const PARTS=["Rechner","Bild","Stuhl","Tasten","Licht"]
# Place of the computer for each desk, and the picture on each screen in metres.
const TOWER=[.66,.68,1.06,1.24]
const AREA=[[-.2175,1.125,.315,.25],[-.38,1.245,.64,.36],[-.534,1.28,1.068,.44],[-1.06,1.3325,2.12,.425]]
const TONES=["ff4636","ffb040","38f5a0","35b8ff","9a4dff",""]

static func glow(shader,tone):
	var paint=ShaderMaterial.new()
	paint.shader=load(shader)
	paint.set_shader_parameter("tone",Color(TONES[tone]) if TONES[tone] else Color.WHITE)
	paint.set_shader_parameter("wave",float(TONES[tone]==""))
	return paint

static func add(holder,name,paint,at=Vector3.ZERO):
	var part=MeshInstance3D.new()
	part.name=name
	part.mesh=load(PATH+name+".res")
	part.material_override=paint if paint else preload("res://kern/farbe.gd").coat(true)
	part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	part.position=at
	holder.add_child(part)
	return part

# parts: grade of each, 0 is not there yet. The screen carries its own material in "screen".
static func build(parts,tone,cup=false):
	var holder=Node3D.new()
	holder.name="Zockerecke"
	var paint=glow("res://stadt/leuchten.gdshader",tone)
	var desk=maxi(parts[1]-1,0)
	for k in 5:
		if !parts[k]: continue
		var at=[Vector3(TOWER[desk],0,0),Vector3.ZERO,Vector3(0,0,1.02),Vector3.ZERO,Vector3.ZERO][k]
		# Keyboard and lamp need a desk to stand on.
		if k in [3,4] and !parts[1] and (k==3 or parts[4]==1): continue
		var name=PARTS[k]+str(parts[k]-1)
		add(holder,name,null,at)
		if ResourceLoader.exists(PATH+name+"L.res"): add(holder,name+"L",paint,at)
	if parts[4] and (parts[4]>1 or parts[1]): add(holder,"Schein%d"%(parts[4]-1),glow("res://stadt/schein.gdshader",tone))
	if parts[1]:
		var picture=ShaderMaterial.new()
		picture.shader=load("res://stadt/bildschirm.gdshader")
		var e=AREA[desk]
		picture.set_shader_parameter("area",Vector4(e[0],e[1],e[2],e[3]))
		picture.set_shader_parameter("lines",1. if desk==0 else 0.)
		add(holder,"Schirm%d"%desk,picture)
		holder.set_meta("screen",picture)
		if cup: add(holder,"Pokal",null,Vector3([-.56,-.56,-.6,-.72][desk],[.735,.7475,.7475,.7525][desk],[.5,.2,.2,.64][desk]))
	return holder
