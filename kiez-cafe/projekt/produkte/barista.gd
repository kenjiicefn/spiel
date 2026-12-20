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

func cup(p,full=false,milk=false):
	var white="fff9eb"
	turn(p,[[0,0],[36,0],[40,3],[40,9],[45,12],[53,20],[60,33],[65,51],[68,80],[69,116],[69,145],[68,148],[66,149],[64,148],[63,145],[63,81],[58,48],[49,30],[35,21],[0,20]],white)
	turn(p,[[68,126],[69.5,126],[69.5,130],[68,130]],"174039")
	var handle=TorusMesh.new()
	handle.inner_radius=.025
	handle.outer_radius=.043
	handle.rings=48
	part(handle,p+Vector3(.075,.079,0),white,0.,Vector3(PI/2,0,0)).scale=Vector3(1,1,1.24)
	# The six machine cups are filled by extraction.gd, including batch orders.
	if full and !is_equal_approx(p.y,1.16):
		turn(p,[[0,141],[60,141],[64,143],[64,139],[0,139]],"c68a52" if milk else "8f461b")
		preload("res://produkte/crema.gd").make(root,milk).position=p+Vector3.UP*.1412

func group(p):
	var steel="dadcdb"
	turn(p,[[0,0],[22,0],[24,3],[24,12],[48,13],[51,18],[51,39],[62,40],[65,44],[65,51],[60,54],[60,62],[68,63],[70,68],[70,87],[75,90],[75,101],[0,101]],steel,.77)
	turn(p,[[61,55],[62,55],[62,62],[61,62]],"171716")
	var angle=Vector3(PI/2,.83,0)
	turn(p+Vector3(0,.031,0),[[10,38],[11,85],[16,88],[16,96],[0,96]],steel,.8,angle)
	turn(p+Vector3(0,.031,0),[[13,96],[17,101],[15,135],[19,218],[17,229],[10,232],[0,232]],"362019",.06,angle)
	turn(p+Vector3(0,.031,0),[[16,103],[18,104],[18,109],[16,110]],"dbad61",.68,angle)
	var front=Vector3(PI/2,0,0)
	var panel=p+Vector3(0,.205,.15)
	turn(panel,[[42,0],[44,6],[43,12],[39,15],[35,13],[35,5]],steel,.81,front)
	var dial=CylinderMesh.new()
	dial.top_radius=.036
	dial.bottom_radius=.036
	dial.height=.006
	dial.radial_segments=64
	part(dial,panel+Vector3(0,0,.009),"fff3da",0.,front)
	var face=QuadMesh.new()
	face.size=Vector2.ONE*.055
	part(face,panel+Vector3(0,0,.0122),preload("res://ware/dial.png"))
	# Needle and hub sit in front of the printed scale.
	var pointer=preload("res://kern/crafts.gd").new(root)
	var pivot=panel+Vector3(0,0,.0135)
	pointer.rod(pivot,pivot+Vector3(.014,.019,0),.002,"b93f23")
	pointer.ball(pivot,Vector3.ONE*.005,"252b2a")
	for s in [-1,1]:
		for i in 2:
			var key=panel+Vector3(s*(.082+i*.05),0,0)
			turn(key,[[18,0],[19,4],[19,12],[16,15],[0,15]],steel,.76,front)
			turn(key,[[14,15],[13,17],[0,17]],"182424",.18,front)
			turn(key,[[3,17],[3,18],[0,18]],"ffc37a",0.,front)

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

func grinder(x,g):
	var p=Vector3(x,1.52,-4.35)
	var steel="c7c6bf"
	turn(p,[[92,0],[94,20],[136,193],[0,193]],"32190e")
	var hopper=turn(p,[[98,0],[160,300],[155,300],[94,0]],"cee6e9")
	hopper.material_override.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	hopper.material_override.albedo_color=Color(.73,.88,.95,.18)
	hopper.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for row in 11:
		for col in 32:
			var a=(col+.5*(row%2)+.18*sin(col*73.+row*13.))*TAU/32
			var r=.097+.0039*row
			var bean=p+Vector3(sin(a)*r,.01+row*.018+.005*cos(a*7.+row*4.),cos(a)*r)
			g.shape("ball",bean,Vector3(.028,.021,.017),["432015","572c19","301610","693b23"][(row*7+col*5)%4],Vector3(0,a,.89*sin(col*3.+row)))
	turn(p,[[0,300],[163,300],[165,311],[157,318],[0,318]],"181818")
	turn(p,[[108,-61],[134,-59],[134,-46],[129,-43],[129,-4],[137,-2],[137,8],[0,8]],steel,.78)
	for j in 52:
		var a=j*TAU/52
		g.rod(p+Vector3(.13*sin(a),-.04,.13*cos(a)),p+Vector3(.13*sin(a),-.008,.13*cos(a)),.007,"181818")
	turn(p+Vector3(0,-.196,.177),[[37,0],[39,16],[28,20],[24,58],[27,61],[27,65],[21,65],[21,0]],steel,.74,Vector3(PI,0,0))
	turn(p+Vector3(0,-.454,.155),[[0,0],[55,0],[64,9],[69,123],[64,125],[60,13],[0,13]],steel,.68)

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

func machine(x,g):
	# Removable drain grate, brass trim, group lights and fasteners.
	for y in [1.068,1.112]:
		g.box(Vector3(x,y,-4.077),Vector3(1.19,.004,.008),"cfa771")
	for j in 3:
		var centre=x+(j-1)*.39
		g.box(Vector3(centre,1.479,-4.24),Vector3(.28,.006,.02),"ffe3b4",Vector3.ZERO,true)
		for side in [-1,1]:
			var screw=Vector3(centre+side*.167,1.59,-4.059)
			turn(screw,[[0,0],[6,0],[7,2],[5,4],[0,4]],"b9c3c0",.76,Vector3(PI/2,0,0))
			g.box(screw+Vector3(0,0,.004),Vector3(.008,.0015,.001),"303633",Vector3(0,0,.68))
		for k in 4:
			g.rod(Vector3(centre-.136,1.158,-4.139+k*.014),Vector3(centre+.136,1.158,-4.139+k*.014),.003,"d5dad7")
	for j in 19:
		g.box(Vector3(x+(j-9)*.055,1.696,-4.505),Vector3(.028,.004,.143),"101615")
	casing(Vector3(x,1.589,-4.37),Vector3(1.29,.214,.62),.041,"1a2929",.39)
	casing(Vector3(x,1.094,-4.4),Vector3(1.27,.116,.64),.027,"202426",.45)
	casing(Vector3(x,1.144,-4.25),Vector3(1.18,.018,.34),.006,"090d10",.22)
	for s in [-1,1]:
		for z in [-4.6,-4.17]:
			turn(Vector3(x+s*.53,1.012,z),[[0,0],[39,0],[43,6],[43,26],[0,26]],"191917")
		casing(Vector3(x+s*.622,1.585,-4.36),Vector3(.069,.23,.64),.031,"803f21",.12)
		casing(Vector3(x+s*.612,1.335,-4.37),Vector3(.052,.447,.603),.021,"bac2c4",.74)
		var valve=Vector3(x+s*.559,1.59,-4.075)
		turn(valve,[[31,0],[34,21],[25,29],[17,31],[17,48],[0,48]],"dadad5",.8,Vector3(PI/2,0,0))
		turn(valve,[[25,42],[33,47],[37,76],[35,82],[26,86],[0,86]],"30201a",.09,Vector3(PI/2,0,0))
		turn(valve,[[21,85],[21,87],[0,87]],"ce9750",.64,Vector3(PI/2,0,0))
		var elbow=Vector3(x+s*.524,1.487,-4.141)
		turn(elbow,[[0,-42],[14,-42],[23,-30],[23,1],[0,1]],"babbbf",.7)
		var points=[elbow+Vector3(0,-.038,0),elbow+Vector3(s*.056,-.124,.088),elbow+Vector3(s*.056,-.23,.13),elbow+Vector3(s*.029,-.266,.138)]
		for j in 3:
			g.rod(points[j],points[j+1],.016,"d8dbdd")
			g.ball(points[j+1],Vector3.ONE*.018,"dadcdd")
		g.rod(points[1],points[1].lerp(points[2],.56),.031,"211e1a")
		turn(points[3],[[0,-24],[9,-24],[12,-17],[11,4],[0,4]],"e3e1dd",.78)
	for z in [-4.6,-4.41]:
		for s in [-1,1]: g.rod(Vector3(x+.56*s,1.69,z),Vector3(x+.56*s,1.76,z),.012,"d2d3d4")
		g.rod(Vector3(x-.56,1.76,z),Vector3(x+.56,1.76,z),.012,"d2d3d4")
	for y in [1.507,1.677]:
		casing(Vector3(x,y,-4.062),Vector3(1.19,.012,.021),.005,"d6b17b",.73)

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
