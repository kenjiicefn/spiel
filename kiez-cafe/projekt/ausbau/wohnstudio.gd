extends RefCounted
const ITEMS=[["Lesesessel · Petrol",68],["Messinglampe",39],["Kiez-Bibliothek",86],["Kuchenvitrine",112],["Olivenbaum",58],["Schallplattenbar",95],["Mosaikpodest",32],["Touch-Bestellterminal",2400],["Samtsofa · Petrol",185],["Ecksofa · Terrakotta",365],["Lounge-Couchtisch",89],["Polsterhocker",59],["Vertäfelte Trennwand",95],["Sprossenfenster",115],["Offener Durchgang",85],["Thekenmodul",145],["Schirmlampe",65],["Farn im Terrakottatopf",48],["Bogenleuchte",89]]
const WOOD="885132"
const BRASS="dbab63"
const TEAL="2c6862"
const INK="262629"
const BOOKS=["ab4936","dabd83","426560","bb753b","3a4659"]
static func make(id):
	if id>=14 and id<19: return preload("res://spielsystem/lounge.gd").make(id)
	var n=Node3D.new()
	var a=preload("res://kern/crafts.gd").new(n,true)
	var m=preload("res://produkte/barista.gd").new(n)
	if id>=19:
		preload("res://ausbau/module.gd").build(n,a,m,id)
		a.finish()
		return n
	a.shade(0,0,.98,.89,.006)
	match id:
		7:
			m.casing(Vector3(0,.387,.025),Vector3(.456,.138,.55),.066,"588c7c",0)
			for side in [-1,1]:
				for z in [-.22,.22]:
					a.shape("tube",Vector3(.24*side,.043,z),Vector3(.083,.068,.083),BRASS)
				for k in 6:
					a.ball(Vector3(.24*side,.367+.042*k,.302-.009*abs(k-3)),Vector3.ONE*.016,BRASS)
			for x in [-.24,.24]:
				for z in [-.22,.22]: a.box(Vector3(x,.13,z),Vector3(.058,.26,.058),WOOD)
				a.ball(Vector3(x,.47,0),Vector3(.15,.43,.65),TEAL)
			a.box(Vector3(0,.29,0),Vector3(.54,.18,.57),TEAL)
			a.ball(Vector3(0,.4,.03),Vector3(.54,.19,.59),"588c7c")
			a.ball(Vector3(0,.69,-.23),Vector3(.66,.8,.24),TEAL)
			for x in [-.12,.12]: a.ball(Vector3(x,.8,-.12),Vector3.ONE*.033,BRASS)
		8:
			m.turn(Vector3.ZERO,[[0,0],[219,0],[232,19],[229,47],[178,82],[63,88],[35,123],[0,123]],BRASS,.71)
			var bulb=OmniLight3D.new()
			bulb.position.y=1.41
			bulb.light_color=Color("ffcf8a")
			bulb.light_energy=.57
			bulb.omni_range=2.3
			n.add_child(bulb)
			for k in 28:
				var radial=Vector3(sin(k*TAU/28),0,cos(k*TAU/28))
				a.rod(Vector3.UP*1.48+radial*.291,Vector3.UP*1.9+radial*.186,.009,BRASS)
			a.rod(Vector3(.098,1.31,0),Vector3(.098,1.61,0),.005,BRASS)
			a.ball(Vector3(.098,1.31,0),Vector3.ONE*.026,BRASS)
			a.shape("tube",Vector3(0,.04,0),Vector3(.45,.08,.45),INK)
			a.shape("tube",Vector3(0,.85,0),Vector3(.04,1.7,.04),BRASS)
			a.shape("pot",Vector3(0,1.69,0),Vector3(.58,.42,.58),"f5d399",Vector3.ZERO,true)
			a.ball(Vector3(0,1.93,0),Vector3.ONE*.085,BRASS)
		9:
			for x in [-.32,.32]: a.box(Vector3(x,.94,0),Vector3(.04,1.88,.37),WOOD)
			for i in 6:
				a.box(Vector3(0,.06+i*.36,0),Vector3(.64,.04,.37),WOOD)
				if i==5: break
				for j in 9:
					for band in [.128,.145,.245]:
						a.box(Vector3(-.263+j*.065,i*.36+band,.147),Vector3(.049,.006,.005),BRASS)
					var h=.21+.022*((i+j*3)%5)
					a.box(Vector3(-.263+j*.065,.08+i*.36+h*.5,0),Vector3(.061,h,.29),BOOKS[(j+i)%5])
		10:
			var detail=preload("res://produkte/manufaktur.gd")
			detail.glass(n,Vector3(0,1.11,.25),Vector3(.6,.58,.007))
			for side in [-1,1]:
				detail.glass(n,Vector3(.302*side,1.11,0),Vector3(.007,.58,.5))
			for k in 15:
				a.box(Vector3((k-7)*.04,.4,.282),Vector3(.027,.73,.021),"285249")
			for y in [.042,.771,1.405]:
				a.box(Vector3(0,y,.287),Vector3(.65,.023,.019),BRASS)
			a.box(Vector3(0,1.38,.208),Vector3(.55,.012,.02),"fff2d6",Vector3.ZERO,true)
			a.box(Vector3(0,.4,0),Vector3(.64,.8,.55),TEAL)
			for x in [-.3,.3]:
				for z in [-.25,.25]: a.box(Vector3(x,1.1,z),Vector3(.026,.64,.026),BRASS)
			for j in 3:
				var p=Vector3(0,.81+.3*j,0)
				a.box(p,Vector3(.65,.032,.56),BRASS)
				if j==2: break
				for k in 3:
					a.shape("tube",p+Vector3.UP*(.048+.059*k),Vector3(.4,.062,.4),"f9dab3" if k==1 else ["733c2a","d3856e"][j])
				for x in [-.12,0,.12]: a.ball(p+Vector3(x,.225,0),Vector3.ONE*.06,"b23931")
		11:
			a.shape("pot",Vector3(0,.21,0),Vector3(.45,.42,.45),"bc6946")
			a.shape("tube",Vector3(0,.84,0),Vector3(.07,1,.07),WOOD)
			a.meshes.leaf=preload("res://laden/interior.gd").foliage()
			m.turn(Vector3.UP*.39,[[0,0],[153,0],[162,18],[158,38],[139,39],[138,15],[0,15]],BRASS,.39)
			for i in 32:
				var p=Vector3(.21*sin(i*2.4),1.1+i*.019,.21*cos(i*2.4))
				a.rod(Vector3(0,.71+i*.015,0),p,.015,WOOD)
				for k in 6:
					var v=Vector3(.073*sin(k*2.4+i),.041*k-.09,.073*cos(k*2.4+i))
					a.shape("leaf",p+v,Vector3(.079,.176,.09),["638045","415935","8d9f54"][(i+k)%3],Vector3(.64+k*.14,i+k,0))
				if i%3==0: a.ball(p-Vector3.UP*.08,Vector3(.036,.054,.036),"394425")
		12:
			for x in [-.16,.16]:
				for y in [.34,.72]:
					m.turn(Vector3(x,y,.255),[[93,0],[99,12],[113,15],[126,7],[126,0]],BRASS,.55,Vector3(PI/2,0,0))
			for k in 4:
				a.shape("tube",Vector3(-.225+.15*k,.111,.24),Vector3(.052,.058,.052),BRASS,Vector3(PI/2,0,0))
			for k in 6:
				var r=81+k*21
				m.turn(Vector3.UP*1.021,[[r,0],[r+2,0],[r+2,2],[r,2]],"484345",.33)
			a.box(Vector3(0,.49,0),Vector3(.67,.98,.46),WOOD)
			for x in [-.16,.16]:
				for y in [.34,.72]:
					a.shape("tube",Vector3(x,y,.24),Vector3(.235,.035,.235),INK,Vector3(PI/2,0,0))
					a.ball(Vector3(x,y,.26),Vector3.ONE*.085,BRASS)
			a.shape("tube",Vector3(0,1,0),Vector3(.42,.04,.42),INK)
			a.shape("tube",Vector3(0,1.025,0),Vector3(.11,.02,.11),"c34035")
			a.box(Vector3(.19,1.057,0),Vector3(.024,.024,.33),BRASS,Vector3(0,-.39,0))
		13:
			for y in [.048,.295,.59]:
				for side in [-1,1]:
					a.box(Vector3(.32*side,y,0),Vector3(.009,.013,.644),BRASS)
					a.box(Vector3(0,y,.32*side),Vector3(.644,.013,.009),BRASS)
			for i in 8:
				for j in 8: a.box(Vector3((i-3.5)*.08,.32,(j-3.5)*.08),Vector3(.079,.64,.079),TEAL if (i+j)%2 else "ead9b5")
			a.box(Vector3(0,.66,0),Vector3(.69,.04,.69),BRASS)
	a.finish()
	return n
