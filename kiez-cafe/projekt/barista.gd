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
	if full:
		turn(p,[[0,141],[60,141],[64,143],[64,139],[0,139]],"dca66c" if milk else "8f461b")
		if milk:
			for i in 6:
				for side in [-1,1]:
					var leaf=SphereMesh.new()
					part(leaf,p+Vector3(side*.013,.142,.03-.011*i),"fff0d4",0.,Vector3(0,side*.46,0)).scale=Vector3(.044-.004*i,.001,.012)
		else:
			turn(p,[[0,142],[49,142],[56,141]],"522512")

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
