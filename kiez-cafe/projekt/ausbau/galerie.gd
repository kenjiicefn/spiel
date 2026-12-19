extends RefCounted

const DARK="183333"
const GOLD="d9b685"
const WOOD="925738"
const INLAY="ebd4a3"
const GLASS=preload("res://produkte/manufaktur.gd")
const CRAFT=preload("res://kern/crafts.gd")

static func decorate(gallery,a):
	# A continuous view to the street, with separate panes and opening lights.
	for i in 9:
		var x=-5.+2.*i
		GLASS.glass(gallery,Vector3(x,1.9,5.953),Vector3(1.91,2.64,.012))
		for edge in [-.928,.928]:
			a.box(Vector3(x+edge,1.91,5.863),Vector3(.048,2.68,.125),DARK)
			a.box(Vector3(x+edge,1.91,5.793),Vector3(.014,2.64,.016),GOLD)
		for y in [.595,2.785,3.255]:
			a.box(Vector3(x,y,5.87),Vector3(1.91,.067,.135),DARK)
		a.box(Vector3(x,.582,5.79),Vector3(1.994,.091,.384),WOOD)
		a.box(Vector3(x,.571,5.591),Vector3(1.98,.017,.024),GOLD)
		for k in [-.45,0.,.45]: a.box(Vector3(x+k,3.016,5.891),Vector3(.022,.419,.038),GOLD)
		a.box(Vector3(x+.865,1.53,5.77),Vector3(.076,.191,.047),DARK)
		a.rod(Vector3(x+.865,1.55,5.74),Vector3(x+.715,1.55,5.74),.03,GOLD)
		if i%2==0:
			var p=Vector3(x-.62,.64,5.747)
			a.shape("pot",p+Vector3.UP*.096,Vector3(.226,.2,.226),"b25839",Vector3(PI,0,0))
			a.shape("tube",p+Vector3.UP*.201,Vector3(.247,.034,.247),"de905f")
			for j in 11:
				var yaw=TAU*j/11.
				var d=Vector3(sin(yaw),0,cos(yaw))
				a.shape("ball",p+Vector3.UP*(.309+.032*(j%3))+d*.087,Vector3(.068,.325,.025),["447351","285348","7c994a"][j%3],Vector3(.47+j%3*.25,yaw,0))
	for x in [-5.64,-2.,2.,6.,10.,11.62]:
		for i in 7:
			a.shape("tube",Vector3(x+.043*(i-3),1.96,5.699+.036*(i%2)),Vector3(.084,3.31,.119),"9b4936" if i%2 else "b55c40")
		a.box(Vector3(x,1.44,5.61),Vector3(.339,.058,.081),GOLD)
	for z in [-4.6,-.41,5.27]:
		a.box(Vector3(3,3.585,z),Vector3(17.79,.188,.19),WOOD)
		a.box(Vector3(3,3.485,z),Vector3(17.74,.019,.082),"ffdc98",Vector3.ZERO,true)
	for x in [-5.73,11.74]:
		for z in [-1.,1.4,3.8]:
			var p=Vector3(x,2.08,z)
			a.box(p,Vector3(.19,1.02,.16),DARK)
			for side in [-1,1]:
				a.shape("tube",p+Vector3.UP*.42*side,Vector3(.214,.1,.214),GOLD)
			a.shape("tube",p,Vector3(.193,.773,.193),"ffcc81",Vector3.ZERO,true)
	for x in [-2.84,3.]:
		var z=-2.24
		a.box(Vector3(x,.006,z),Vector3(4.63,.009,3.96),"843d32" if x<0 else "204d4a")
		for side in [-1,1]:
			for d in [0.,.091]:
				a.box(Vector3(x+side*(2.18-d),.012,z),Vector3(.022,.004,3.7-d*2),INLAY)
				a.box(Vector3(x,.012,z+side*(1.85-d)),Vector3(4.38-d*2,.004,.022),INLAY)
			for k in 18:
				a.box(Vector3(x-1.955+.23*k,.014,z+side*1.6),Vector3(.119,.004,.119),"c08e5a",Vector3(0,PI/4,0))

static func doorway(city,stairs):
	# A glass door fixed at 90 degrees, along the rear wall of the landing.
	for floor_id in 2:
		var leaf=Node3D.new()
		leaf.name="OffeneGlastuer%d"%floor_id
		stairs.add_child(leaf)
		leaf.position=Vector3(12,4.6*floor_id,-3.58)
		var a=CRAFT.new(leaf,true)
		GLASS.glass(leaf,Vector3(.707,1.3,0),Vector3(1.29,2.39,.018))
		for x in [.043,1.371]:
			a.box(Vector3(x,1.3,0),Vector3(.086,2.6,.089),DARK)
			a.box(Vector3(x,1.3,.047),Vector3(.013,2.54,.009),GOLD)
		for y in [.073,.52,2.07,2.537]:
			a.box(Vector3(.707,y,0),Vector3(1.4,.1,.082),DARK)
		for y in [.25,1.33,2.36]:
			a.shape("tube",Vector3(.02,y,.053),Vector3(.059,.174,.059),GOLD)
		for sign_z in [-1,1]:
			for y in [.886,1.41]:
				a.rod(Vector3(1.36,y,0),Vector3(1.36,y,.132*sign_z),.034,GOLD)
			a.rod(Vector3(1.36,.865,.132*sign_z),Vector3(1.36,1.435,.132*sign_z),.045,GOLD)
		a.box(Vector3(.706,1.61,.043),Vector3(.984,.28,.05),"24534a")
		city.signpost("G A L E R I E" if floor_id else "K I E Z",.706,1.61,.074,.112).reparent(leaf,false)
		a.finish()
	var way=CRAFT.new(stairs,true)
	way.box(Vector3(14.19,6.21,-3.695),Vector3(1.3,.5,.065),DARK)
	city.signpost("←   GALERIE",14.19,6.21,-3.65,.161).reparent(stairs,false)
	for i in 3:
		for side in [-1,1]:
			way.box(Vector3(13.45+.32*i,4.609,-2.87+side*.109),Vector3(.063,.008,.288),GOLD,Vector3(0,side*.66,0))
	way.finish()
