extends RefCounted
const ITEMS=[["Lesesessel · Petrol",68],["Messinglampe",39],["Kiez-Bibliothek",86],["Kuchenvitrine",112],["Olivenbaum",58],["Schallplattenbar",95],["Mosaikpodest",32]]
const WOOD="885132"
const BRASS="dbab63"
const TEAL="2c6862"
const INK="262629"
const BOOKS=["ab4936","dabd83","426560","bb753b","3a4659"]
static func make(id):
	var n=Node3D.new()
	var a=preload("res://crafts.gd").new(n,true)
	match id:
		7:
			for x in [-.24,.24]:
				for z in [-.22,.22]: a.box(Vector3(x,.13,z),Vector3(.058,.26,.058),WOOD)
				a.ball(Vector3(x,.47,0),Vector3(.15,.43,.65),TEAL)
			a.box(Vector3(0,.29,0),Vector3(.54,.18,.57),TEAL)
			a.ball(Vector3(0,.4,.03),Vector3(.54,.19,.59),"588c7c")
			a.ball(Vector3(0,.69,-.23),Vector3(.66,.8,.24),TEAL)
			for x in [-.12,.12]: a.ball(Vector3(x,.8,-.12),Vector3.ONE*.033,BRASS)
		8:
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
					var h=.21+.022*((i+j*3)%5)
					a.box(Vector3(-.263+j*.065,.08+i*.36+h*.5,0),Vector3(.061,h,.29),BOOKS[(j+i)%5])
		10:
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
			for i in 32:
				var p=Vector3(.21*sin(i*2.4),1.1+i*.019,.21*cos(i*2.4))
				a.ball(p,Vector3(.21,.32,.21),["638045","415935","8d9f54"][i%3])
		12:
			a.box(Vector3(0,.49,0),Vector3(.67,.98,.46),WOOD)
			for x in [-.16,.16]:
				for y in [.34,.72]:
					a.shape("tube",Vector3(x,y,.24),Vector3(.235,.035,.235),INK,Vector3(PI/2,0,0))
					a.ball(Vector3(x,y,.26),Vector3.ONE*.085,BRASS)
			a.shape("tube",Vector3(0,1,0),Vector3(.42,.04,.42),INK)
			a.shape("tube",Vector3(0,1.025,0),Vector3(.11,.02,.11),"c34035")
			a.box(Vector3(.19,1.057,0),Vector3(.024,.024,.33),BRASS,Vector3(0,-.39,0))
		13:
			for i in 8:
				for j in 8: a.box(Vector3((i-3.5)*.08,.32,(j-3.5)*.08),Vector3(.079,.64,.079),TEAL if (i+j)%2 else "ead9b5")
			a.box(Vector3(0,.66,0),Vector3(.69,.04,.69),BRASS)
	a.finish()
	return n
