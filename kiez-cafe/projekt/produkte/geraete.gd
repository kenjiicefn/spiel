extends RefCounted

const Form=preload("res://produkte/barista.gd")
const GRILL=Vector2(3.88,-4.06)
const DOCK=Vector2(5.61,-6.8)
const Frost=preload("res://produkte/frost.gd")
var cooler=Frost.new()
var stripes
var toast_face:StandardMaterial3D
var progress_label:Label3D
var scan_label:Label3D
var lid=Node3D.new()
var bread=Node3D.new()
var red
var green
var scanner=Node3D.new()
var handheld
var diode

static func display(parent,p,size):
	var text=Label3D.new()
	text.font=preload("res://fonts/nunito.ttf")
	text.font_size=64
	text.pixel_size=size/64.
	text.outline_size=0
	text.position=p
	text.modulate=Color("fce3a2")
	parent.add_child(text)
	return text

func lamp(parent,p,color):
	var lens=Form.new(parent).mount(preload("res://produkte/bar/Linse.scn"),p)
	var material=StandardMaterial3D.new()
	material.albedo_color=Color(color)
	material.emission_enabled=true
	material.emission=Color(color)
	lens.find_children("*","MeshInstance3D",true,false)[0].material_override=material
	return lens

func make_grill(base):
	base.position=Vector3(GRILL.x,1.012,-4.34)
	cooler.setup(base,Vector3(0,-1.012,.302))
	base.add_child(lid)
	base.add_child(bread)
	lid.position=Vector3(0,.202,-.224)
	Form.new(base).mount(preload("res://produkte/bar/Presse.scn"),Vector3.ZERO)
	Form.new(lid).mount(preload("res://produkte/bar/Deckel.scn"),Vector3.ZERO)
	progress_label=display(base,Vector3(0,.079,.282),.029)
	red=lamp(base,Vector3(-.137,.079,.284),"ff5327")
	green=lamp(base,Vector3(.137,.079,.284),"76ffa9")
	var food=Form.new(bread)
	var toast=food.mount(preload("res://produkte/bar/Kaesetoast.scn"),Vector3.ZERO)
	var slice=toast.find_children("*","MeshInstance3D",true,false)[0]
	# Keep shared cheese and crust materials unchanged on other instances.
	for i in slice.mesh.get_surface_count():
		var mat=slice.mesh.surface_get_material(i)
		if mat.resource_name=="ffe7b0":
			toast_face=mat.duplicate()
			slice.set_surface_override_material(i,toast_face)
	stripes=food.mount(preload("res://produkte/bar/Grillspuren.scn"),Vector3.ZERO)
	lid.rotation.x=-1.24

func heat(s):
	var running=s.jobs[3]>0
	var progress=1.-s.jobs[3]/maxf(.001,s.lengths[3])
	var t=clampf(progress,0.,1.) if running else 0.
	var loading=minf(1.,t*1.85)
	cooler.animate(loading)
	bread.position=Frost.offset(loading,Vector3(0,1.18,.024))
	var brown=smoothstep(.39,.89,t)
	toast_face.albedo_color=Color("ffe7b0").lerp(Color("bd692c"),brown)
	stripes.visible=brown>.32
	stripes.scale.x=.98+.02*brown
	var pressed=smoothstep(.33,.44,loading)*(1.-smoothstep(.8,.98,t))
	lid.rotation.x=lerpf(-1.24,-.1,pressed)
	progress_label.text=("GRILL  %d %%"%int(t*100)) if running else "BEREIT"
	bread.visible=running and loading>=.09
	green.visible=!running
	red.visible=running

func make_dock(city,cam):
	var dock=Node3D.new()
	city.add_child(dock)
	dock.position=Vector3(DOCK.x,1.11,DOCK.y)
	dock.rotation.y=-PI/2
	Form.new(dock).mount(preload("res://produkte/bar/Ladeschale.scn"),Vector3.ZERO)
	city.signpost("MÖBELSCANNER",5.826,1.65,DOCK.y,.082,-PI/2)
	city.block(DOCK.x,DOCK.y,.46,.81)
	dock.add_child(scanner)
	var model=preload("res://produkte/bar/Handscanner.scn")
	Form.new(scanner).mount(model,Vector3.ZERO)
	display(scanner,Vector3(0,.32,.14),.023).text="BEREIT"
	handheld=model.instantiate()
	cam.add_child(handheld)
	handheld.position=Vector3(.194,-.319,-.429)
	handheld.scale=Vector3.ONE*.57
	handheld.rotation=Vector3(-.18,-.34,0)
	scan_label=display(handheld,Vector3(0,.323,.14),.021)
	diode=lamp(handheld,Vector3(0,.286,.14),"74ff97")
	handheld.hide()

func scan(build):
	handheld.visible=build.active
	scanner.visible=!build.active
	if !build.active: return
	var moving=build.held>=0
	handheld.position.x=.279 if moving else .194
	if moving:
		diode.visible=build.reason==""
		scan_label.text="FREI" if diode.visible else "STOPP"
		scan_label.modulate=Color("97ffb5" if diode.visible else "ff947c")
	elif build.appliance>=0 and build.target_site<0 and build.get("device_reason")!=null:
		diode.visible=build.device_reason==""
		scan_label.text="FREI" if diode.visible else "STOPP"
		scan_label.modulate=Color("97ffb5" if diode.visible else "ff947c")
	elif build.target_site>=0:
		diode.visible=build.target_site!=build.appliance
		scan_label.modulate=Color("fce3a2")
		if build.appliance<0: scan_label.text="GERÄT"
		else: scan_label.text="ZIEL" if diode.visible else "ZURÜCK"
	else:
		diode.visible=build.focus>=0
		scan_label.text="GREIFEN" if diode.visible else "SUCHEN"
		scan_label.modulate=Color("a5e8ff")
