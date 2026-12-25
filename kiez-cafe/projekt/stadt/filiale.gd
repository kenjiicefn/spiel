extends RefCounted
# Empty shop in the west until the branch opens. Both looks are Blender models,
# stadtrand.gd gives them the shared glass, wares and evening lamps.
const Kit=preload("res://stadt/bausatz.gd")
var vacant=Node3D.new()
var open=Node3D.new()
var models=[]

func place(city,foot,turn):
	for look in [vacant,open]:
		city.add_child(look)
		look.position=foot
		look.rotation.y=turn
		for k in [0,1,3,4]:
			var window=load("res://stadt/rand/Auslage%s.scn"%("Miete" if look==vacant else "Filiale")).instantiate()
			look.add_child(window)
			window.position=Vector3(-4.8+k*2.4,.24,.16)
			models.append(window)
		Kit.single(look,"Schrift_ZUVERMIETEN" if look==vacant else "Schrift_KIEZCAFEWESTEND",Vector3(0,3.13,.7))
	open.hide()

func step(s):
	var ready=s.get("branch",0)>0
	if open.visible==ready: return
	open.visible=ready
	vacant.visible=!ready
