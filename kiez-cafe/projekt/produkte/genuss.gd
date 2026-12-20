extends RefCounted

const Form=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
const CREAM="fff4da"
const COCOA="51291f"
const COPPER="bd7033"
const BERRY="aa2434"
const JADE="1a635a"
static var surfaces={}

# Reusable indexed surfaces in metres. Only the first instance builds the mesh.
static func grid(parent,key,p,rows,cols,sample):
	if !surfaces.has(key):
		var st=SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in rows+1:
			for j in cols+1:
				var v=sample.call(float(i)/rows,float(j)/cols)
				st.set_color(v[1])
				st.add_vertex(v[0])
				if i and j:
					var k=i*(cols+1)+j
					for idx in [k-cols-2,k-1,k,k-cols-2,k,k-cols-1]: st.add_index(idx)
		st.generate_normals()
		var mesh=st.commit()
		var mat=StandardMaterial3D.new()
		mat.vertex_color_use_as_albedo=true
		mat.cull_mode=BaseMaterial3D.CULL_DISABLED
		mat.roughness=.61
		mesh.surface_set_material(0,mat)
		surfaces[key]=mesh
	var part=MeshInstance3D.new()
	part.name=key
	part.position=p
	part.mesh=surfaces[key]
	parent.add_child(part)
	return part

static func whip(n,p):
	return grid(n,"Sahnewirbel",p,88,14,func(t,v):
		var angle=t*TAU*3.48
		var b=v*TAU
		var r=.032*pow(1.-t,.77)
		var section=.012*(1.-pow(t,4))*(1.+.118*cos(7*b))
		var radial=Vector3(cos(angle),0,sin(angle))
		var center=radial*r+Vector3.UP*(.057*t+.018*pow(t,9))
		return [center+section*(radial*cos(b)+Vector3.UP*sin(b)),Color(CREAM).darkened(.052*(1.-cos(b*7)))]
	)

static func cherry(a,p):
	a.ball(p,Vector3(.022,.021,.022),BERRY)
	a.ball(p+Vector3(-.004,.005,.008),Vector3.ONE*.004,"ffaca0")
	a.rod(p+Vector3.UP*.009,p+Vector3(.004,.023,0),.0017,"394524")
	a.rod(p+Vector3(.004,.023,0),p+Vector3(.016,.03,-.003),.0014,"394524")

static func waffle(n,a,m,mocha):
	var crust="814021" if mocha else "c57629"
	var ridge="b16333" if mocha else "f4b65b"
	m.casing(Vector3.UP*.009,Vector3(.154,.018,.137),.008,crust,0.)
	# Rounded grid ridges above toasted pockets with a crisp outside edge.
	for k in 8:
		a.rod(Vector3(-.07+k*.02,.018,-.064),Vector3(-.07+k*.02,.018,.064),.008,ridge)
		a.rod(Vector3(-.073,.018,-.063+k*.018),Vector3(.073,.018,-.063+k*.018),.008,ridge)
	for i in 7:
		for j in 7:
			a.box(Vector3((i-3)*.02,.018,(j-3)*.018),Vector3(.012,.002,.01),Color(crust).darkened(.09 if (i+j)%3 else .18))
	if mocha:
		whip(n,Vector3(.025,.027,-.015)).scale=Vector3.ONE*.74
		for i in 5:
			var start=Vector3(-.07,.024,-.062+i*.024)
			for j in 8:
				var end=Vector3(-.07+.0175*(j+1),.024+.001*cos(j),-.062+i*.024+.03*(j+1)/8.+.002*sin(j))
				a.rod(start,end,.0037,COCOA)
				start=end
	else:
		m.casing(Vector3(.021,.028,-.019),Vector3(.048,.011,.038),.005,"ffe58b",0.).rotation.y=.3
		for j in 5:
			a.ball(Vector3(.017+.009*j,.022,.021+.003*sin(j)),Vector3(.024,.005,.018),"ac521a")
	for i in 5:
		var b=Vector3(-.046+.013*(i%2),.032,-.039+.019*i)
		a.ball(b,Vector3.ONE*.019,"383152" if i%2 else BERRY)
		a.ball(b+Vector3.UP*.009,Vector3(.006,.002,.006),"592f3a")
	for d in [-1,1]:
		a.shape("ball",Vector3(-.043+d*.009,.041,-.044),Vector3(.013,.005,.03),"4b843b",Vector3(0,d*.76,0))

static func gelato(n,a,m,espresso):
	var tone="853f27" if espresso else JADE
	m.turn(Vector3.ZERO,[[0,0],[32,0],[34,4],[32,8],[23,11],[22,15],[53,57],[56,61],[56,66],[0,66]],tone,.12)
	for k in 20:
		var radial=Vector3(cos(k*TAU/20),0,sin(k*TAU/20))
		a.rod(radial*.025+Vector3.UP*.016,radial*.054+Vector3.UP*.058,.0028,"dbad74")
	m.turn(Vector3.ZERO,[[53,62],[58,63],[58,67],[54,69]],"ecb769",.62)
	var topping=Node3D.new()
	topping.name="Eis"
	n.add_child(topping)
	var details=Craft.new(topping,true)
	for i in 3:
		var center=[Vector3(-.024,.082,.009),Vector3(.021,.083,.012),Vector3(0,.104,-.018)][i]
		var col=(["704032","ac7150","784429"] if espresso else ["fff0c8","ffdab0","ffefd5"])[i]
		grid(topping,"Kugel"+col,center,26,38,func(u,v):
			var lat=PI*u
			var lon=TAU*v
			var dir=Vector3(cos(lon)*sin(lat),cos(lat),sin(lon)*sin(lat))
			var rough=sin(dir.x*21+sin(11*dir.y))*cos(dir.z*25+dir.y*16)
			var r=.031*(1.+.043*rough+.034*cos(lon*8)*sin(lat))
			return [dir*r,Color(col).darkened(.046*(1.-rough))]
		)
		for j in 8:
			var angle=j*TAU/8
			details.ball(center+Vector3(.025*cos(angle),-.013,.025*sin(angle)),Vector3(.012,.009,.011),col)
		for j in 6:
			var p=center+Vector3(sin(j*2.7)*.016,.027,cos(j*2.7)*.016)
			details.box(p,Vector3(.006,.002,.004),COCOA if espresso else "c49a59",Vector3(.21,j,.23))
	var wafer=Node3D.new()
	topping.add_child(wafer)
	wafer.position=Vector3(.031,.118,-.023)
	wafer.rotation=Vector3(-.19,.18,-.34)
	var w=Craft.new(wafer,true)
	w.box(Vector3.ZERO,Vector3(.036,.087,.007),"db9147")
	for j in 9: w.box(Vector3(0,(j-4)*.009,.004),Vector3(.036,.0018,.001),"955727")
	for j in 4: w.box(Vector3((j-1.5)*.009,0,.004),Vector3(.0018,.086,.001),"955727")
	w.finish()
	cherry(details,Vector3(-.017,.13,-.002))
	details.finish()

static func drink(n,a,m,coffee):
	var color="976047" if coffee else "ffe1c1"
	m.turn(Vector3.ZERO,[[0,0],[36,0],[38,5],[37,12],[26,16],[22,24],[32,43],[46,147],[49,153],[48,159],[0,159]],color,.04)
	for y in [6,145,155]:
		var radius=37 if y==6 else 48
		m.turn(Vector3.ZERO,[[radius-1,y],[radius+1,y+1],[radius+1,y+4],[radius-1,y+5]],"d5e6db",.34)
	for j in 18:
		var v=Vector3(cos(TAU*j/18.),0,sin(TAU*j/18.))
		a.rod(v*.032+Vector3.UP*.043,v*.045+Vector3.UP*.139,.0028,"c08a63" if coffee else "fff4e8")
		var low=.146-.029*(.5+.5*cos(j*2.19))
		a.rod(v*.047+Vector3.UP*.151,v*(.046-(.146-low)*.13)+Vector3.UP*low,.0048,COCOA if coffee else "bd6631")
	m.turn(Vector3.ZERO,[[36,78],[40,79],[44,111],[41,112]],JADE if !coffee else "46271e")
	a.shape("ball",Vector3(0,.096,.043),Vector3(.015,.025,.004),"e5b46d",Vector3(0,0,-.55))
	a.rod(Vector3(-.004,.09,.046),Vector3(.004,.102,.046),.0018,JADE)
	whip(n,Vector3.UP*.164)
	for j in 18:
		var t=j/18.
		var v=Vector3(cos(t*13),0,sin(t*13))
		a.box(v*(.041-.032*t)+Vector3.UP*(.168+.053*t),Vector3(.004,.003,.006),COCOA if coffee else "ed8861",Vector3(t,j,0))
	for j in 16:
		var start=Vector3(.02,.148,-.016)+Vector3(.0026,.007,0)*j
		a.rod(start,start+Vector3(.0026,.007,0),.009,CREAM if j%2 else ("83442e" if coffee else "cb4341"))
	if !coffee: cherry(a,Vector3(-.019,.211,.009))

static func panino(n,a,double):
	var layers=2 if double else 1
	for layer in layers+1:
		var top=layer==layers
		var h=.012+.032*layer
		grid(n,"Rosetta" if top else "Kruste",Vector3.UP*h,30,64,func(u,v):
			var theta=v*TAU
			var r=sin(PI*u)
			var x=.082*signf(cos(theta))*pow(absf(cos(theta))*r,.66)
			var z=.056*signf(sin(theta))*pow(absf(sin(theta))*r,.66)
			var heat=smoothstep(.72,.93,cos((x+.27*z)*315.))*smoothstep(.0,.35,cos(PI*u)) if top else 0.
			var y=cos(PI*u)*(.017 if top and u<.5 else .011)-.0018*heat
			var color=Color("df933e").lerp(Color("703415"),heat).darkened(.047*(1.+sin(147*x+65*z)))
			return [Vector3(x,y,z),color]
		)
		if top: break
		for j in 12:
			var t=TAU*j/12.
			a.shape("ball",Vector3(.065*cos(t),h+.011,.046*sin(t)),Vector3(.047,.009,.031),"4d7a29" if j%2 else "749c3d",Vector3(.19,-t,.09))
		for j in [-1,0,1]:
			var p=Vector3(.046*j,h+.016,.022*(1 if layer==0 else -1))
			a.shape("tube",p,Vector3(.068,.008,.068),"b52f1c")
			a.shape("tube",p+Vector3.UP*.004,Vector3(.056,.002,.056),"ed6640")
		a.box(Vector3(0,h+.021,0),Vector3(.141,.007,.101),"ffcb55",Vector3(0,.15 if layer else -.17,0))
		for d in [-1,1]:
			a.shape("ball",Vector3(.046*d,h+.02,.05),Vector3(.036,.01,.018),"ffba3a",Vector3(.4,0,0))
	for i in 16:
		var x=.054*sin(i*1.52)
		var z=.034*cos(i*2.1)
		var y=.012+.032*layers+.017*sqrt(maxf(0.,1.-pow(absf(x/.082),3)-pow(absf(z/.056),3)))
		a.shape("ball",Vector3(x,y,z),Vector3(.006,.002,.003),"ffe3a2",Vector3(0,i,0))

static func make(parent,id,p,factor=1.,angle=0.):
	var n=Node3D.new()
	n.name="Spezialitaet%d"%id
	parent.add_child(n)
	n.position=p
	n.scale=Vector3.ONE*factor
	n.rotation.y=angle
	var a=Craft.new(n,true)
	var m=Form.new(n)
	match id:
		10,11: waffle(n,a,m,id==11)
		12,13: gelato(n,a,m,id==13)
		16,17: drink(n,a,m,id==17)
		18,19: panino(n,a,id==19)
	a.finish()
	return n
