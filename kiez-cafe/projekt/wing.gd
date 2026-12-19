extends RefCounted
const Detail=preload("res://manufaktur.gd")
var lids={}
const Plan=preload("res://ausbau.gd")
const Craft=preload("res://crafts.gd")
var gallery=Node3D.new()
var right=Node3D.new()
var shutter=Node3D.new()
var door=Node3D.new()
var store=Node3D.new()
var lift=Node3D.new()
var units=[]
var lamps=[]
var output=[]
var indicators=[]
var boxes=[]
const STEEL="b4c1be"
const DARK="242e31"
const GOLD="cb9351"

func light(parent,p):
	var l=OmniLight3D.new()
	parent.add_child(l)
	l.position=p
	l.omni_range=7
	l.light_energy=1.35

func build(c):
	for node in [gallery,right,shutter,door,store,lift]: c.add_child(node)
	var a=Craft.new(shutter,true)
	a.box(Vector3(9,2,6.08),Vector3(6.14,4.1,.08),DARK)
	for i in 35: a.box(Vector3(9,.08+i*.115,6.13),Vector3(6.12,.025,.02),"465153")
	a.finish()
	c.signpost("K I E Z    /    ATELIER",9,2,6.16,.27).reparent(shutter,false)
	a=Craft.new(door)
	a.box(Vector3(4.48,1.8,-10),Vector3(1.54,3.6,.18),DARK)
	c.signpost("REGALLAGER",4.48,1.6,-9.89,.145).reparent(door,false)
	a=Craft.new(store,true)
	for y in [-.09,3.56]: a.box(Vector3(3,y,-12.2),Vector3(6,.18,4.5),"827c71")
	for x in [0,6]: a.box(Vector3(x,1.8,-12.2),Vector3(.18,3.6,4.5),"687574")
	a.box(Vector3(3,1.8,-14.4),Vector3(6,3.6,.18),"687574")
	for i in 4:
		var x=.96+i*1.35
		for d in [-.64,.64]: a.box(Vector3(x+d,1.38,-13.7),Vector3(.07,2.76,.81),"28506a")
		for j in 3:
			var p=Vector3(x,.23+j*.82,-13.7)
			a.box(p,Vector3(1.35,.09,.85),"cc6329")
			var crate=Node3D.new()
			store.add_child(crate)
			boxes.append(crate)
			var b=Craft.new(crate,true)
			b.box(p+Vector3.UP*.33,Vector3(1,.57,.66),"b38354")
			b.box(p+Vector3(0,.33,.335),Vector3(.15,.57,.014),"d9b685")
			b.box(p+Vector3(.23,.36,.34),Vector3(.23,.14,.02),"fff8db")
			for k in 14:
				b.box(p+Vector3(.137+k*.014,.351,.353),Vector3(.004+.003*(k%3),.084,.004),DARK)
			for d in [-1,1]:
				b.box(p+Vector3(.39*d,.328,.333),Vector3(.085,.565,.009),["55332b","dceae6","dbc170","dd8639"][i])
			b.finish()
		c.signpost(["Bohnen","Milch","Teig","Käse"][i],x,2.87,-13.3,.16).reparent(store,false)
	a.finish()
	light(store,Vector3(3,3,-12))
	gallery.position.y=Plan.HEIGHT
	a=Craft.new(gallery,true)
	a.box(Vector3(3,-.17,.5),Vector3(18,.34,11),DARK)
	for i in 60:
		a.box(Vector3(-5.85+i*.3,-.019,.5),Vector3(.295,.04,11),["916249","986a4e","885e45"][i%3])
	a.box(Vector3(3,3.8,.5),Vector3(18,.24,11),"efe0c4")
	a.box(Vector3(3,1.9,-5),Vector3(18,3.8,.2),"284941")
	for x in [-6,12]: a.box(Vector3(x,1.9,.5),Vector3(.2,3.8,11),"d4b992")
	for i in 10: a.box(Vector3(-6+i*2,1.9,5.94),Vector3(.1,3.8,.12),DARK)
	for y in [.48,3.49]: a.box(Vector3(3,y,5.94),Vector3(18,.98,.15),"39564e")
	for x in [-5.85,11.85]:
		for y in [.11,1.08,3.54]:
			a.box(Vector3(x,y,.5),Vector3(.11,.087,10.94),GOLD)
	for j in 90:
		a.box(Vector3(-5.9+j*.2,.535,-4.844),Vector3(.154,1.07,.083),"714835")
	a.box(Vector3(3,1.095,-4.823),Vector3(17.88,.048,.12),GOLD)
	for x in [-4.6,-2.5,8.5,10.6]:
		a.box(Vector3(x,2.29,-4.82),Vector3(1.33,1.79,.084),GOLD)
		a.box(Vector3(x,2.29,-4.77),Vector3(1.24,1.7,.024),"f4d8b2")
		a.shape("tube",Vector3(x,2.52,-4.748),Vector3(.77,.016,.77),"bf593a",Vector3(PI/2,0,0))
		for k in 5:
			a.box(Vector3(x,1.66+k*.113,-4.73),Vector3(.97,.068,.018),"285249",Vector3(0,0,.18))
	for x in [-3,3,9]:
		for z in [-2,3]:
			var p=Vector3(x,3,z)
			a.shape("tube",p+Vector3.UP*.4,Vector3(.027,.8,.027),DARK)
			a.shape("pot",p,Vector3(.76,.33,.76),GOLD)
			a.ball(p-Vector3.UP*.17,Vector3(.31,.28,.31),"ffdf99",true)
			for k in 20:
				var radial=Vector3(cos(k*TAU/20),0,sin(k*TAU/20))
				a.rod(p+radial*.381-Vector3.UP*.165,p+radial*.244+Vector3.UP*.165,.014,DARK)
			light(gallery,p-Vector3.UP*.3)
	a.finish()
	c.signpost("K I E Z    /    G A L E R I E",3,2.24,-4.88,.45).reparent(gallery,false)
	for y in [0,Plan.HEIGHT]:
		a=Craft.new(lift,true)
		var p=Vector3(11.66,y,-2.87)
		a.box(p+Vector3.UP*1.48,Vector3(.66,2.96,1.9),DARK)
		for d in [-.36,.36]: a.box(p+Vector3(-.34,1.25,d),Vector3(.05,2.5,.7),STEEL)
		for side in [-1,1]:
			a.box(p+Vector3(-.393,1.25,.735*side),Vector3(.077,2.5,.04),GOLD)
			a.box(p+Vector3(-.379,1.25,.055*side),Vector3(.02,2.48,.018),DARK)
		a.box(p+Vector3(-.419,.023,0),Vector3(.22,.045,1.47),STEEL)
		a.box(p+Vector3(-.35,1.25,.84),Vector3(.08,.15,.13),GOLD,Vector3.ZERO,true)
		a.finish()
		c.signpost("01   GALERIE" if y==0 else "00   CAFÉ",11.3,y+2.7,-2.87,.15,-PI/2).reparent(lift,false)
	light(right,Vector3(8.5,3,-2.6))
	for i in 6: machine(c,i)

func machine(c,i):
	var n=Node3D.new()
	right.add_child(n)
	units.append(n)
	var p=Plan.world(Plan.SITES[i])
	var a=Craft.new(n,true)
	var paint=["8d4030","336258","66848d","977044","963e4d","315265"][i]
	a.box(p+Vector3.UP*.46,Vector3(1.26,.9,.82),DARK)
	for d in [-.305,.305]:
		a.box(p+Vector3(d,.48,.42),Vector3(.59,.78,.04),paint)
		a.box(p+Vector3(d,.79,.457),Vector3(.33,.032,.04),STEEL)
	a.box(p+Vector3.UP*.94,Vector3(1.38,.085,.94),STEEL)
	p.y=1
	a.box(p+Vector3.UP*.09,Vector3(1.12,.19,.76),paint)
	var indicator=c.signpost("",p.x,p.y+.09,p.z+.407,.063)
	indicator.reparent(n,false)
	indicators.append(indicator)
	Detail.fittings(n,a,p,i)
	output.append([])
	for alt in [false,true]: recipe(n,p,i,alt)
	for x in [-.43,-.29]:
		a.shape("tube",p+Vector3(x,.09,.4),Vector3(.09,.07,.09),DARK,Vector3(PI/2,0,0))
	var lamp=Node3D.new()
	n.add_child(lamp)
	lamps.append(lamp)
	Craft.new(lamp).ball(p+Vector3(.44,.1,.39),Vector3(.08,.08,.04),"ff9d38",true)
	c.signpost(Plan.MACHINES[i][0],p.x,.58,p.z+.49,.115).reparent(n,false)
	if i==0:
		a.box(p+Vector3.UP*.58,Vector3(1.21,.85,.77),paint)
		a.box(p+Vector3(0,.57,.39),Vector3(1.08,.56,.03),DARK)
		for y in [.34,.58]:
			a.box(p+Vector3(0,y,.43),Vector3(.98,.022,.12),STEEL)

		a.box(p+Vector3(0,.89,.45),Vector3(1,.04,.06),GOLD)
	elif i in [1,5]:
		lids[i]=Detail.lid(n,p,i)
		for rot in [0.]:
			var q=p+Vector3(0,.21,-.31)+Vector3(0,0,.33).rotated(Vector3.LEFT,rot)
			a.box(q,Vector3(1,.08,.66),DARK,Vector3(-rot,0,0))
			for j in 14:
				a.box(q+Vector3(-.46+j*.07,.05,0).rotated(Vector3.LEFT,rot),Vector3(.019,.024,.62),STEEL,Vector3(-rot,0,0))
			if i==1:
				for j in 10: a.box(q+Vector3(0,.05,-.3+j*.066).rotated(Vector3.LEFT,rot),Vector3(.97,.022,.018),STEEL,Vector3(-rot,0,0))
	elif i==2:
		a.box(p+Vector3(0,.62,-.16),Vector3(1.04,.94,.41),STEEL)
		a.box(p+Vector3(0,.87,.15),Vector3(.99,.33,.36),paint)
		for x in [-.27,0,.27]:
			a.shape("tube",p+Vector3(x,.65,.23),Vector3(.094,.16,.094),DARK)
			a.ball(p+Vector3(x,.86,.35),Vector3(.11,.11,.11),"fff2d6")
	elif i==3:
		for x in [-.47,.47]: a.box(p+Vector3(x,.44,-.13),Vector3(.11,.54,.42),paint)
		for y in [.34,.55]: a.shape("tube",p+Vector3(0,y,-.09),Vector3(.2,.87,.2),STEEL,Vector3(0,0,PI/2))

	else:
		for x in [-.27,.27]:
			a.shape("tube",p+Vector3(x,.64,-.2),Vector3(.09,.95,.09),STEEL)
			a.ball(p+Vector3(x,1,0),Vector3(.4,.26,.62),paint)
			a.shape("tube",p+Vector3(x,.74,.12),Vector3(.03,.44,.03),STEEL)

	a.finish()

func recipe(n,p,i,alt):
	var product=Node3D.new()
	n.add_child(product)
	output.back().append(product)
	var b=Craft.new(product,true)
	if i==0:
		for y in [.34,.58]:
			for x in [-.3,0,.3]:
				var loaf=p+Vector3(x,y+.075,.42)
				b.ball(loaf,Vector3(.26,.14,.11),"d59b49" if !alt else "c47c31")
				if alt:
					b.ball(loaf+Vector3(0,.052,.022),Vector3(.228,.055,.094),"ffcb57")
				for dx in [-.05,.05]: b.box(loaf+Vector3(dx,.022,.05),Vector3(.015,.068,.015),"ffe1a0",Vector3(0,0,-.32))
	elif i==1:
		for x in [-.235,.235]:
			b.box(p+Vector3(x,.304,.07),Vector3(.41,.056,.4),"673322" if alt else "b26224")
			for j in 7:
				b.box(p+Vector3(x-.18+.06*j,.34,.07),Vector3(.017,.018,.4),"a76138" if alt else "ecac4e")
				b.box(p+Vector3(x,.34,-.11+.06*j),Vector3(.4,.018,.017),"a76138" if alt else "ecac4e")
	elif i==2:
		for x in [-.27,0,.27]:
			b.shape("pot",p+Vector3(x,.29,.23),Vector3(.214,.2,.214),"f6d5aa",Vector3(PI,0,0))
			for j in 4: b.ball(p+Vector3(x,.394+.043*j,.23),Vector3(.18-j*.032,.082,.18-j*.032),"ab6944" if alt else "fff2d6")
	elif i==3:
		for x in [-.25,0,.25]:
			b.ball(p+Vector3(x,.253,.205),Vector3(.165,.118,.355),"f1ba67" if alt else "edce96")
			for z in [.12,.2,.28]:
				b.box(p+Vector3(x,.31,z),Vector3(.092,.014,.026),"ffdb65" if alt else "fff2d6",Vector3(0,-.45,0))
	elif i==4:
		for x in [-.27,.27]:
			b.ball(p+Vector3(x,.636,.12),Vector3(.21,.08,.21),"996647" if alt else "f6ddbc")
	else:
		for x in [-.23,.23]:
			for j in (5 if alt else 3):
				b.box(p+Vector3(x,.307+j*.038,.05),Vector3(.39,.038,.32),["dd994e","f6ca57","df9e59","f2be63","df9e59"][j])
			for j in 5: b.box(p+Vector3(x-.14+j*.07,.48 if alt else .404,.05),Vector3(.02,.012,.29),"9b5022")
	b.finish()

func refresh(s):
	right.visible=bool(s.level)
	shutter.visible=!s.level
	store.visible=s.projects[0]
	door.visible=!store.visible
	gallery.visible=s.projects[1]
	lift.visible=gallery.visible
	for i in units.size():
		units[i].visible=s.machines[i]
		var first=8+2*i
		var active=first if s.jobs[first]>0 else first+1
		var busy=s.jobs[active]>0
		lamps[i].visible=busy
		var count=s.stock[first]+s.stock[first+1]
		var shown=active-first if busy else int(s.stock[first]==0)
		for j in 2: output[i][j].visible=(busy or count>0) and shown==j
		var tray=output[i][shown]
		tray.position.z=0
		if lids.has(i): lids[i].rotation.x=-1.27
		var status="%d bereit"%count if count else "FREI"
		if busy:
			var progress=1.-s.jobs[active]/maxf(.01,s.lengths[active])
			status="%d %%   ·   %d s"%[int(progress*100),ceili(s.jobs[active])]
			if i==3: tray.position.z=-.09*(1.-progress)
			if lids.has(i):
				var close_amount=smoothstep(.0,.18,minf(progress,1.-progress))
				lids[i].rotation.x=lerpf(-1.27,-.28 if i==5 else -.08,close_amount)
		if indicators[i].text!=status: indicators[i].text=status
	for i in boxes.size(): boxes[i].visible=s.pantry[int(i/3)]>32+i%3*8

func blocked(p):
	if lift.visible and p.x>11 and p.x<12.2 and abs(p.y+2.87)<1.17: return true
	for i in 6:
		var d=(p-Plan.SITES[i]).abs()
		if units[i].visible and d.x<.9 and d.y<.68: return true
	return false

func in_store(p):
	if !store.visible: return false
	if p.y> -10.4: return abs(p.x-4.48)<.49
	return p.x>.36 and p.x<5.64 and p.y> -12.98
