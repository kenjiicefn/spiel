extends Node3D
# Local origin is the centre of the cup rim. All distances in metres.
var jets=[]
var drops=[]
var steam=[]
var drink
var foam
var rings=[]
var nozzle
var latte=false
var remaining=0.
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
		for k in 9:
			jets.append(cylinder(.0025,.009,"8a451b",.16))
		var drop=cylinder(.003,.007,"693012",.15)
		drop.position.x=x
		drops.append(drop)
	drink=cylinder(.061,.003,"5e2c14",.21)
	foam=cylinder(.059,.001,"d89248",.32)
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
func animate(left,duration,t,ready):
	if left>0: remaining=3.
	else: remaining=maxf(0.,remaining-get_process_delta_time())
	var f=clampf(1.-left/maxf(.01,duration),0.,1.)
	var flowing=left>0 and f>.06 and f<.89
	var top=lerpf(-.064,-.008,smoothstep(.09,.95,f))
	drink.visible=left>0 or ready or remaining>0
	drink.position.y=top
	foam.visible=drink.visible and f>.24
	foam.position.y=top+.002
	foam.scale.x=smoothstep(.2,.94,f)
	foam.scale.z=foam.scale.x
	foam.material_override.albedo_color=Color("ad6028").lerp(Color("f4dcb3" if latte else "d79953"),f)
	for i in jets.size():
		var jet=jets[i]
		jet.visible=flowing
		if !flowing: continue
		var u=(i%9+.5)/9.
		var r=1.2-.55*u+.08*sin(t*24.-u*6.)
		jet.scale=Vector3(r,(.06-top)/.076,r)
		jet.position=Vector3((-.016 if i<9 else .016)+.00065*sin(t*15.+u*4.),lerpf(.06,top,u),-.014+.008*u)
		jet.material_override.albedo_color=Color("47200b").lerp(Color("c87c35"),f*.87+u*.1)
	for i in 2:
		drops[i].visible=!flowing and remaining>2.65
		drops[i].position.y=.06-pow(fposmod(t*7.+i*.4,1.),2.)*(.06-top)
	for i in 3:
		var q=fposmod(t*3.+i/3.,1.)
		rings[i].visible=flowing
		rings[i].position=Vector3(0,top+.003,-.006)
		rings[i].scale=Vector3(1.+q*1.9,1.-q,1.+q*1.9)
	for i in steam.size():
		var q=fposmod(t*.82+i/7.,1.)
		var p=steam[i]
		p.visible=remaining>0 and f>.4
		p.scale=Vector3(.013+q*.042,.07,.025)
		p.position=Vector3(.024*sin(q*5.+t)+.01*cos(i),.015+.18*q,.032)
		p.material_override.albedo_color=Color(1,.94,.87,.084*(1.-q)*minf(1.,remaining))
