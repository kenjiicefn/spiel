extends RefCounted

const DARK="1d3438"
const STEEL="899895"
const GOLD="d9b685"
const IVORY="f7edd1"
const COLORS=["9e502e","448498","cf9446","dba93a"]
const GOODS=["BOHNEN","MILCH","TEIG","KÄSE"]
const Craft=preload("res://kern/crafts.gd")

static func rack(c,x):
	var a=c.g
	for side in [-1,1]:
		var edge=x+.367*side
		for z in [-9.21,-7.54,-5.87]:
			a.box(Vector3(edge,1.35,z),Vector3(.06,2.7,.066),DARK)
			a.box(Vector3(edge,.082,z),Vector3(.115,.16,.126),GOLD)
			for k in 21:
				a.box(Vector3(edge+side*.031,.21+.115*k,z),Vector3(.006,.044,.014),"0e171c")
		for i in 4:
			var y=.14+i*.65
			a.box(Vector3(edge,y,-7.54),Vector3(.047,.088,3.38),DARK)
			a.box(Vector3(edge,y+.043,-7.54),Vector3(.049,.012,3.38),GOLD)
			for z in [-9.15,-7.48,-5.93]:
				a.rod(Vector3(edge,y,z),Vector3(edge+side*.032,y,z),.034,STEEL)
			for k in 5:
				var p=Vector3(edge+side*.028,y,-8.79+k*.624)
				a.box(p,Vector3(.014,.071,.203),IVORY)
				a.box(p+Vector3(.009*side,0,-.074),Vector3(.006,.06,.045),COLORS[i])
				for j in 9:
					a.box(p+Vector3(.01*side,0,-.032+j*.014),Vector3(.004,.043,.004+.002*(j%3)),DARK)
	for i in 4:
		var y=.14+.65*i
		a.box(Vector3(x,y,-7.54),Vector3(.73,.059,3.4),STEEL)
		a.box(Vector3(x,y,-5.836),Vector3(.76,.106,.064),DARK)
		a.box(Vector3(x-.306,y,-5.8),Vector3(.067,.07,.012),COLORS[i])
		c.signpost("0%d    /    %s"%[i+1,GOODS[i]],x,y,-5.796,.052)
		for j in 5:
			if j==2 and y>1.: continue
			c.display.carton(c,Vector3(x,y+.275,-8.79+j*.624),i)
		if i>0: a.box(Vector3(x,y-.049,-7.54),Vector3(.44,.015,3.21),"ffe7aa",Vector3.ZERO,true)
	a.box(Vector3(x,2.68,-7.54),Vector3(.81,.08,3.48),DARK)
	for side in [-1,1]:
		a.rod(Vector3(x+side*.33,.18,-9.254),Vector3(x-side*.33,2.66,-9.254),.033,STEEL)
	a.box(Vector3(x,2.51,-5.83),Vector3(.74,.254,.066),"215749")
	c.signpost("A  /  01" if x<1 else "B  /  02",x,2.51,-5.788,.132)

static func crate(a,p,row):
	# Vented stackable bins with recessed grips and colour-coded inventory tags.
	var ink=["724331","245562","745132","446056"][row]
	a.box(p+Vector3.DOWN*.206,Vector3(.578,.059,.565),ink)
	for side in [-1,1]:
		for y in [-.154,-.073,.008,.102]:
			a.box(p+Vector3(side*.276,y,0),Vector3(.027,.051,.56),ink)
			a.box(p+Vector3(0,y,side*.267),Vector3(.56,.051,.027),ink)
		for k in [-.25,-.127,.127,.25]:
			a.box(p+Vector3(side*.276,-.039,k),Vector3(.03,.34,.031),ink)
			a.box(p+Vector3(k,-.039,side*.267),Vector3(.031,.34,.03),ink)
		a.box(p+Vector3(.28*side,.141,0),Vector3(.038,.03,.58),COLORS[row])
		a.box(p+Vector3(0,.141,.27*side),Vector3(.58,.03,.038),COLORS[row])
		a.box(p+Vector3(.293*side,-.07,0),Vector3(.01,.119,.193),IVORY)
		for j in 15:
			a.box(p+Vector3(.3*side,-.07,-.074+.01*j),Vector3(.005,.076,.003+.002*(j%3)),DARK)
	if row==1:
		for i in 3:
			for j in 3:
				var v=p+Vector3(.154*(i-1),-.182,.154*(j-1))
				a.shape("tube",v+Vector3.UP*.15,Vector3(.124,.3,.124),IVORY)
				a.shape("pot",v+Vector3.UP*.328,Vector3(.126,.066,.126),IVORY)
				a.shape("tube",v+Vector3.UP*.376,Vector3(.078,.04,.078),COLORS[row])
	elif row==2:
		for j in 3:
			var v=p+Vector3((j-1)*.157,.006,0)
			a.box(v,Vector3(.143,.366,.438),"dfbd8d")
			a.box(v+Vector3.UP*.189,Vector3(.128,.022,.415),IVORY)
			a.box(v+Vector3.UP*.205,Vector3(.039,.012,.434),"ae683e")
	else:
		for j in 4:
			a.shape("tube",p+Vector3(0,-.129+j*.092,0),Vector3(.466,.089,.466),"f0ad3b")
			a.shape("tube",p+Vector3(0,-.094+j*.092,0),Vector3(.467,.013,.467),"c56328")
		a.shape("tube",p+Vector3.UP*.196,Vector3(.221,.005,.221),IVORY)

static func portal(c,a,store):
	for x in [3.69,5.27]:
		a.box(Vector3(x,1.57,-9.84),Vector3(.112,3.14,.136),DARK)
		for k in 5:
			a.box(Vector3(x,.23+.181*k,-9.763),Vector3(.104,.061,.013),GOLD,Vector3(0,0,-.22))
	a.box(Vector3(4.48,3.14,-9.84),Vector3(1.71,.365,.13),DARK)
	a.box(Vector3(4.48,2.944,-9.799),Vector3(1.57,.026,.172),"ffecba",Vector3.ZERO,true)
	c.signpost("REGALLAGER",4.48,3.14,-9.758,.141).reparent(store,false)
	for x in [3.75,5.21]:
		for i in 9: a.box(Vector3(x,.007,-9.62+i*.239),Vector3(.065,.011,.158),GOLD)
	for i in 3:
		for side in [-1,1]:
			a.box(Vector3(4.48+side*.107,.009,-8.74+.32*i),Vector3(.288,.012,.054),IVORY,Vector3(0,-side*.64,0))
static func dock(c):
	var a=c.g
	a.box(Vector3(3.164,1.68,-8.85),Vector3(.083,.32,1.2),DARK)
	c.signpost("WARENEINGANG",3.215,1.68,-8.85,.107,PI/2)
	for x in [1.11,2.31]:
		a.box(Vector3(x,1.24,-9.49),Vector3(.058,2.48,.76),DARK)
	for j in 6:
		var y=.131+j*.46
		a.box(Vector3(1.71,y,-9.49),Vector3(1.24,.055,.78),"ad7545")
		a.box(Vector3(1.71,y,-9.084),Vector3(1.22,.103,.041),DARK)
		if j<4:
			a.box(Vector3(1.25,y,-9.06),Vector3(.15,.062,.015),COLORS[j])
			c.signpost(GOODS[j],1.71,y,-9.053,.066)
		if j>0: a.box(Vector3(1.71,y-.052,-9.176),Vector3(1.1,.014,.026),"ffe1a0",Vector3.ZERO,true)
	a.box(Vector3(1.71,2.27,-9.055),Vector3(1.24,.28,.05),"245349")
	c.signpost("VORRAT",1.71,2.27,-9.016,.134)

static func delivery(n,p,i):
	var a=Craft.new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	a.box(p+Vector3.UP*.075,Vector3(1.15,.06,.69),"74472c")
	for d in [-1,1]:
		for z in [-.28,.28]:
			a.box(p+Vector3(.54*d,.3,z),Vector3(.075,.49,.08),DARK)
		for k in 3:
			var y=.166+k*.143
			a.box(p+Vector3(0,y,.34*d),Vector3(1.16,.116,.038),["9c6039","b97849","ce915c"][k])
			a.box(p+Vector3(.566*d,y,0),Vector3(.038,.116,.65),"ad7044")
			for x in [-.54,.54]: a.ball(p+Vector3(x,y,.364*d),Vector3.ONE*.027,GOLD)
		a.box(p+Vector3(.436*d,.32,.366),Vector3(.044,.441,.015),COLORS[i])
	for x in [-.36,0,.36]:
		for z in [-.145,.145]:
			var q=p+Vector3(x,.105,z)
			if i==1:
				m.turn(q,[[0,0],[103,0],[107,316],[99,353],[51,410],[51,464],[0,464]],IVORY)
				a.shape("tube",q+Vector3.UP*.477,Vector3(.12,.046,.12),COLORS[i])
			elif i==3:
				for k in 3:
					a.shape("tube",q+Vector3.UP*(.08+k*.156),Vector3(.283,.148,.283),"efa738")
					a.shape("tube",q+Vector3.UP*(.133+k*.156),Vector3(.286,.015,.286),"bf6926")
			else:
				m.casing(q+Vector3.UP*.236,Vector3(.295,.469,.246),.049,"674230" if i==0 else IVORY,0.)
				a.box(q+Vector3.UP*.49,Vector3(.267,.053,.054),GOLD)
				a.ball(q+Vector3(0,.399,.121),Vector3(.094,.068,.018),COLORS[i])
	a.box(p+Vector3(0,.311,.374),Vector3(.627,.18,.027),DARK)
	preload("res://laden/arbeitsplatz.gd").label(n,GOODS[i],p+Vector3(0,.311,.39),.104)
	a.finish()
