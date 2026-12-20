extends RefCounted
const Craft=preload("res://kern/crafts.gd")

# One render per card. The preview has its own world and never accepts input.
static func draw(ui,model,x,y,w,h,focus,span,angle=.32,tilt=.42):
	var holder=SubViewportContainer.new()
	holder.mouse_filter=Control.MOUSE_FILTER_IGNORE
	ui.place(holder,x,y,w,h)
	var view=SubViewport.new()
	view.size=Vector2i(w,h)
	view.own_world_3d=true
	view.transparent_bg=true
	view.render_target_update_mode=SubViewport.UPDATE_ONCE
	view.msaa_3d=Viewport.MSAA_4X
	holder.add_child(view)
	view.add_child(model)
	model.show()
	model.position=Vector3.ZERO
	model.rotation=Vector3(0,angle,0)
	var camera=Camera3D.new()
	view.add_child(camera)
	camera.projection=Camera3D.PROJECTION_ORTHOGONAL
	camera.size=span
	camera.position=Vector3(0,focus+tilt*4.,4.)
	camera.look_at(Vector3.UP*focus)
	camera.current=true
	for i in 3:
		var light=DirectionalLight3D.new()
		view.add_child(light)
		light.rotation_degrees=Vector3(-36,[-34,54,151][i],0)
		light.light_energy=[1.36,.62,.94][i]
		light.light_color=Color(["fff4de","d9ebff","ffd596"][i])
	return holder

static func face(ui,id,x,y,size,staff=false):
	var avatar=preload("res://npc/person.gd").new()
	avatar.build(id)
	if staff: preload("res://npc/schuerze.gd").fit(avatar,.92 if id%2 else 1.)
	draw(ui,avatar,x,y,size,size,(1.41 if id%2 else 1.53)*avatar.scale.y,.69,-.21,.02)

static func dish(ui,id,x,y,size):
	var art=preload("res://produkte/spezial.gd").make(id-20) if id>=20 else preload("res://produkte/teller.gd").make(id)
	var tall=id in [0,1,12,13,16,17,20,21,25,26,27,28,29,30,32,34]
	draw(ui,art,x,y,size,size,.092 if tall else .04,.342 if tall else .315,.37,.52 if tall else .86)

static func ingredient(id):
	var art=Node3D.new()
	var a=Craft.new(art,true)
	if id in [1,4,5]:
		var color={1:"3376a0",4:"b7773a",5:"864f48"}[id]
		a.box(Vector3(0,.35,0),Vector3(.4,.7,.39),"fff5dc")
		for side in [-1,1]:
			a.box(Vector3(0,.764,side*.098),Vector3(.4,.026,.26),color,Vector3(side*.66,0,0))
		a.box(Vector3(0,.862,0),Vector3(.4,.073,.035),"f7eac8")
		a.box(Vector3(0,.245,0),Vector3(.406,.34,.396),color)
		a.ball(Vector3(0,.36,.203),Vector3(.18,.22,.025),"ffefce")
		for k in 3: a.box(Vector3(0,.198-.038*k,.202),Vector3(.245-.05*k,.012,.008),"f5dcad")
		a.shape("tube",Vector3(.072,.796,.138),Vector3(.12,.054,.12),"ffffff",Vector3(.66,0,0))
	elif id in [0,7]:
		a.shape("tube",Vector3(0,.245,0),Vector3(.69,.355,.69),"315452")
		for y in [.104,.407]: a.shape("tube",Vector3(0,y,0),Vector3(.706,.026,.706),"d69e58")
		for k in 46:
			var r=.284*sqrt(k/46.)
			var p=Vector3(r*sin(k*2.4),.563-r*.38,r*cos(k*2.4))
			if id==0:
				a.shape("ball",p,Vector3(.097,.086,.151),["512c20","77432a","472519"][k%3],Vector3(0,k,.24))
				a.rod(p+Vector3.UP*.042,p+Vector3.UP*.042+Vector3(.06*sin(k),0,.06*cos(k)),.009,"bb8354")
			else:
				a.ball(p,Vector3.ONE*.126,["a32843","6e1d3e","30385f"][k%3])
				a.ball(p+Vector3.UP*.06,Vector3(.035,.014,.035),"502137")
	elif id==2:
		for k in 3:
			var p=Vector3(-.22+.22*k,.25+.12*(k%2),0)
			a.shape("tube",p,Vector3(.296,.66,.296),"e6b570",Vector3(PI/2.,0,0))
			for j in 30:
				var t=j*.36
				a.ball(p+Vector3(sin(t)*t*.012,cos(t)*t*.012,.33),Vector3.ONE*.048,"fff1c9")
	else:
		var cheese=id==3
		a.shape("tube",Vector3(0,.303,0),Vector3(.73,.44,.73),"de8b31" if cheese else "376451")
		a.shape("tube",Vector3(0,.53,0),Vector3(.692,.026,.692),"ffd775" if cheese else "91ac38")
		if cheese:
			for k in 9:
				a.ball(Vector3(.24*sin(k*4.),.54,.18*cos(k*3.)),Vector3(.081,.022,.069),"d4923d")
		else:
			for k in 7: a.ball(Vector3(.12*sin(k),.55,.12*cos(k)),Vector3(.3,.13,.28),"819f32")
			a.rod(Vector3.ZERO+Vector3.UP*.55,Vector3(.4,.87,0),.043,"ddb678")
	a.finish()
	return art

static func stock(ui,id,x,y,size):
	draw(ui,ingredient(id),x,y,size,size,.45 if id in [1,4,5] else .34,1.08,-.42,.42)

static func fitting(ui,id,x,y,size):
	var art=preload("res://ausbau/wohnstudio.gd").make(id)
	var height={7:1.04,8:1.8,9:1.9,14:1.72}.get(id,1.4)
	draw(ui,art,x,y,size,size,height*.5,height*1.35,-.48,.29)

static func upgrade(ui,id,x,y,size):
	if id==2: fitting(ui,7,x,y,size)
	elif id==5:
		var table=ui.g.build.copy_model(ui.g,6)
		draw(ui,table,x,y,size,size,.48,2.85,.61,.55)
	elif id==3:
		var pair=Node3D.new()
		for side in [-1,1]:
			var plate=preload("res://produkte/teller.gd").make(2)
			plate.position.x=side*.144
			pair.add_child(plate)
		draw(ui,pair,x,y,size,size,.04,.6,.35,.77)
	else: dish(ui,[3,0,0,2,6,1][id],x,y,size)
