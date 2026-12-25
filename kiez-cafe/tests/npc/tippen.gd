extends SceneTree
# The fingertip has to meet the visible glass at every tile and the cart,
# without stretching the modelled arm. Also checks the sleeve weights.
const Person=preload("res://npc/person.gd")

func _initialize(): run.call_deferred()

func check(ok,text):
	if ok: return
	push_error(text)
	print("FEHLER ",text)
	quit(1)

func seam(id):
	var actor=Person.new()
	actor.build(id,id)
	var a=actor.get_child(0).mesh.surface_get_arrays(0)
	var v=a[Mesh.ARRAY_VERTEX]
	var uv=a[Mesh.ARRAY_TEX_UV]
	var index=a[Mesh.ARRAY_INDEX]
	for t in range(0,index.size(),3):
		if v[index[t]].y>1.05: continue
		var arms=0
		for k in 3: arms+=int(uv[index[t+k]].y<.5)
		if arms in [1,2]:
			actor.free()
			return false
	actor.free()
	return true

func run():
	for id in 19: check(seam(id),"Jackensaum von %s hängt am Arm"%Person.CAST[id])
	var g=load("res://game.tscn").instantiate()
	root.add_child(g)
	g.set_process(false)
	g.Service.admin(g)
	var s=g.state
	var Timing=g.Lounge.Timing
	for pair in [[0,1],[2,3],[4,5],[6,7]]:
		var actor=Person.new()
		actor.build(pair[1],pair[1])
		var twin=Person.new()
		twin.build(pair[0],pair[0])
		for guest in [actor,twin]:
			g.add_child(guest)
			var station=g.Lounge.stations(s)[0]
			var spot=g.Lounge.customer(station)
			guest.position=Vector3(spot.x,0,spot.y)
			guest.rotation.y=PI+station[2]*PI/2.
			for product in [0,2,12,3]:
				for phase in Timing.TAPS:
					var age=(phase+.5)*Timing.STEP
					guest.point_at_kiosk(station,product,age)
					var tip=guest.to_global(guest.fingertip())
					var goal=guest.kiosk_target(station,product,age)
					check(tip.distance_to(goal)<.012,"Finger %.3f m neben dem Display (Figur %d, Produkt %d, Schritt %d)"%[tip.distance_to(goal),pair[0],product,phase])
					check(guest.arm_stretch()<1.13,"Arm %.2f-fach gestreckt (Produkt %d, Schritt %d)"%[guest.arm_stretch(),product,phase])
			guest.queue_free()
	print("TIPPEN OK")
	quit()
