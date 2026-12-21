extends RefCounted

const Craft=preload("res://kern/crafts.gd")
const GREEN="193d36"
const OAK="935c39"
const BRASS="dbab62"
const LEVEL=4.12
const TILL=Vector2(325.2,-28.15)
const SHELVES=[20.2,22.72,25.24,27.76]

static func build(shop):
	var a=Craft.new(shop,true)
	# Separate entrance beside the market. The upper landing joins the rear aisle.
	var stair=17.09
	a.box(Vector3(stair,-.03,-19.94),Vector3(1.81,.06,1.64),OAK)
	a.box(Vector3(stair,2.,-29.87),Vector3(1.87,4.2,.15),GREEN)
	for j in 24:
		var h=(j+1)*LEVEL/24.
		var z=-20.42-(j+.5)*7.28/24.
		a.box(Vector3(stair,h-.106,z),Vector3(1.8,.212,.311),OAK)
		a.box(Vector3(stair,h,z+.136),Vector3(1.79,.018,.026),BRASS)
		if j%3==0:
			for side in [-1,1]:
				var foot=Vector3(stair+side*.824,h,z)
				a.rod(foot,foot+Vector3.UP*.97,.036,GREEN)
	for x in [16.27,17.91]:
		a.rod(Vector3(x,1.05,-20.4),Vector3(x,5.17,-27.69),.065,BRASS)
	a.box(Vector3(stair,4.02,-28.82),Vector3(1.91,.2,2.25),OAK)
	a.box(Vector3(stair,3.55,-20.),Vector3(1.85,.94,.18),GREEN)
	shop.label("1. OG   ↑\nFEINKOST",Vector3(stair,3.55,-19.89),.174,0.)
	a.box(Vector3(23.,7.82,-25.),Vector3(14.1,.22,10.03),GREEN)
	a.box(Vector3(23.,5.94,-29.89),Vector3(14.,3.72,.17),"c4b498")
	a.box(Vector3(29.94,5.94,-25.),Vector3(.14,3.72,10.),"c4b498")
	a.box(Vector3(18.,5.94,-23.9),Vector3(.14,3.72,7.8),GREEN)
	for k in 6:
		shop.city.glass(19.+k*2,5.92,-20.,2.,3.72,.02)
		a.box(Vector3(18.+k*2,5.91,-20.),Vector3(.078,3.71,.12),GREEN)
	a.box(Vector3(24.,7.34,-19.91),Vector3(12.1,.77,.24),GREEN)
	shop.label("D E P O T     /     FEINKOST    +    BARISTA",Vector3(24.,7.34,-19.77),.31,0.)
	for k in 4:
		var x=SHELVES[k]
		var p=Vector3(x,LEVEL,-21.22)
		var tone=["aa5d30","235465","245446","983c49"][k]
		a.box(p+Vector3(0,1.22,.313),Vector3(2.26,2.44,.067),tone)
		for edge in [-1,1]:
			a.box(p+Vector3(edge*1.135,1.22,0),Vector3(.079,2.44,.78),OAK)
			a.rod(p+Vector3(edge*1.09,.12,-.402),p+Vector3(edge*1.09,2.27,-.402),.023,BRASS)
		var scene=load("res://stadt/markt/ware%d.scn"%(4+k)).instantiate()
		var display=MultiMeshInstance3D.new()
		display.multimesh=MultiMesh.new()
		display.multimesh.transform_format=MultiMesh.TRANSFORM_3D
		var model=scene.find_children("*","MeshInstance3D",true,false)[0]
		display.multimesh.mesh=model.mesh
		var pivot=scene.transform*model.transform
		scene.free()
		display.multimesh.instance_count=32
		var alternate
		if k==3:
			var fruit=preload("res://stadt/markt/ware7b.scn").instantiate()
			var tray=fruit.find_children("*","MeshInstance3D",true,false)[0]
			alternate=MultiMeshInstance3D.new()
			alternate.multimesh=MultiMesh.new()
			alternate.multimesh.transform_format=MultiMesh.TRANSFORM_3D
			alternate.multimesh.mesh=tray.mesh
			alternate.multimesh.instance_count=16
			display.multimesh.instance_count=16
			alternate.visibility_range_end=23.
			alternate.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			shop.add_child(alternate)
			fruit.free()
		for j in 4:
			var y=.179+j*.469
			a.box(p+Vector3(0,y,-.021),Vector3(2.24,.07,.718),OAK)
			a.box(p+Vector3(0,y-.012,-.384),Vector3(2.23,.019,.017),BRASS)
			a.box(p+Vector3(0,y+.397,-.282),Vector3(2.13,.027,.039),"ffefd5",Vector3.ZERO,true)
			for i in 8:
				var pos=p+Vector3((i-3.5)*.258,y+.035,-.146+.027*sin(j+i))
				var group=alternate if k==3 and (i+j)%2 else display
				var index=j*4+(i>>1) if k==3 else j*8+i
				group.multimesh.set_instance_transform(index,Transform3D(Basis(Vector3.UP,PI+.05*sin(i+j)),pos)*pivot)
		display.visibility_range_end=23.
		display.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		shop.add_child(display)
		a.box(p+Vector3(0,2.193,0),Vector3(2.29,.49,.79),tone)
		shop.label(shop.title(104+k)+"\n%d €"%shop.cost(104+k),p+Vector3(0,2.193,-.408),.119)
		shop.obstacles.append(Rect2(x+300-1.355,-21.84,2.71,1.78))
		shop.displays.append([Vector2(x+300,-21.22),104+k,2])
	# Contrasting beech planks and a brass border separate the floor from the stair.
	for j in 40:
		a.box(Vector3(18.14+j*.296,4.114,-25.),Vector3(.293,.012,9.78),["956a48","916348","916444","a87953"][j%4])
	for z in [-22.12,-27.14]:
		a.box(Vector3(24.,4.123,z),Vector3(10.72,.006,.029),BRASS)
	for x in [18.64,29.36]:
		a.box(Vector3(x,4.123,-24.63),Vector3(.029,.006,5.02),BRASS)
	for edge in [-1,1]:
		var x=24.+edge*5.835
		for j in 24:
			a.box(Vector3(x,5.68,-22.33-j*.267),Vector3(.064,3.12,.149),OAK)
		for y in [4.23,5.33,7.19]:
			a.box(Vector3(x-.054*edge,y,-25.39),Vector3(.048,.046,6.35),BRASS)
		a.box(Vector3(x-.064*edge,6.12,-25.35),Vector3(.073,.86,3.53),GREEN)
		shop.label("KIEZ    /    FEINKOST",Vector3(x-.11*edge,6.12,-25.35),.215,-edge*PI/2)
	for z in [-22.4,-25.,-27.7]:
		for x in [20.,24.,28.]:
			a.box(Vector3(x,7.52,z),Vector3(3.21,.097,.18),GREEN)
			a.box(Vector3(x,7.46,z),Vector3(3.08,.03,.164),"fff1ce",Vector3.ZERO,true)
	for x in [20.,27.]:
		var lamp=OmniLight3D.new()
		lamp.position=Vector3(x,7.15,-24.55)
		lamp.omni_range=7.
		lamp.light_energy=.94
		lamp.light_color=Color("ffefdb")
		shop.add_child(lamp)
	var desk=Vector3(TILL.x-300,LEVEL,TILL.y)
	if shop.Studio.ITEMS.size()>=24:
		var till=shop.Studio.make(30)
		shop.add_child(till)
		till.position=desk
	shop.obstacles.append(Rect2(TILL-Vector2(1.09,1.29),Vector2(2.18,2.01)))
	var clerk=preload("res://npc/person.gd").new()
	shop.add_child(clerk)
	clerk.build(5)
	clerk.position=desk+Vector3(0,0,-.846)
	shop.cashiers.append(clerk)
	for j in 58:
		a.box(Vector3(18.47+j*.193,5.64,-29.73),Vector3(.128,3.02,.1),OAK)
	a.box(Vector3(25.2,6.53,-29.61),Vector3(4.14,.6,.176),GREEN)
	shop.label("KASSE  /  BEIDE ETAGEN",Vector3(25.2,6.53,-29.51),.216,0.)
	shop.label("↓  AUSGANG",Vector3(18.14,6.23,-27.18),.164,PI/2.)
	a.finish()
