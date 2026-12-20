extends RefCounted
const Detail=preload("res://produkte/manufaktur.gd")
var lids={}
const Plan=preload("res://ausbau/ausbau.gd")
const Craft=preload("res://kern/crafts.gd")
var salon=preload("res://ausbau/salon.gd").new()
var gallery=Node3D.new()
var right=Node3D.new()
var shutter=Node3D.new()
var door=Node3D.new()
var store=Node3D.new()
var office=preload("res://ausbau/teamraum.gd").new()
var stairs=Node3D.new()
var infill=Node3D.new()
var links=[]
var units=[]
var lamps=[]
var output=[]
var indicators=[]
var boxes=[]
const STEEL="b4c1be"
const DARK="242e31"
const GOLD="cb9351"

func light(parent,p):
	var l=OmniLight3D.new()
	parent.add_child(l)
	l.position=p
	l.omni_range=7
	l.light_energy=1.35

var bath=preload("res://ausbau/bad.gd").new()
func build(c):
	var cleaner=preload("res://ausbau/reinigung.gd").new()
	cleaner.name="Reinigung"
	cleaner.game=c.get_parent()
	c.add_child(cleaner)
	bath.build(c)
	for node in [gallery,right,shutter,door,store,stairs,infill]: c.add_child(node)
	var a=Craft.new(shutter,true)
	a.box(Vector3(9,2,6.09),Vector3(6.14,4.08,.16),"d7c6a9")
	a.box(Vector3(9,.165,6.185),Vector3(6.14,.33,.06),"8f887b")
	a.finish()
	a=Craft.new(infill,true)
	a.box(Vector3(12,2,.5),Vector3(.18,4,11),"315244")
	a.finish()
	a=Craft.new(stairs,true)
	for seg in [[2.,-4.325,4.,1.35],[2.,1.955,4.,8.09],[3.35,-2.87,1.3,1.56]]:
		a.box(Vector3(12,seg[0],seg[1]),Vector3(.18,seg[2],seg[3]),"315244")
	a.finish()
	a=Craft.new(door,true)
	a.box(Vector3(3,1.77,-10),Vector3(6,3.55,.18),"c5beb0")
	a.finish()
	a=Craft.new(store,true)
	a.box(Vector3(1.86,1.77,-10),Vector3(3.72,3.55,.18),"c5beb0")
	a.box(Vector3(5.62,1.77,-10),Vector3(.76,3.55,.18),"c5beb0")
	preload("res://laden/lager.gd").portal(c,a,store)
	for y in [-.09,3.56]: a.box(Vector3(3,y,-12.2),Vector3(6,.18,4.5),"827c71")
	a.box(Vector3(0,1.8,-12.2),Vector3(.18,3.6,4.5),"687574")
	office.build(self,c)
	a.finish()
	a=Craft.new(salon.racks,true)
	a.box(Vector3(3,1.8,-14.4),Vector3(6,3.6,.18),"687574")
	for i in 4:
		var x=.96+i*1.35
		for d in [-.64,.64]:
			for z in [-14.04,-13.31]:
				a.box(Vector3(x+d,1.46,z),Vector3(.074,2.92,.074),DARK)
				a.box(Vector3(x+d,.137,z),Vector3(.127,.274,.127),GOLD)
				for k in 16: a.box(Vector3(x+d,.34+k*.154,z+.04),Vector3(.019,.052,.009),STEEL)
			a.rod(Vector3(x+d,.33,-14.04),Vector3(x+d,1.69,-13.31),.033,STEEL)
			a.rod(Vector3(x+d,1.69,-13.31),Vector3(x+d,2.73,-14.04),.033,STEEL)
		a.box(Vector3(x,2.87,-13.71),Vector3(1.34,.31,.89),DARK)
		a.box(Vector3(x,2.731,-13.25),Vector3(1.26,.025,.037),GOLD)
		for j in 3:
			var p=Vector3(x,.23+j*.82,-13.7)
			a.box(p,Vector3(1.35,.09,.85),"99643a")
			a.box(p+Vector3(0,0,.435),Vector3(1.27,.102,.049),DARK)
			a.box(p+Vector3(0,-.041,.46),Vector3(1.21,.012,.009),"ffda92",Vector3.ZERO,true)
			for side in [-1,1]: a.ball(p+Vector3(side*.55,0,.461),Vector3.ONE*.033,STEEL)
			var crate=Node3D.new()
			salon.racks.add_child(crate)
			boxes.append(crate)
			preload("res://laden/lager.gd").delivery(crate,p,i)
		c.signpost(["Bohnen","Milch","Teig","Käse"][i],x,2.87,-13.235,.16).reparent(salon.racks,false)
	a.finish()
	light(store,Vector3(3,3,-12))
	gallery.position.y=Plan.HEIGHT
	salon.build(self,c)
	a=Craft.new(gallery,true)
	a.box(Vector3(3,-.17,.5),Vector3(18,.34,11),DARK)
	for i in 60:
		a.box(Vector3(-5.85+i*.3,-.019,.5),Vector3(.295,.04,11),["916249","986a4e","885e45"][i%3])
	a.box(Vector3(3,3.8,.5),Vector3(18,.24,11),"efe0c4")
	a.box(Vector3(-2.7,1.9,-5),Vector3(6.6,3.8,.2),"284941")
	a.box(Vector3(7.3,1.9,-5),Vector3(9.4,3.8,.2),"284941")
	a.box(Vector3(-6,1.9,.5),Vector3(.2,3.8,11),"d4b992")
	a.box(Vector3(12,1.9,-4.325),Vector3(.2,3.8,1.35),"d4b992")
	a.box(Vector3(12,1.9,1.955),Vector3(.2,3.8,8.09),"d4b992")
	a.box(Vector3(12,3.25,-2.87),Vector3(.2,1.1,1.56),"d4b992")
	for i in 10: a.box(Vector3(-6+i*2,1.9,5.94),Vector3(.1,3.8,.12),DARK)
	a.box(Vector3(3,.28,5.94),Vector3(18,.56,.15),"39564e")
	a.box(Vector3(3,3.53,5.94),Vector3(18,.54,.15),"39564e")
	preload("res://ausbau/galerie.gd").decorate(gallery,a)
	for x in [-5.85]:
		for y in [.11,1.08,3.54]:
			a.box(Vector3(x,y,.5),Vector3(.11,.087,10.94),GOLD)
	for j in 90:
		if j>=33 and j<43: continue
		a.box(Vector3(-5.9+j*.2,.535,-4.844),Vector3(.154,1.07,.083),"714835")
	a.box(Vector3(-2.7,1.095,-4.823),Vector3(6.6,.048,.12),GOLD)
	a.box(Vector3(7.3,1.095,-4.823),Vector3(9.4,.048,.12),GOLD)
	for x in [-4.6,-2.5,8.5,10.6]:
		a.box(Vector3(x,2.29,-4.82),Vector3(1.33,1.79,.084),GOLD)
		a.box(Vector3(x,2.29,-4.77),Vector3(1.24,1.7,.024),"f4d8b2")
		a.shape("tube",Vector3(x,2.52,-4.748),Vector3(.77,.016,.77),"bf593a",Vector3(PI/2,0,0))
		for k in 5:
			a.box(Vector3(x,1.66+k*.113,-4.73),Vector3(.97,.068,.018),"285249",Vector3(0,0,.18))
	for x in [-3,3,9]:
		for z in [-2,3]:
			var p=Vector3(x,3,z)
			a.shape("tube",p+Vector3.UP*.4,Vector3(.027,.8,.027),DARK)
			a.shape("pot",p,Vector3(.76,.33,.76),GOLD)
			a.ball(p-Vector3.UP*.17,Vector3(.31,.28,.31),"ffdf99",true)
			for k in 20:
				var radial=Vector3(cos(k*TAU/20),0,sin(k*TAU/20))
				a.rod(p+radial*.381-Vector3.UP*.165,p+radial*.244+Vector3.UP*.165,.014,DARK)
			light(gallery,p-Vector3.UP*.3)
	a.finish()
	c.signpost("GALERIE",5.55,2.24,-4.88,.32).reparent(gallery,false)
	Plan.Stairs.build(c,stairs)
	preload("res://ausbau/galerie.gd").doorway(c,stairs)
	for pos in [Vector3(12.65,3,-2.87),Vector3(13.5,5.25,2.43),Vector3(14.15,7.48,-2.87)]: light(stairs,pos)
	light(right,Vector3(8.5,3,-2.6))
	for i in 6:
		machine(c,i)
		if i%3==2: continue
		var link=Node3D.new()
		right.add_child(link)
		links.append([i,link])
		var panel=Craft.new(link,true)
		panel.box(Vector3(0,.47,0),Vector3(.345,.91,.816),DARK)
		panel.box(Vector3(0,.94,0),Vector3(.224,.085,.94),STEEL)
		for j in 8: panel.box(Vector3(0,.235+.063*j,.416),Vector3(.202,.012,.014),STEEL)
		panel.finish()

func machine(c,i):
	var n=Node3D.new()
	right.add_child(n)
	units.append(n)
	var p=Plan.world(Plan.SITES[i])
	var a=Craft.new(n,true)
	var paint=["8d4030","336258","66848d","977044","963e4d","315265"][i]
	a.box(p+Vector3.UP*.46,Vector3(1.26,.9,.82),DARK)
	# Finished rear faces for free-standing prep islands.
	for j in 17:
		a.box(p+Vector3((j-8)*.07,.48,-.424),Vector3(.055,.764,.031),"945636")
	for h in [.092,.865]:
		a.box(p+Vector3(0,h,-.434),Vector3(1.25,.019,.027),GOLD)
	for d in [-1,1]:
		a.box(p+Vector3(d*.635,.48,0),Vector3(.018,.83,.816),paint)
		for j in 7: a.box(p+Vector3(d*.647,.28+j*.039,0),Vector3(.009,.013,.48),DARK)
	for d in [-.305,.305]:
		a.box(p+Vector3(d,.48,.42),Vector3(.59,.78,.04),paint)
		a.box(p+Vector3(d,.79,.457),Vector3(.33,.032,.04),STEEL)
	a.box(p+Vector3.UP*.94,Vector3(1.38,.085,.94),STEEL)
	p.y=1
	a.box(p+Vector3.UP*.09,Vector3(1.12,.19,.76),paint)
	var indicator=c.signpost("",p.x,p.y+.09,p.z+.407,.063)
	indicator.reparent(n,false)
	indicators.append(indicator)
	Detail.fittings(n,a,p,i)
	output.append([])
	for alt in [false,true]: recipe(n,p,i,alt)
	for x in [-.43,-.29]:
		a.shape("tube",p+Vector3(x,.09,.4),Vector3(.09,.07,.09),DARK,Vector3(PI/2,0,0))
	var lamp=Node3D.new()
	n.add_child(lamp)
	lamps.append(lamp)
	Craft.new(lamp).ball(p+Vector3(.44,.1,.39),Vector3(.08,.08,.04),"ff9d38",true)
	c.signpost(Plan.MACHINES[i][0],p.x,.58,p.z+.49,.115).reparent(n,false)
	if i==0:
		a.box(p+Vector3.UP*.58,Vector3(1.21,.85,.77),paint)
		a.box(p+Vector3(0,.57,.39),Vector3(1.08,.56,.03),DARK)
		for y in [.34,.58]:
			a.box(p+Vector3(0,y,.43),Vector3(.98,.022,.12),STEEL)

		a.box(p+Vector3(0,.89,.45),Vector3(1,.04,.06),GOLD)
	elif i in [1,5]:
		lids[i]=Detail.lid(n,p,i)
		for rot in [0.]:
			var q=p+Vector3(0,.21,-.31)+Vector3(0,0,.33).rotated(Vector3.LEFT,rot)
			a.box(q,Vector3(1,.08,.66),DARK,Vector3(-rot,0,0))
			for j in 14:
				a.box(q+Vector3(-.46+j*.07,.05,0).rotated(Vector3.LEFT,rot),Vector3(.019,.024,.62),STEEL,Vector3(-rot,0,0))
			if i==1:
				for j in 10: a.box(q+Vector3(0,.05,-.3+j*.066).rotated(Vector3.LEFT,rot),Vector3(.97,.022,.018),STEEL,Vector3(-rot,0,0))
	elif i==2:
		a.box(p+Vector3(0,.62,-.16),Vector3(1.04,.94,.41),STEEL)
		a.box(p+Vector3(0,.87,.15),Vector3(.99,.33,.36),paint)
		for x in [-.27,0,.27]:
			a.shape("tube",p+Vector3(x,.65,.23),Vector3(.094,.16,.094),DARK)
			a.ball(p+Vector3(x,.86,.35),Vector3(.11,.11,.11),"fff2d6")
	elif i==3:
		a.box(p+Vector3(0,.185,.21),Vector3(.854,.018,.39),"684129")
		for x in [-.47,.47]: a.box(p+Vector3(x,.44,-.13),Vector3(.11,.54,.42),paint)
		for y in [.34,.55]: a.shape("tube",p+Vector3(0,y,-.09),Vector3(.2,.87,.2),STEEL,Vector3(0,0,PI/2))

	else:
		for x in [-.27,.27]:
			a.shape("tube",p+Vector3(x,.64,-.2),Vector3(.09,.95,.09),STEEL)
			a.ball(p+Vector3(x,1,0),Vector3(.4,.26,.62),paint)
			a.shape("tube",p+Vector3(x,.813,.12),Vector3(.03,.305,.03),STEEL)

	a.finish()

var bread=[]
var steam=[]
func grill_setup(dish):
	var material=ShaderMaterial.new()
	material.shader=Shader.new()
	material.shader.code="""
shader_type spatial;
render_mode cull_disabled;
uniform float toast=1.;
void fragment(){
	ALBEDO=mix(vec3(.91,.67,.34),COLOR.rgb,toast);
	ROUGHNESS=.78;
}
"""
	for part in dish.get_children():
		if part.name in ["Rosetta","Kruste"]: part.material_override=material
	bread.append(material)
	var vapor=CPUParticles3D.new()
	vapor.amount=20
	vapor.lifetime=.8
	vapor.direction=Vector3.UP
	vapor.gravity=Vector3(.06,.3,0)
	vapor.initial_velocity_min=.1
	vapor.initial_velocity_max=.23
	vapor.spread=24
	vapor.emission_shape=CPUParticles3D.EMISSION_SHAPE_BOX
	vapor.emission_box_extents=Vector3(.14,.005,.015)
	vapor.mesh=SphereMesh.new()
	vapor.mesh.radial_segments=8
	vapor.mesh.rings=4
	vapor.mesh.height=.16
	vapor.mesh.radius=.046
	var mist=StandardMaterial3D.new()
	mist.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	mist.vertex_color_use_as_albedo=true
	mist.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
	vapor.mesh.material=mist
	vapor.color_ramp=Gradient.new()
	vapor.color_ramp.colors=PackedColorArray([Color(1,.95,.9,.13),Color(1,1,1,0)])
	vapor.emitting=false
	dish.get_parent().add_child(vapor)
	vapor.position=dish.position+Vector3(0,.06,.15)
	steam.append(vapor)

func recipe(n,p,i,alt):
	var product=Node3D.new()
	n.add_child(product)
	output.back().append(product)
	var side=1 if alt else -1
	var id=8+2*i+int(alt)
	if i==0:
		for x in [-.3,0,.3]:
			preload("res://produkte/backkunst.gd").serve(product,p+Vector3(x,.594 if alt else .354,.42),id,1.22)
	elif i==3:
		preload("res://produkte/backkunst.gd").serve(product,p+Vector3(.21*side,.197,.21),id,1.72,PI/2)
	else:
		var offset=Vector3(.23*side,.284,.03)
		if i==2: offset=Vector3(.27*side,.193,.238)
		if i==4: offset=Vector3(.27*side,.208,.12)
		var dish=preload("res://produkte/genuss.gd").make(product,id,p+offset,[0,2.25,1.9,0,2.15,2.1][i])
		if i==5: grill_setup(dish)

var current_sites=Plan.SITES
func refresh(s):
	salon.refresh(s)
	office.refresh(s)
	bath.refresh(s.bath)
	current_sites=s.sites
	for pair in links:
		var i=pair[0]
		var link=pair[1]
		link.visible=s.rear_kitchen and s.machines[i] and s.machines[i+1] and (s.sites[i+1]-s.sites[i]).is_equal_approx(Vector2(1.6,0))
		if link.visible: link.position=Plan.world(s.sites[i].lerp(s.sites[i+1],.5))
	right.visible=bool(s.level)
	shutter.visible=!s.level
	store.visible=s.projects[0]
	door.visible=!store.visible
	gallery.visible=s.projects[1]
	stairs.visible=gallery.visible
	infill.visible=!gallery.visible
	for i in units.size():
		units[i].position=Plan.world(s.sites[i]-Plan.SITES[i])
		units[i].visible=s.machines[i]
		var first=8+2*i
		var active=first if s.jobs[first]>0 else first+1
		var busy=s.jobs[active]>0
		lamps[i].visible=busy
		var ready=[s.stock[first],s.stock[first+1]]
		if s.rear_kitchen:
			ready=[0,0]
			for batch in s.get("outbox",[]):
				if batch[2]==0 and batch[0] in [first,first+1]: ready[batch[0]-first]+=batch[1]
		var count=ready[0]+ready[1]
		var shown=active-first if busy else int(ready[0]==0)
		for j in 2: output[i][j].visible=ready[j]>0 or (busy and shown==j)
		if i==5:
			for j in 2:
				var cooking=busy and shown==j
				if busy: output[i][j].visible=cooking
				var t=clampf(1.-s.jobs[active]/maxf(.01,s.lengths[active]),0.,1.) if cooking else 1.
				var press=smoothstep(0.,.18,minf(t,1.-t))
				bread[j].set_shader_parameter("toast",smoothstep(.06,.91,t))
				steam[j].emitting=cooking and t>.24
				output[i][j].get_child(0).scale.y=2.1-(.66 if j==0 else 1.03)*press
				output[i][j].position.z=.14*(1.-press)
		var tray=output[i][shown]
		if i!=5: tray.position.z=0
		if lids.has(i): lids[i].rotation.x=-1.27
		var status="%d bereit"%count if count else "FREI"
		if busy:
			var progress=1.-s.jobs[active]/maxf(.01,s.lengths[active])
			status="%d %%   ·   %d s"%[int(progress*100),ceili(s.jobs[active])]
			if i==3: tray.position.z=-.09*(1.-progress)
			if lids.has(i):
				var close_amount=smoothstep(.0,.18,minf(progress,1.-progress))
				lids[i].rotation.x=lerpf(-1.27,-.39 if i==5 else -.08,close_amount)
		if indicators[i].text!=status: indicators[i].text=status
	for i in boxes.size(): boxes[i].visible=s.pantry[int(i/3)]>32+i%3*8

func blocked(p):
	for i in 6:
		var d=(p-current_sites[i]).abs()
		if units[i].visible and d.x<.9 and d.y<.68: return true
	return false

func in_store(p):
	if !store.visible: return false
	if p.y> -10.4: return abs(p.x-4.48)<.49
	if salon.store_extension.visible:
		if p.y< -18.49: return p.x>1.88 and p.x<4.12 and p.y> -22.98
		if p.y< -13.79: return p.x>1.41 and p.x<4.59
		return p.x>.36 and p.x<5.64
	return p.x>.36 and p.x<5.64 and p.y> -12.98
