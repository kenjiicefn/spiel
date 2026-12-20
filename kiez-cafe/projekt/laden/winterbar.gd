extends RefCounted
const Craft=preload("res://kern/crafts.gd")
const Glass=preload("res://produkte/manufaktur.gd")
const DARK="183333"
const GOLD="dbab63"
const MILK="fff0ce"
var old=Node3D.new()
var bar=Node3D.new()
var units=[]

func build(city):
	city.add_child(old)
	city.add_child(bar)
	var first=city.get_child_count()
	var street=city.g
	city.g=Craft.new(old,true)
	preload("res://laden/lager.gd").rack(city,.65)
	city.g.finish()
	city.g=street
	for node in city.get_children().slice(first): node.reparent(old,false)
	bar.position=Vector3(.65,0,-7.54)
	bar.rotation.y=PI/2
	var g=Craft.new(bar,true)
	g.box(Vector3(.45,.49,0),Vector3(2.42,.97,.708),DARK)
	g.box(Vector3(.45,.995,0),Vector3(2.47,.077,.775),"d1b78c")
	for i in 3:
		var x=-.35+.8*i
		g.box(Vector3(x,.53,.371),Vector3(.746,.8,.046),"336258")
		g.box(Vector3(x,.824,.41),Vector3(.32,.021,.036),GOLD)
	g.finish()
	for i in 4:
		var n=Node3D.new()
		bar.add_child(n)
		units.append(n)
		n.position=Vector3(-1.22 if i==0 else -.35+.8*(i-1),0 if i==0 else 1.034,0)
		g=Craft.new(n,true)
		match i:
			0:
				g.box(Vector3(0,1.14,-.314),Vector3(.91,2.24,.087),DARK)
				for side in [-1,1]:
					g.box(Vector3(side*.421,1.14,0),Vector3(.067,2.24,.718),"b4c1be")
					g.box(Vector3(side*.368,1.14,.28),Vector3(.022,1.81,.022),"fffaff",Vector3.ZERO,true)
				for y in [.146,2.142]: g.box(Vector3(0,y,0),Vector3(.88,.249,.71),DARK)
				for j in 4:
					var y=.291+.435*j
					g.box(Vector3(0,y,0),Vector3(.81,.036,.641),"b4c1be")
					for k in 4:
						var p=Vector3((k-1.5)*.177,y+.024,.116)
						g.shape("tube",p+Vector3.UP*.135,Vector3(.142,.27,.142),MILK)
						g.shape("pot",p+Vector3.UP*.287,Vector3(.142,.068,.142),MILK)
						g.shape("tube",p+Vector3.UP*.182,Vector3(.144,.115,.144),["315265","336258","963e4d","336258"][j])
						g.shape("tube",p+Vector3.UP*.333,Vector3(.09,.036,.09),GOLD)
				Glass.glass(n,Vector3(0,1.148,.35),Vector3(.792,1.77,.018))
				g.rod(Vector3(.32,.76,.408),Vector3(.32,1.49,.408),.039,GOLD)
				var label=city.signpost("KÜHLUNG    /    4 °C",0,2.135,.36,.069)
				label.reparent(n,false)
			1,3:
				var paint="336258" if i==1 else "963e4d"
				g.box(Vector3(0,.353,-.142),Vector3(.66,.698,.288),paint)
				g.box(Vector3(0,.646,0),Vector3(.689,.182,.593),paint)
				g.box(Vector3(0,.054,0),Vector3(.658,.097,.593),DARK)
				for j in 12: g.box(Vector3((j-5.5)*.048,.108,.142),Vector3(.026,.01,.238),"b4c1be")
				g.shape("tube",Vector3(0,.496,.151),Vector3(.13,.129,.13),"b4c1be")
				g.shape("tube",Vector3(0,.788,-.063),Vector3(.32,.18,.32),"7c9a4a" if i==1 else "66402c")
				g.shape("tube",Vector3(0,.887,-.063),Vector3(.337,.029,.337),DARK)
				g.shape("tube",Vector3(0,.208,.153),Vector3(.171,.19,.171),MILK)
				g.shape("tube",Vector3(0,.306,.153),Vector3(.151,.007,.151),"7c9a4a" if i==1 else "885432")
				for k in [-1,0,1]: g.ball(Vector3(.153*k,.642,.303),Vector3(.062,.062,.025),GOLD,true)
			2:
				for y in [.04,.37,.693]:
					g.box(Vector3(0,y,0),Vector3(.746,.055,.616),DARK)
					g.box(Vector3(0,y-.029,.28),Vector3(.694,.017,.024),"ffe8c8",Vector3.ZERO,true)
				for side in [-1,1]: g.box(Vector3(.35*side,.35,.27),Vector3(.031,.677,.032),GOLD)
				Glass.glass(n,Vector3(0,.352,.297),Vector3(.707,.65,.012))
				for j in 2:
					for k in 2:
						var p=Vector3(k*.324-.162,.076+.33*j,.05)
						g.shape("tube",p+Vector3.UP*.078,Vector3(.28,.155,.28),"9a5131")
						g.shape("tube",p+Vector3.UP*.153,Vector3(.284,.041,.284),MILK)
						for l in 8:
							g.ball(p+Vector3(.09*sin(l*PI/4),.192,.09*cos(l*PI/4)),Vector3.ONE*.041,"aa2941" if j else "58311f")
		g.finish()

func refresh(s):
	var fit=s.get("winter",{}).get("fit",0)
	old.visible=!(fit&1)
	bar.visible=!old.visible
	for j in units.size(): units[j].visible=bool(fit&(1<<j))
