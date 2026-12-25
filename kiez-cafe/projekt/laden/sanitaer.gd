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
		preload("res://laden/einbau.gd").put(n,"Wclicht")
		var light=OmniLight3D.new()
		n.add_child(light)
		light.position=Vector3(0,.09,.08)
		light.light_color=Color("ffc583")
		light.light_energy=.14
		light.omni_range=.33
