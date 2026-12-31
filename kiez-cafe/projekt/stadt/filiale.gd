extends RefCounted
# Empty shop until somebody moves in: the branch in the west, the rival in the
# east. Both looks are Blender models, stadtrand.gd gives them the shared glass,
# wares and evening lamps.
const Kit=preload("res://stadt/bausatz.gd")
var window="Filiale"
var title="KIEZCAFEWESTEND"
var vacant=Node3D.new()
var open=Node3D.new()
var models=[]

func place(city,foot,turn):
	for look in [vacant,open]:
		city.add_child(look)
		look.position=foot
		look.rotation.y=turn
		for k in [0,1,3,4]:
			var pane=load("res://stadt/rand/Auslage%s.scn"%("Miete" if look==vacant else window)).instantiate()
			look.add_child(pane)
			pane.position=Vector3(-4.8+k*2.4,.24,.16)
			models.append(pane)
		Kit.single(look,"Schrift_"+("ZUVERMIETEN" if look==vacant else title),Vector3(0,3.13,.7))
	open.hide()

func step(ready):
	if open.visible==ready: return
	open.visible=ready
	vacant.visible=!ready
