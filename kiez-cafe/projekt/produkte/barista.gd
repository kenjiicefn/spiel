extends RefCounted

var root
var cache={}
func _init(parent):
	root=parent

func part(mesh,p,c,metal=0.,rot=Vector3.ZERO):
	var node=MeshInstance3D.new()
	node.mesh=mesh
	node.position=p
	node.rotation=rot
	var key=str(c,metal)
	if !cache.has(key):
		var mat=StandardMaterial3D.new()
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		mat.metallic=metal
		mat.roughness=.21 if metal>0 else .29
		if c is Texture2D: mat.albedo_texture=c
		else: mat.albedo_color=Color(c)
		cache[key]=mat
	node.material_override=cache[key]
	root.add_child(node)
	return node

# Profiles in millimetres, revolved around the vertical axis.
func turn(p,profile,c,metal=0.,rot=Vector3.ZERO):
	var id=str(profile)
	if !cache.has(id):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for j in range(1,profile.size()):
			for k in 64:
				for pair in [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]:
					var a=(k+pair[0])*TAU/64
					var r=profile[j-1+pair[1]]
					st.add_vertex(Vector3(sin(a)*r[0],r[1],cos(a)*r[0])*.001)
		st.index()
		st.generate_normals()
		cache[id]=st.commit()
	return part(cache[id],p,c,metal,rot)

func mount(scene:PackedScene,p:Vector3):
	var model=scene.instantiate()
	root.add_child(model)
	model.position=p
	return model

func cup(p,full=false,milk=false):
	mount(preload("res://produkte/bar/Porzellan.scn"),p)
	# The six machine cups are filled by extraction.gd, including batch orders.
	if full and !is_equal_approx(p.y,1.16):
		turn(p,[[0,141],[60,141],[64,143],[64,139],[0,139]],"c68a52" if milk else "8f461b")
		preload("res://produkte/crema.gd").make(root,milk).position=p+Vector3.UP*.1412

func group(p):
	mount(preload("res://produkte/bar/Bruehkopf.scn"),p)
	var panel=p+Vector3(0,.205,.1525)
	var face=QuadMesh.new()
	face.size=Vector2.ONE*.055
	part(face,panel+Vector3(0,0,.0122),preload("res://ware/dial.png"))
	# Store on the counter, so separate game instances keep independent gauges.
	var needle=mount(preload("res://produkte/bar/Zeiger.scn"),panel+Vector3(0,0,.014))
	needle.rotation.z=2.1
	var gauges=root.get_meta("brew_gauges",{})
	gauges[roundi(p.x*1000.)]=needle
	root.set_meta("brew_gauges",gauges)

func pastry(p,angle):
	if !cache.has("roll"):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in 145:
			var t=i/72.-1.
			var a=t*1.35
			for j in 33:
				var b=j*TAU/32
				var layer=fract_wrap(abs(t)*4.6+.18*cos(b)+.045*sin(3.*b+t*8.))
				var r=.047*pow(1.-abs(t)*.98,.65)*(.89+.11*sin(layer*PI)+.018*sin(layer*28.))
				var baked=clampf(.42+.35*sin(b)+.19*sin(layer*PI)-.08*cos(layer*28.)+.059*sin(i*8.+j*23.),0.,1.)
				st.set_color(Color("ffce79").lerp(Color("8e330c"),baked))
				st.add_vertex(Vector3((.107+r*cos(b))*sin(a),maxf(0.,r*(.94+sin(b))),.066-(.107+r*cos(b))*cos(a)))
				if i and j:
					var v=i*33+j
					for idx in [v-34,v-33,v,v-34,v,v-1]:st.add_index(idx)
		st.generate_normals()
		cache.roll=st.commit()
	var n=part(cache.roll,p,"ffffff",0.,Vector3(0,angle,0))
	n.scale=Vector3(.96+.05*cos(angle*8.),.94+.08*sin(angle*11.),.97+.04*sin(angle*9.))
	n.material_override.vertex_color_use_as_albedo=true
	n.material_override.vertex_color_is_srgb=true
	n.material_override.roughness=.49

func fract_wrap(v):
	return v-floor(v)

func grinder(x,_g):
	mount(preload("res://produkte/bar/Muehle.scn"),Vector3(x,1.52,-4.35))

# Round all twelve edges by projecting each face onto a filleted solid.
func casing(p,size,r,c,metal):
	var key=str(size,r)
	if !cache.has(key):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var half=size*.5
		var core=half-Vector3.ONE*r
		for axis in 3:
			for side in [-1,1]:
				var start=(axis*2+int(side>0))*64
				for y in 8:
					for x in 8:
						var q=Vector3.ZERO
						q[axis]=half[axis]*side
						for k in 2:
							var a=(axis+k+1)%3
							var t=[x,y][k]
							q[a]=[-half[a],-core[a]-.55*r,-core[a]-.23*r,-core[a],core[a],core[a]+.23*r,core[a]+.55*r,half[a]][t]
						var centre=q.clamp(-core,core)
						var n=(q-centre).normalized()
						st.set_normal(n)
						st.add_vertex(centre+n*r)
						if x and y:
							var v=start+y*8+x
							for offset in ([-9,-1,0,-9,0,-8] if side>0 else [-9,-8,0,-9,0,-1]):
								st.add_index(v+offset)
		cache[key]=st.commit()
	return part(cache[key],p,c,metal)

func machine(x,_g):
	mount(preload("res://produkte/bar/Siebtraeger.scn"),Vector3(x,1.012,-4.37))

# A folded pouch with a broad foot, pinched gussets and crimped top.
# UVs follow the curved front rather than a separate decal plane.
func pouch():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows=[[0,.81,.68],[.026,.96,.92],[.14,1.,1.],[.42,.97,1.04],[.62,.96,.94],[.76,.97,.72],[.87,1.,.33],[.92,1.,.047],[.97,1.,.046],[1.,1.,.038]]
	for j in rows.size():
		var row=rows[j]
		for k in 25:
			var a=k*TAU/24
			var u=sin(a)
			var v=cos(a)
			var x=signf(u)*pow(absf(u),.52)
			var fold=pow(absf(u),12.)*row[0]
			var z=signf(v)*pow(absf(v),.56)
			var crease=.035*sin(17*x+2*j)*sin(PI*row[0])
			st.set_uv(Vector2(.5+.51*x,clampf(1.-row[0]*1.09,.01,.99)))
			st.add_vertex(Vector3(.5*x*row[1]*(1.-.14*fold*sin(row[0]*PI)),row[0],.5*(z*row[2]+crease+.022*sin(4*x+j))))
			if j and k:
				var n=j*25+k
				for offset in [-26,-1,0,-26,0,-25]: st.add_index(n+offset)
	for k in range(1,23):
		for index in [0,k,k+1,225,226+k,225+k]: st.add_index(index)
	st.generate_normals()
	return st.commit()

func cake(p,g,i):
	for j in 3:
		var base=p+Vector3.UP*.034*j
		turn(base,[[0,0],[84,0],[89,4],[90,23],[87,27],[0,27]],"57291d" if i%2 else "b8783b")
		turn(base,[[0,24],[89,24],[92,28],[90,34],[0,35]],"ffe2b1")
	turn(p,[[87,94],[91,95],[93,101],[90,107],[81,109],[0,109]],"482018" if i%2 else "a22036")
	for k in 12:
		var a=k*TAU/12+i
		var edge=Vector3(sin(a),0,cos(a))
		var point=p+edge*.066+Vector3.UP*.11
		for layer in 4:
			g.ball(point+Vector3.UP*.006*layer+edge*.0015*layer,Vector3(.035,.014,.035)*(1.-.16*layer),"ffebca")
		if k%2==0:
			g.ball(point+Vector3.UP*.033,Vector3(.026,.028,.026),"951228")
			g.rod(point+Vector3.UP*.043,point+Vector3.UP*.061+edge*.011,.002,"65532c")
		var drop=p+edge*.09+Vector3.UP*.094
		g.ball(drop,Vector3(.009,.015+.024*absf(sin(a*7)),.009),"482018" if i%2 else "a22036")
