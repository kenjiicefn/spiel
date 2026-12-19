extends RefCounted

# A continuous crust mesh. Coordinates are in metres along the loaf's local X axis.
const SEGMENTS=64
const SIDES=28
static var baked={}

static func surface(id):
	if baked.has(id): return baked[id]
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var stick=id==15
	var slim=id>=14
	var radius=.019 if stick else (.024 if slim else .056)
	var height=.017 if stick else (.024 if slim else .034)
	for i in SEGMENTS+1:
		var t=float(i)/SEGMENTS
		var u=2.*t-1.
		var taper=sqrt(maxf(.0001,1.-pow(absf(u),6 if slim else 3.5)))
		for j in SIDES:
			var a=TAU*j/SIDES
			var turn=a+TAU*t*1.65
			var fold=cos(turn*3.)
			var score=sin(TAU*(t*5.+.14*sin(a)))
			var cut=pow(maxf(0.,score),9)*maxf(0.,cos(a))
			var r=taper*((1.+.139*fold) if stick else (1.-.14*cut))
			var y=height*(1.+cos(a)*r)
			var pos=Vector3(u*.097,maxf(.001,y),radius*r*sin(a))
			var tone=Color("ad4e19").lerp(Color("e69a3c"),.5+.45*cos(a))
			if stick:
				tone=tone.lerp(Color("ffce56"),smoothstep(-.4,.84,fold))
				if fold<-.52: tone=tone.darkened(.24)
			else: tone=tone.lerp(Color("ffe3a2"),cut)
			st.set_color(tone.darkened(.052*(1.+sin(i*17+j*31))))
			st.add_vertex(pos)
			if i:
				var k=i*SIDES+j
				var next=i*SIDES+(j+1)%SIDES
				for v in [k-SIDES,k,next-SIDES,k,next,next-SIDES]: st.add_index(v)
	st.generate_normals()
	var mesh=st.commit()
	var mat=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.roughness=.74
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mesh.surface_set_material(0,mat)
	baked[id]=mesh
	return mesh

static func melted(u,v):
	var taper=sqrt(maxf(.0,1.-pow(absf(u),4.)))
	var ripple=.95+.043*sin(u*17.+v*3.)+.026*cos(u*34.-v)
	var z=.047*v*taper*ripple
	var x=u*.086
	var base=sqrt(1.-pow(absf(x/.097),3.5))
	var y=.034+.035*sqrt(1.-pow(z/.056,2))*base
	y+=.0025+.001*sin(u*13.+v*8.)-.006*pow(absf(v),7)
	return Vector3(x,y,z)

static func cheese():
	if baked.has("cheese"): return baked.cheese
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in 49:
		for j in 25:
			var u=(i-24)/24.
			var v=(j-12)/12.
			var toast=sin(14*u+cos(7*v))*cos(9*v+sin(u*11.))
			var c=Color("ffcc54").lerp(Color("ac4415"),smoothstep(.41,1.,toast))
			st.set_color(c)
			st.add_vertex(melted(u,v))
			if i and j:
				var k=i*25+j
				for idx in [k-26,k-1,k,k-26,k,k-25]: st.add_index(idx)
	st.generate_normals()
	var mesh=st.commit()
	var mat=StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo=true
	mat.roughness=.38
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	mesh.surface_set_material(0,mat)
	baked.cheese=mesh
	return mesh

static func serve(parent,p,id,scale_factor=1.,angle=0.):
	var node=Node3D.new()
	parent.add_child(node)
	node.name="Backwerk%d"%id
	node.position=p
	node.rotation.y=angle
	node.scale=Vector3.ONE*scale_factor
	var a=preload("res://kern/crafts.gd").new(node,true)
	var count=2 if id==15 else 1
	for piece in count:
		var loaf=MeshInstance3D.new()
		node.add_child(loaf)
		loaf.mesh=surface(id)
		var offset=Vector3(0,0,(piece-.5)*.05 if count==2 else 0.)
		loaf.position=offset
		if id==9:
			var layer=MeshInstance3D.new()
			node.add_child(layer)
			layer.mesh=cheese()
			for i in 28:
				var v=melted(sin(i*12.32)*.86,cos(i*7.4)*.84)
				a.shape("ball",v,Vector3(.009,.004,.006),"ef9d32" if i%2 else "ffd56c",Vector3(0,i,0))
				if i%2: a.box(v+Vector3.UP*.0023,Vector3(.008,.002,.0017),"457138",Vector3(0,i*.7,0))
		if id==15:
			for j in 18:
				var x=(j-8.5)*.0096
				var az=sin(j*3.7)*.78
				var r=sqrt(1.-pow(absf(x/.097),6))*(1.+.139*cos(3.*(az+TAU*(x/.194+.5)*1.65)))
				var v=offset+Vector3(x,.017*(1.+r*cos(az)),.019*r*sin(az))
				a.shape("ball",v,Vector3(.007,.0026,.004),["f9da8f","a14716","f89b25"][j%3],Vector3(az,j*.6,0))
		elif id!=9:
			for j in 12:
				var z=sin(j*1.8)*.013
				var h=.024 if id==14 else .034
				var x=(j-5.5)*.012
				var y=h*(1.+sqrt(1.-pow(absf(x/.097),6 if id==14 else 3.5))*sqrt(1.-pow(z/(.024 if id==14 else .056),2)))
				a.shape("ball",Vector3(x,y-.001,z),Vector3(.008,.003,.004),"f5d399",Vector3(0,j,0))
	a.finish()
	return node
