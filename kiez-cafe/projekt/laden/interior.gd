extends RefCounted

const BRASS="d09b54"
const IRON="222729"
const CREAM="fff1d2"
const MODELS=preload("res://produkte/barista.gd")

# Build in the holder's coordinate system so chairs move with the table.
static func booth(g,x,z):
	var m=MODELS.new(g.holder)
	var p=Vector3(x,0,z)
	m.turn(p,[[0,5],[258,5],[272,14],[271,25],[235,39],[94,48],[70,72],[56,105],[46,126],[46,645],[64,680],[180,697],[180,708],[0,708]],IRON,.39)
	m.turn(p,[[45,114],[51,114],[51,145],[45,145]],BRASS,.72)
	m.turn(p,[[490,702],[527,707],[533,716],[533,726],[528,731]],"78492b")
	m.turn(p,[[530,718],[534,719],[534,723],[530,724]],BRASS,.62)
	var tray=p+Vector3(.248,.776,.06)
	m.casing(tray+Vector3.UP*.009,Vector3(.17,.018,.112),.008,"64402a",.05)
	for side in [-1,1]:
		var jar=tray+Vector3(.04*side,.018,0)
		m.turn(jar,[[0,0],[24,0],[27,6],[27,59],[22,68],[0,68]],CREAM if side==1 else "51372a")
		m.turn(jar,[[21,66],[25,68],[24,78],[19,82],[0,82]],"c8b596",.79)
		for j in 5:
			g.ball(jar+Vector3(.01*cos(j*1.257),.082,.01*sin(j*1.257)),Vector3.ONE*.004,IRON)
		var seat=p+Vector3(0,.465,.81*side)
		var cloth="94472f" if x<0 else "22554f"
		m.casing(seat,Vector3(.535,.097,.482),.045,cloth,0.)
		m.casing(seat-Vector3.UP*.057,Vector3(.502,.036,.462),.016,"724123",.1)
		for edge in [-1,1]:
			var seam=seat+Vector3(.261*edge,.012,0)
			g.rod(seam+Vector3(0,0,-.214),seam+Vector3(0,0,.214),.009,"d2a175")
			g.rod(seat+Vector3(-.234,.012,.236*edge),seat+Vector3(.234,.012,.236*edge),.009,"d2a175")
		var back=seat+Vector3(0,.31,.215*side)
		m.casing(back,Vector3(.515,.326,.089),.043,cloth,0.).rotation.x=.13*side
		for i in range(-3,4):
			m.casing(back+Vector3(i*.063,0,-.041*side),Vector3(.06,.274,.028),.013,cloth,0.).rotation.x=.13*side
		for d in [-1,1]:
			for y in [-.092,.092]:
				g.ball(back+Vector3(.192*d,y,(.045+.13*y)*side),Vector3.ONE*.014,BRASS)
			for q in [-1,1]:
				var foot=p+Vector3(d*.236,.012,.81*side+q*.219)
				var top=seat+Vector3(d*.186,-.058,q*.165)
				g.rod(foot,top,.033,IRON)
				g.rod(foot,foot.lerp(top,.115),.036,BRASS)
				if q==side: g.rod(top,back+Vector3(d*.194,0,0),.026,IRON)
			g.rod(seat+Vector3(d*.204,-.2,-.186),seat+Vector3(d*.204,-.2,.186),.018,IRON)

static func checkout(g,x,z):
	var m=MODELS.new(g.holder)
	var p=Vector3(x,1.043,z)
	var reader=p+Vector3(.402,.053,.106)
	m.casing(reader,Vector3(.147,.098,.23),.022,IRON,.2)
	m.casing(reader+Vector3(0,.05,.042),Vector3(.116,.007,.102),.003,"6bbab1",.18)
	for i in 4:
		for j in 3:
			var c=["b34732","efb440","39996b"][j] if i==3 else "a4a6a4"
			g.box(reader+Vector3(.037*(j-1),.053,-.021-i*.024),Vector3(.029,.012,.018),c)
	var printer=p+Vector3(-.442,.087,.015)
	m.casing(printer,Vector3(.193,.174,.205),.024,"383938",.24)
	g.box(printer+Vector3(0,.087,0),Vector3(.152,.005,.022),"090a0b")
	g.box(printer+Vector3(0,.144,.009),Vector3(.121,.119,.002),CREAM,Vector3(.16,0,0))
	for i in 7:
		g.box(printer+Vector3(0,.109+.01*i,.002+.00161*i),Vector3(.095-.013*(i%3),.002,.001),IRON)
	for i in 3: g.ball(printer+Vector3(-.049+i*.018,.047,-.103),Vector3.ONE*.009,"acf2be",true)

static func pendant(g,x,z):
	var m=MODELS.new(g.holder)
	var p=Vector3(x,2.67,z)
	m.turn(p,[[224,0],[240,4],[242,13],[230,27],[194,55],[142,89],[102,131],[74,179],[60,226],[55,271],[0,271]],"1e3531",.38)
	m.turn(p,[[237,0],[243,3],[243,13],[236,17]],BRASS,.73)
	m.turn(p,[[48,269],[49,274],[42,306],[20,315],[16,346],[0,346]],BRASS,.65)
	m.turn(p,[[15,1170],[74,1186],[74,1225],[0,1225]],IRON,.41)

static func carton(g,p):
	var m=MODELS.new(g.holder)
	m.casing(p,Vector3(.57,.49,.56),.012,"b18150",0.)
	g.box(p,Vector3(.574,.494,.085),"d1b78c")
	g.box(p+Vector3(0,.248,0),Vector3(.56,.002,.003),"906239")
	for side in [-1,1]:
		var tag=p+Vector3(.288*side,.04,-.136)
		g.box(tag,Vector3(.003,.128,.173),CREAM)
		for k in 17:
			g.box(tag+Vector3(.002*side,.01,-.064+k*.008),Vector3(.002,.069,.002+.001*(k%4)),IRON)
		for k in 2:
			var arrow=p+Vector3(.288*side,.099,.115+k*.062)
			g.rod(arrow,arrow+Vector3.UP*.079,.008,IRON)
			for d in [-1,1]: g.rod(arrow+Vector3.UP*.079,arrow+Vector3(0,.055,.016*d),.008,IRON)

static func market(g,x,z,tone):
	var m=MODELS.new(g.holder)
	var p=Vector3(x,1.041,z+2.86)
	m.casing(p+Vector3(.975,.021,0),Vector3(1.76,.042,.65),.018,IRON,.24)
	for s in [-1,1]:
		g.rod(p+Vector3(.1,.058,s*.34),p+Vector3(1.87,.058,s*.34),.043,"a8b2b5")
		g.rod(p+Vector3(.092 if s<0 else 1.86,.031,-.316),p+Vector3(.092 if s<0 else 1.86,.031,.316),.036,"adb6ba")
	for i in 6:
		var basket=p+Vector3(-1.43,.018+i*.041,0)
		m.casing(basket,Vector3(.511,.206,.36),.033,tone,.05)
		m.casing(basket+Vector3.UP*.101,Vector3(.53,.032,.377),.014,IRON,.17)
		for d in [-1,1]:
			g.rod(basket+Vector3(-.214,.111,.168*d),basket+Vector3(.214,.111,.168*d),.017,BRASS)
	g.box(p+Vector3(-1.43,.331,0),Vector3(.48,.009,.329),IRON)
	g.rod(p,p+Vector3.UP*.21,.074,IRON)
	for side in [-1,1]:
		var a=x+side*2.85
		for i in 15:
			var u=a+(i-7)*.239
			g.box(Vector3(u,2.827,z-5.01),Vector3(.24,.041,.86),tone if i%2 else CREAM,Vector3(-.31,0,0))
			g.box(Vector3(u,2.633,z-5.412),Vector3(.24,.144,.027),tone if i%2 else CREAM)

static func stock(pack,i,j,bag):
	var m=MODELS.new(pack)
	var c=preload("res://kern/crafts.gd").new(pack)
	if i==0 or i==2:
		var texture=load("res://ware/pack"+str((2 if i==0 else 4)+j%2)+".png")
		var n=m.part(bag,Vector3.ZERO,texture)
		n.scale=Vector3(.188,.331,.156)
		n.rotation.y=.076*sin(j*4.)
	elif i==1:
		m.casing(Vector3(0,.141,0),Vector3(.158,.282,.152),.007,"40567b",0.)
		var label=QuadMesh.new()
		label.size=Vector2(.154,.275)
		m.part(label,Vector3(0,.141,.0765),preload("res://ware/pack1.png"))
		for s in [-1,1]:
			c.box(Vector3(0,.305,s*.038),Vector3(.158,.006,.09),"f5ead6",Vector3(s*.54,0,0))
		c.box(Vector3(0,.336,0),Vector3(.158,.018,.009),"40567b")
		m.turn(Vector3(0,.304,.044),[[0,0],[22,0],[22,19],[0,19]],"335e7f",0.,Vector3(.54,0,0))
	else:
		for k in 3:
			var p=Vector3(0,.052+.101*k,0)
			m.casing(p,Vector3(.184,.096,.164),.019,"da9026",0.)
			m.casing(p+Vector3(0,0,.082),Vector3(.153,.073,.006),.002,"ffcf5c",0.)
			for h in 4:
				c.ball(p+Vector3(-.052+h*.035,.015*sin(h*4.+k),.085),Vector3(.018,.014,.003),"cd8426")
			c.box(p,Vector3(.032,.098,.175),CREAM)

static func street(g,x,z):
	for item in [[.084,.18,.46],[.76,.11,.29],[.86,.075,.198],[4.36,.11,.15]]:
		g.shape("tube",Vector3(x,item[0],z),Vector3(item[2],item[1],item[2]),IRON)
	for s in [-1,1]:
		g.rod(Vector3(x,4.14,z),Vector3(x,4.51,z+s*.313),.035,IRON)
		g.box(Vector3(x,4.49,z+s*.33),Vector3(.435,.054,.041),BRASS)

static func foliage():
	var st=SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for row in 11:
		var t=row*.1
		var w=.5*pow(sin(PI*t),.78)
		for side in [-1,0,1]:
			st.add_vertex(Vector3(w*side,t-.5,.52*t*t+.36*w*abs(side)))
			if side>-1 and row:
				var v=row*3+side+1
				for d in [-4,-1,0,-4,0,-3]: st.add_index(v+d)
	st.generate_normals()
	return st.commit()
