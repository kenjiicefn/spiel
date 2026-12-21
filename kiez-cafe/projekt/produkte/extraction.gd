extends Node3D
# Local origin is the centre of the cup rim. All distances in metres.
var jets=[]
var drops=[]
var steam=[]
var drink
var foam
var rings=[]
var pattern
var latte=false
var remaining=0.
var bubbles=[]
func cylinder(r,h,color,gloss=.45):
	var m=MeshInstance3D.new()
	var shape=CylinderMesh.new()
	shape.top_radius=r
	shape.bottom_radius=r
	shape.height=h
	shape.radial_segments=40
	m.mesh=shape
	var mat=StandardMaterial3D.new()
	mat.albedo_color=Color(color)
	mat.roughness=gloss
	m.material_override=mat
	add_child(m)
	return m
func setup(milk):
	latte=milk
	for j in 2:
		var x=(j-.5)*.032
		var steel=cylinder(.006,.016,"99948c",.18)
		steel.position=Vector3(x,.067,-.014)
		steel.material_override.metallic=.81
		var jet=cylinder(.0029,1.,"8a451b",.15)
		jet.mesh.bottom_radius=.0016
		jets.append(jet)
		var drop=cylinder(.003,.007,"693012",.15)
		drop.position=Vector3(x,0,-.014)
		drop.mesh.top_radius=.001
		drops.append(drop)
	for k in 9:
		var bead=cylinder(.0012+.00035*(k%3),.001,"f3ddae" if milk else "cc9653",.16)
		bead.hide()
		bubbles.append(bead)
	drink=cylinder(.061,.003,"5e2c14",.21)
	foam=cylinder(.059,.001,"d89248",.32)
	pattern=preload("res://produkte/crema.gd").make(self,latte)
	for k in 3:
		var ring=MeshInstance3D.new()
		ring.mesh=TorusMesh.new()
		ring.mesh.inner_radius=.016
		ring.mesh.outer_radius=.017
		ring.material_override=foam.material_override.duplicate()
		add_child(ring)
		rings.append(ring)
	for k in 7:
		var puff=MeshInstance3D.new()
		puff.mesh=SphereMesh.new()
		var mat=StandardMaterial3D.new()
		mat.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
		puff.material_override=mat
		puff.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(puff)
		steam.append(puff)
var gauge:Node3D

func animate(left,duration,t,ready):
	if left>0: remaining=3.
	else: remaining=maxf(0.,remaining-get_process_delta_time())
	var f=clampf(1.-left/maxf(.01,duration),0.,1.)
	if !is_instance_valid(gauge) and get_parent() and get_parent().get_parent():
		var counter=get_parent().get_parent()
		gauge=counter.get_meta("brew_gauges",{}).get(roundi(position.x*1000.))
	if is_instance_valid(gauge):
		var pressure=smoothstep(.0,.14,f)*(1.-smoothstep(.82,.95,f)) if left>0 else 0.
		gauge.rotation.z=lerpf(2.1,-.62+.025*sin(t*19.),pressure)
	var flowing=left>0 and f>.06 and f<.89
	var top=lerpf(-.064,-.008,smoothstep(.09,.95,f))
	drink.visible=left>0 or ready or remaining>0
	drink.position.y=top
	foam.visible=drink.visible and f>.24
	foam.position.y=top+.002
	foam.scale.x=smoothstep(.2,.94,f)
	foam.scale.z=foam.scale.x
	foam.material_override.albedo_color=Color("ad6028").lerp(Color("c68a52" if latte else "85401b"),f)
	pattern.visible=foam.visible and f>.74
	pattern.position.y=top+.0027
	pattern.scale=Vector3.ONE*maxf(.001,smoothstep(.74,.99,f))
	for i in 2:
		var jet=jets[i]
		jet.visible=flowing
		if flowing:
			var start=Vector3((i-.5)*.032,.06,-.014)
			var end=start+Vector3(.001*sin(t*16.+i),top-.06,.008)
			var r=(1.+.065*sin(t*24.+i))*clampf((.89-f)*12.,.18,1.)
			jet.position=(start+end)*.5
			jet.basis=Basis(Quaternion(Vector3.UP,(start-end).normalized())).scaled_local(Vector3(r,start.distance_to(end),r))
			jet.material_override.albedo_color=Color("421c09").lerp(Color("cb7832"),f)
		drops[i].visible=f>=.89 and remaining>2.83
		drops[i].position.y=.06-pow(fposmod(t*7.+i*.4,1.),2.)*(.06-top)
	for i in 3:
		var q=fposmod(t*3.+i/3.,1.)
		rings[i].visible=flowing
		rings[i].position=Vector3(0,top+.003,-.006)
		rings[i].scale=Vector3(1.+q*1.9,1.-q,1.+q*1.9)
	for i in bubbles.size():
		var life=fposmod(t*1.1+i*.37,1.)
		var bead=bubbles[i]
		bead.visible=flowing and life<.96
		var theta=i*2.4+life*.35
		var radius=.012+.031*life
		bead.position=Vector3(cos(theta)*radius,top+.0025,sin(theta)*radius)
		bead.scale=Vector3.ONE*maxf(.01,sin(PI*life))
	for i in steam.size():
		var q=fposmod(t*.82+i/7.,1.)
		var p=steam[i]
		p.visible=remaining>0 and f>.4
		p.scale=Vector3(.013+q*.042,.07,.025)
		p.position=Vector3(.024*sin(q*5.+t)+.01*cos(i),.015+.18*q,.032)
		p.material_override.albedo_color=Color(1,.94,.87,.084*(1.-q)*minf(1.,remaining))
