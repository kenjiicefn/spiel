extends RefCounted

const STEEL="b4c1be"
const GOLD="d6ae6e"
const BLACK="202a2a"
const WHITE="fff5de"

static func counter(c):
	var a=c.g
	var m=c.detail
	# Recessed plinth, returns and delineated service zone.
	for side in [-1,1]:
		var x=-.4+3.81*side
		for i in 9:
			c.box(x,.49,-1.4+i*.1,.055,.9,.072,"93603c")
		c.box(x,.93,-1,.064,.023,.93,GOLD)
		c.box(x,.065,-1,.063,.078,.93,BLACK)
	c.box(-.4,.064,-.55,7.63,.085,.065,BLACK)
	# Serving trays and nested paper cups at the pickup point.
	m.casing(Vector3(.48,1.055,-1.06),Vector3(.85,.024,.469),.011,BLACK,.08)
	for i in 43:
		c.box(.08+i*.019,1.071,-1.06,.009,.009,.416,"384541")
	# Keep the entire pickup area clear. The holder fits between reader and tray.
	var holder=Vector3(-.05,1.043,-1.12)
	m.casing(holder+Vector3.UP*.009,Vector3(.158,.018,.466),.008,BLACK,.18)
	for j in 3:
		var p=holder+Vector3(0,.018,.15*(j-1))
		m.turn(p,[[53,0],[59,0],[59,12],[53,12],[53,0]],GOLD,.58)
		var count=[8,5,7][j]
		m.turn(p,[[0,0],[39,0],[48,121],[48,123+count*9],[44,123+count*9],[39,15],[0,15]],WHITE)
		var rim=[]
		for i in count:
			var y=121+i*9
			rim.append_array([[48,y],[51,y+1],[51,y+4],[48,y+5]])
		m.turn(p,rim,WHITE)
		m.turn(p,[[42,22],[48,22],[50,89],[46,89]],"a26e43" if j!=1 else "254a41")
		a.ball(p+Vector3(0,.055,.048),Vector3(.031,.035,.005),GOLD)
	# Pump bottles, brass spouts, matching neck rings and printed labels.
	for i in 3:
		var p=Vector3(-4.035+i*.148,1.044,-1.035)
		m.turn(p,[[0,0],[44,0],[49,8],[49,201],[44,214],[22,234],[20,267],[0,267]],["793813","b36623","532818"][i])
		m.turn(p,[[50,45],[50,171]],WHITE)
		m.turn(p,[[0,257],[24,257],[24,281],[9,281],[9,308],[0,308]],BLACK,.34)
		for y in [.042,.173,.248]: c.pole(p.x,p.y+y,p.z,.103 if y<.2 else .044,.006,GOLD)
		a.rod(p+Vector3(0,.31,0),p+Vector3(0,.31,-.074),.014,GOLD)
		a.rod(p+Vector3(0,.31,-.074),p+Vector3(0,.291,-.074),.011,GOLD)
		for face in [-1,1]:
			c.signpost(["NUSS","VANILLE","KAKAO"][i],p.x,p.y+.113,p.z+.052*face,.014,0 if face>0 else PI,BLACK)
	# Showcase trim, shelf clips and clear lid.
	c.glass(-2.39,1.569,-1,2.24,.012,.648)
	for y in [1.066,1.298,1.554]:
		c.box(-2.39,y,-.654,2.246,.017,.024,GOLD)
		for x in [-3.49,-1.29]:
			c.box(x,y,-1,.036,.034,.661,GOLD)

static func line(c):
	var a=c.g
	var m=c.detail
	for j in range(2,15):
		var x=-4.75+.61*j
		for side in [-1,1]:
			c.box(x+.262*side,.49,-3.993,.035,.782,.019,"30564c")
			c.box(x,.49+side*.37,-3.993,.491,.039,.019,"30564c")
			a.rod(Vector3(x+side*.082,.81,-4.01),Vector3(x+side*.082,.81,-3.96),.014,GOLD)
		a.rod(Vector3(x-.103,.81,-3.958),Vector3(x+.103,.81,-3.958),.018,GOLD)
	for x in [-3.12,3.14]:
		for y in [2.,2.58]:
			for side in [-1,1]:
				var p=Vector3(x+side*.91,y-.043,-4.82)
				a.box(p+Vector3(0,-.106,0),Vector3(.048,.236,.047),BLACK)
				a.rod(p+Vector3(0,-.202,0),p+Vector3(0,0,.318),.024,GOLD)
			c.box(x,y,-4.437,2.16,.014,.011,GOLD)
	# Knock box, tamper and folded towels on the espresso worktop.
	var base=Vector3(-3.84,1.016,-4.32)
	m.casing(base+Vector3.UP*.009,Vector3(.674,.018,.438),.008,"283438",.04)
	var bin=base+Vector3(-.15,.016,0)
	m.turn(bin,[[0,0],[123,0],[130,8],[130,157],[135,160],[135,165],[120,165],[117,18],[0,18]],STEEL,.49)
	m.turn(bin,[[0,37],[117,37],[117,40],[0,40]],"482d1e")
	a.rod(bin+Vector3(0,.154,-.13),bin+Vector3(0,.154,.13),.033,BLACK)
	m.turn(base+Vector3(.12,.018,.086),[[0,0],[42,0],[42,16],[22,22],[0,22]],STEEL,.61)
	m.turn(base+Vector3(.12,.039,.086),[[0,0],[21,0],[16,23],[29,65],[27,78],[17,85],[0,85]],"834928")
	for i in 3:
		m.casing(base+Vector3(.157,.031+i*.026,-.099),Vector3(.263,.028,.147),.013,"67827a" if i%2 else "e5dfc7",0.)

static func room(c):
	# A ribbed entrance mat with flush metal edging.
	c.box(0,.004,5.17,1.713,.01,1.28,"463c30")
	for i in 32:
		c.box(0,.011,4.573+i*.038,1.655,.008,.031,"303c38")
	for side in [-1,1]:
		c.box(.86*side,.012,5.17,.019,.012,1.29,GOLD)
		c.box(0,.012,5.17+.641*side,1.733,.012,.019,GOLD)
		c.box(.956*side,1.52,6,.067,3.036,.15,BLACK)
		c.box(.956*side,1.52,5.917,.017,3.02,.024,GOLD)
	c.box(0,2.952,6,1.92,.1,.152,BLACK)
	for i in 16:
		var x=-5.6+i*1.13
		for z in [-4.56,5.66]:
			c.box(x,3.788,z,.113,.025,.225,BLACK)
			for k in [-1,1]: c.pole(x,3.768,z+.07*k,.023,.021,GOLD)
	# Layered light housings in the stockroom.
	for z in [-6,-8.6]:
		c.box(3,3.412,z,3.68,.113,.234,BLACK)
		for x in [1.19,4.81]: c.box(x,3.338,z,.058,.097,.225,STEEL)
		for edge in [-1,1]: c.box(3,3.319,z+.094*edge,3.59,.061,.012,STEEL)
