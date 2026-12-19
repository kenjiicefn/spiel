extends RefCounted

const GOLD="dbac67"
const INK="132c30"
const IVORY="fff9eb"
const RUST="96532e"
const STEEL="9caeae"

# Continuous elliptical sections, specified in millimetres as width radius,
# depth radius and height. The profile folds back into the bowl at the rim.
static func shell(parent,title,origin,profile,color,exponent=1.,metal=0.,glow=false):
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	const N=64
	for j in profile.size():
		var ring=profile[j]
		for k in N:
			var t=TAU*k/N
			var x=signf(sin(t))*pow(absf(sin(t)),exponent)
			var z=signf(cos(t))*pow(absf(cos(t)),exponent)
			st.add_vertex(Vector3(ring[0]*x,ring[2],ring[1]*z)*.001)
			if j:
				var u=j*N+k
				var v=j*N+(k+1)%N
				for idx in [u-N,u,v,v,v-N,u-N]: st.add_index(idx)
	st.generate_normals()
	var node=MeshInstance3D.new()
	node.name=title
	node.position=origin
	node.mesh=st.commit()
	var mat=StandardMaterial3D.new()
	mat.albedo_color=Color(color)
	mat.roughness=.235
	mat.metallic=metal
	mat.cull_mode=BaseMaterial3D.CULL_DISABLED
	if glow:
		mat.emission_enabled=true
		mat.emission=Color(color)
		mat.emission_energy_multiplier=1.6
	node.material_override=mat
	parent.add_child(node)
	return node

static func build(room,t):
	var n=Node3D.new()
	n.name="WC%d"%t
	room.add_child(n)
	n.position=Vector3(1.33,0,-1.36)
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	var ceramic=["cabc94","edf4f3",IVORY][t-1]
	var trim=[RUST,STEEL,GOLD][t-1]
	var seat=["73432c","fafafa",INK][t-1]
	var curve=[1.,.88,.75][t-1]
	if t==1:
		shell(n,"Sockel",Vector3.ZERO,[[164,231,1],[166,232,18],[153,204,36],[112,144,75],[101,137,156],[139,182,214]],ceramic)
		for d in [-1,1]:
			a.shape("tube",Vector3(.138*d,.028,.044),Vector3(.033,.023,.033),RUST)
		for y in [.16,.56,1.35]:
			a.shape("tube",Vector3(-.413,y,-.527),Vector3(.062,.04,.062),RUST)
			a.box(Vector3(-.413,y,-.574),Vector3(.031,.023,.093),STEEL)
		a.rod(Vector3(-.413,0,-.527),Vector3(-.413,1.82,-.527),.037,"756646")
		a.rod(Vector3(-.413,1.82,-.527),Vector3(-.413,1.82,-.64),.037,RUST)
		a.rod(Vector3(-.413,.73,-.527),Vector3(-.2,.73,-.527),.034,RUST)
		a.rod(Vector3(0,.29,-.473),Vector3(0,.7,-.473),.086,"8e8266")
		a.rod(Vector3(0,.29,-.48),Vector3(0,.29,-.18),.086,"8e8266")
		m.casing(Vector3(0,.858,-.503),Vector3(.525,.377,.216),.042,ceramic,0.)
		m.casing(Vector3(0,1.06,-.503),Vector3(.552,.04,.242),.014,"928469",0.)
		a.rod(Vector3(-.195,.984,-.38),Vector3(-.112,.955,-.358),.029,STEEL)
		for i in 12:
			var h=.024+.074*absf(sin(i*12.3))
			a.box(Vector3(-.17+.031*i,1.035-h*.5,-.394),Vector3(.009,h,.004),"a28b60")

	else:
		m.casing(Vector3(0,.31,-.414),Vector3(.39,.278,.405),.061,ceramic,0.)
		m.casing(Vector3(0,1.206,-.576),Vector3(.31,.185,.035),.016,trim,0.)
		a.box(Vector3(0,1.206,-.551),Vector3(.294,.167,.017),INK)
		for d in [-1,1]:
			var r=.108 if d<0 else .074
			a.shape("tube",Vector3(.064*d,1.206,-.536),Vector3(r,.02,r),trim,Vector3(PI/2,0,0))
		if t==3: suite(n,a,m)
	var outer=[[0,0,143],[83,118,144],[128,174,157],[184,236,215],[216,282,296]] if t<3 else [[0,0,128],[158,208,128],[195,263,153],[211,281,194],[224,294,302]]
	outer.append_array([[234,312,404],[234,312,438],[231,309,450],[217,295,457],[186,258,457],[173,247,446],[166,240,395],[143,202,326],[90,127,254],[71,94,224],[0,0,219]])
	shell(n,"Porzellan",Vector3.ZERO,outer,ceramic,curve)
	shell(n,"Wasser",Vector3.ZERO,[[112,158,285],[0,0,285]],"64989c" if t>1 else "77908b",curve)
	shell(n,"Sitz",Vector3.ZERO,[[211,287,462],[231,306,468],[233,309,482],[224,303,495],[198,281,498],[169,246,496],[158,232,486],[161,237,467],[180,259,462],[211,287,462]],seat,curve)
	var lid=shell(n,"Deckel",Vector3(0,.794,-.354),[[0,0,-15],[210,287,-15],[231,309,-6],[230,309,8],[220,294,15],[0,0,15]],seat,curve)
	lid.rotation.x=1.69
	for d in [-1,1]:
		a.rod(Vector3(.11*d,.478,-.23),Vector3(.11*d,.52,-.324),.035,trim)
		a.rod(Vector3(.074*d,.505,-.323),Vector3(.146*d,.505,-.323),.039,trim)
	if t==3:
		shell(n,"Messingband",Vector3.ZERO,[[233,311,389],[235,313,391],[235,313,403],[233,311,405]],GOLD,curve,.68)
		shell(n,"Lichtring",Vector3.ZERO,[[167,219,131],[183,242,141]],"ffcb80",curve,0.,true)
		var badge=shell(n,"Intarsie",Vector3(0,.794,-.354),[[198,270,16],[205,277,16]],GOLD,curve,.6)
		badge.rotation.x=lid.rotation.x
		var light=OmniLight3D.new()
		n.add_child(light)
		light.position=Vector3(0,.09,.08)
		light.light_color=Color("ffc583")
		light.light_energy=.14
		light.omni_range=.33
	a.rod(Vector3(.631,.73,-.612),Vector3(.631,.73,-.411),.028,trim)
	a.rod(Vector3(.631,.73,-.411),Vector3(.436,.73,-.411),.033,trim)
	var radius=.094 if t>1 else .043
	a.shape("tube",Vector3(.527,.73,-.411),Vector3(radius*2,.137,radius*2),IVORY,Vector3(0,0,PI/2))
	a.box(Vector3(.527,.655,-.411+radius),Vector3(.136,.16,.005),IVORY)
	if t>1: a.box(Vector3(.532,.85,-.493),Vector3(.255,.023,.246),trim)
	a.finish()

static func suite(n,a,m):
	for d in [-1,1]:
		for i in 5:
			a.box(Vector3(d*(.382+.054*i),1.4,-.578),Vector3(.044,2.77,.061),"854830" if i%2 else "ac6942")
		a.box(Vector3(.326*d,1.4,-.56),Vector3(.016,2.73,.024),"ffdb9c",Vector3.ZERO,true)
	a.box(Vector3(0,1.4,-.605),Vector3(.638,2.77,.055),INK)
	a.box(Vector3(0,1.514,-.452),Vector3(1.23,.063,.307),INK)
	a.box(Vector3(0,1.509,-.295),Vector3(1.235,.01,.012),GOLD)
	a.box(Vector3(0,1.476,-.375),Vector3(1.15,.011,.029),"ffcf81",Vector3.ZERO,true)
	m.turn(Vector3(-.38,1.546,-.44),[[0,0],[74,0],[103,156],[0,156]],IVORY)
	for i in 15:
		var t=i*2.4
		a.shape("ball",Vector3(-.38+.071*sin(t),1.78+.054*cos(i),-.44+.071*cos(t)),Vector3(.069,.281,.026),["4c8358","285f46","91ae63"][i%3],Vector3(.52+.19*(i%3),t,0))
	m.turn(Vector3(.374,1.546,-.44),[[0,0],[63,0],[63,131],[26,155],[26,188],[0,188]],"653b24")
	for i in 5:
		a.rod(Vector3(.374,1.71,-.44),Vector3(.374+(i-2)*.041,1.964-.012*i,-.44+.035*sin(i)),.006,GOLD)
