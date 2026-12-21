extends RefCounted

const STAGES=[
	preload("res://laden/keramik/WC1.scn"),
	preload("res://laden/keramik/WC2.scn"),
	preload("res://laden/keramik/WC3.scn")
]

static func build(room,t):
	var n=STAGES[t-1].instantiate()
	room.add_child(n)
	n.position=Vector3(1.33,0,-1.36)
	if t==3:
		var a=preload("res://kern/crafts.gd").new(n,true)
		for d in [-1,1]:
			a.box(Vector3(.326*d,1.4,-.56),Vector3(.016,2.73,.024),"ffdb9c",Vector3.ZERO,true)
		a.box(Vector3(0,1.476,-.375),Vector3(1.15,.011,.029),"ffcf81",Vector3.ZERO,true)
		a.finish()
		var light=OmniLight3D.new()
		n.add_child(light)
		light.position=Vector3(0,.09,.08)
		light.light_color=Color("ffc583")
		light.light_energy=.14
		light.omni_range=.33
