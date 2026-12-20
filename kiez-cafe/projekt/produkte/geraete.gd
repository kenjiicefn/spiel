extends RefCounted

const Form=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
const DARK="202728"
const STEEL="c1c5c6"
const GRILL=Vector2(3.88,-4.06)
const DOCK=Vector2(5.61,-6.8)
const Frost=preload("res://produkte/frost.gd")
var cooler=Frost.new()
var stripes=Node3D.new()
var crust=[]
var lid=Node3D.new()
var bread=Node3D.new()
var red
var green
var scanner=Node3D.new()
var handheld
var diode

func make_grill(base):
	base.position=Vector3(GRILL.x,1.012,-4.34)
	cooler.setup(base,Vector3(0,-1.012,.302))
	base.add_child(lid)
	base.add_child(bread)
	lid.position=Vector3(0,.202,-.224)
	var m=Form.new(base)
	var top=Form.new(lid)
	var c=Craft.new(base,true)
	var t=Craft.new(lid,true)
	m.casing(Vector3(0,.079,0),Vector3(.634,.121,.537),.017,STEEL,.6)
	m.casing(Vector3(0,.137,0),Vector3(.6,.026,.478),.009,DARK,.35)
	m.casing(Vector3(0,.079,.27),Vector3(.591,.085,.014),.006,DARK,.25)
	top.casing(Vector3(0,.04,.226),Vector3(.581,.078,.453),.023,STEEL,.69)
	top.casing(Vector3(0,-.006,.226),Vector3(.554,.021,.434),.009,DARK,.37)
	for j in 35:
		c.box(Vector3((j-17)*.016,.154,0),Vector3(.009,.009,.434),"393939")
		t.box(Vector3((j-17)*.016,-.02,.226),Vector3(.009,.009,.434),"393939")
	for side in [-1,1]:
		for z in [-.19,.19]: c.rod(Vector3(side*.257,0,z),Vector3(side*.257,.023,z),.045,DARK)
		c.box(Vector3(.274*side,.167,-.224),Vector3(.038,.112,.046),DARK)
		t.rod(Vector3(side*.265,.033,.23),Vector3(side*.265,.127,.506),.022,STEEL)
		var p=Vector3(side*.202,.079,.278)
		m.turn(p,[[32,0],[34,8],[30,11],[0,11]],STEEL,.72,Vector3(PI/2,0,0))
		m.turn(p,[[25,11],[26,33],[23,36],[0,36]],DARK,.3,Vector3(PI/2,0,0))
		c.box(p+Vector3(.007,.012,.037),Vector3(.004,.019,.002),"fff3cb")
		for j in 11:
			var a=j*.45-2.25
			c.box(p+Vector3(sin(a),cos(a),0)*.038,Vector3(.002,.006,.003),"fbeccc",Vector3(0,0,-a))
	c.rod(Vector3(-.304,.202,-.224),Vector3(.304,.202,-.224),.053,STEEL)
	t.rod(Vector3(-.275,.127,.506),Vector3(.275,.127,.506),.043,DARK)
	# Paired hinge collars, slotted caps and insulated handle sleeves.
	for side in [-1,1]:
		for x in [.235,.303]:
			c.rod(Vector3(side*x,.202,-.224),Vector3(side*(x+.011),.202,-.224),.062,STEEL)
		t.rod(Vector3(side*.195,.127,.506),Vector3(side*.238,.127,.506),.048,"bf9162")
		t.box(Vector3(side*.315,0.,0.),Vector3(.003,.005,.033),DARK,Vector3(.65,0,0))
		for k in 6:
			c.box(Vector3(.317*side,.083,-.112+k*.033),Vector3(.003,.038,.009),DARK)
	for i in 12: t.box(Vector3((i-5.5)*.032,.08,.105),Vector3(.014,.002,.091),DARK)
	c.finish()
	t.finish()
	var lights=Craft.new(base)
	red=lights.ball(Vector3(-.021,.08,.28),Vector3.ONE*.021,"ff5327",true)
	green=lights.ball(Vector3(.021,.08,.28),Vector3.ONE*.021,"76ffa9",true)
	var food=Form.new(bread)
	for h in [.168,.189]:
		var slice=food.casing(Vector3(0,h,.024),Vector3(.168,.019,.153),.009,"db923f",0.)
		slice.material_override=slice.material_override.duplicate()
		crust.append(slice.material_override)
	food.casing(Vector3(0,.179,.024),Vector3(.174,.006,.159),.002,"ffbd39",0.).rotation.y=.12
	bread.add_child(stripes)
	for k in range(-4,5): Craft.new(stripes).box(Vector3(k*.016,.199,.024),Vector3(.005,.001,.137),"81451e")
	lid.rotation.x=-1.24

func heat(s):
	var running=s.jobs[3]>0
	var progress=1.-s.jobs[3]/maxf(.001,s.lengths[3])
	var t=clampf(progress,0.,1.) if running else 0.
	var loading=minf(1.,t*1.85)
	cooler.animate(loading)
	bread.position=Frost.offset(loading,Vector3(0,1.18,.024))
	var brown=smoothstep(.39,.89,t)
	for mat in crust: mat.albedo_color=Color("ffe7b0").lerp(Color("bd692c"),brown)
	stripes.visible=brown>.32
	stripes.scale.x=.98+.02*brown
	var pressed=smoothstep(.33,.44,loading)*(1.-smoothstep(.8,.98,t))
	lid.rotation.x=lerpf(-1.24,-.1,pressed)
	bread.visible=running and loading>=.09
	green.visible=!running
	red.visible=running

func make_dock(city,cam):
	var dock=Node3D.new()
	city.add_child(dock)
	dock.position=Vector3(DOCK.x,1.11,DOCK.y)
	dock.rotation.y=-PI/2
	var m=Form.new(dock)
	m.casing(Vector3(0,-.036,-.06),Vector3(.81,.072,.46),.017,"8f5636",.1)
	m.casing(Vector3(0,.035,0),Vector3(.261,.07,.217),.019,DARK,.36)
	m.casing(Vector3(0,.538,-.256),Vector3(.96,.24,.055),.023,"143f36",.1)
	city.signpost("MÖBELSCANNER",5.826,1.65,DOCK.y,.082,-PI/2)
	city.block(DOCK.x,DOCK.y,.46,.81)
	dock.add_child(scanner)
	var device=Form.new(scanner)
	device.casing(Vector3(0,.172,0),Vector3(.084,.253,.086),.024,DARK,.18).rotation.x=.17
	device.casing(Vector3(0,.317,0),Vector3(.19,.168,.251),.035,"df8932",.19)
	device.casing(Vector3(0,.317,.123),Vector3(.168,.14,.026),.012,DARK,.2)
	device.casing(Vector3(0,.317,-.123),Vector3(.163,.112,.024),.011,DARK,.2)
	device.casing(Vector3(0,.226,-.053),Vector3(.058,.075,.038),.014,"dc6125",.2)
	var detail=Craft.new(scanner)
	detail.box(Vector3(0,.317,-.138),Vector3(.126,.012,.003),"e94228",Vector3.ZERO,true)
	for j in 11: detail.box(Vector3((j-5)*.011,.324,.138),Vector3(.003+j%3*.002,.059,.002),"b5e5c4")
	for side in [-1,1]:
		for j in 6:
			detail.box(Vector3(side*.095,.30+j*.009,-.052),Vector3(.004,.004,.087),"283431")
		for y in [.27,.363]:
			detail.rod(Vector3(side*.068,y,.135),Vector3(side*.068,y,.142),.009,STEEL)
		device.casing(Vector3(side*.06,.301,-.14),Vector3(.019,.046,.008),.003,STEEL,.73)
	for k in 7:
		detail.box(Vector3(0,.099+k*.014,.032),Vector3(.076,.007,.024),"465351")
	device.casing(Vector3(0,.317,.137),Vector3(.149,.095,.002),.0008,"0d3432",.2)
	detail.box(Vector3(0,.368,.14),Vector3(.101,.004,.004),"ffa348",Vector3.ZERO,true)
	handheld=scanner.duplicate(0)
	cam.add_child(handheld)
	handheld.position=Vector3(.194,-.319,-.429)
	handheld.scale=Vector3.ONE*.57
	handheld.rotation=Vector3(-.18,-.34,0)
	diode=Craft.new(handheld).ball(Vector3(0,.277,.139),Vector3(.057,.012,.008),"74ff97",true)
	handheld.hide()

func scan(build):
	handheld.visible=build.active
	scanner.visible=!build.active
	handheld.position.x=.279 if build.held>=0 else .194
	diode.visible=build.focus>=0 or (build.held>=0 and build.reason=="")
