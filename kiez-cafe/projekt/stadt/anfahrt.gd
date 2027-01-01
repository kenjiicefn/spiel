extends Node3D
const Kit=preload("res://stadt/bausatz.gd")
const GREEN="154740"
const GOLD="f2b64d"
const WHITE="f8edd6"
const SPOTS=[-3.1,3.1,-13.6,-19.]
var parts=[]
var vehicles=[]
var indicators=[]
var bus=Node3D.new()
var vacancy=[]
var panels=[]
var step_board=Node3D.new()
var wheels=[]
var blink=Node3D.new()
var riders=[]
var travel=0.
var previous=-1.
var sound=AudioStreamPlayer3D.new()

static func label(n,text,p,size):
	var l=Label3D.new()
	l.double_sided=false
	n.add_child(l)
	l.font=preload("res://fonts/nunito.ttf")
	l.font_size=64
	l.pixel_size=size/64.
	l.text=text
	l.position=p
	l.outline_size=0
	l.modulate=Color(WHITE)
	return l

static func furniture(k):
	var n=Node3D.new()
	if k in [0,3]: Kit.single(n,"Parkbucht")
	elif k==1: Kit.single(n,"Radstaender")
	elif k==2:
		for side in [-1,1]:
			var bed=preload("res://stadt/rand/Hochbeet.scn").instantiate()
			n.add_child(bed)
			bed.position=Vector3(side*1.57,0,0)
			if side>0: bed.rotation.y=PI
		Kit.single(n,"Beetlampe")
	else:
		n.add_child(preload("res://stadt/markt/Busbank.scn").instantiate())
		Kit.single(n,"Haltestelle")
		var timetable=label(n,"14  KIEZ CAFÉ",Vector3(-1.69,1.56,.056),.067)
		timetable.name="Fahrplan"
		timetable.modulate=Color(GREEN)
		if k>=5:
			n.add_child(preload("res://stadt/markt/Wartehaus.scn").instantiate())
			Kit.single(n,"Wartelicht")
			glazing(n,"GlasWarte",Vector3(0,1.32,-.37))
	return n

static func glazing(parent,kind,at=Vector3.ZERO,tone=Color(.62,.8,.84,.1)):
	var pane=MeshInstance3D.new()
	pane.mesh=Kit.mesh(kind)
	pane.material_override=Kit.clear(tone,.17)
	pane.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(pane)
	pane.position=at

func accessible_bay(n):
	Kit.single(n,"Rollstuhlplatz")

func build(city):
	city.add_child(self)
	for i in 4:
		var n=furniture(0)
		if i==3: accessible_bay(n)
		add_child(n)
		n.position=Vector3(SPOTS[i],-.052,11.02)
		parts.append(n)
		var board=label(n,"FREI",Vector3(-2.31,1.54,-1.31),.094)
		board.rotation.y=PI
		board.position.z=-1.42
		vacancy.append(board)
		# Someone else drives, the guest rides on the kerb side and gets out there.
		var car=load("res://stadt/fahrzeuge/park%d.scn"%[3,1,5,2][i]).instantiate()
		add_child(car)
		preload("res://kern/sicht.gd").silhouette(car)
		preload("res://kern/crafts.gd").new(car).shade(0,0,6.6,3.8,-.055)
		car.scale=Vector3.ONE*.92
		vehicles.append(car)
		var turn=Node3D.new()
		car.add_child(turn)
		Kit.single(turn,"Autoblinker")
		indicators.append(turn)
	for i in range(1,7):
		if i==3: continue
		var n=furniture(i)
		add_child(n)
		n.position=Vector3(-15.9 if i==1 else (-23. if i==2 else 8.44),0,9.12)
		parts.append(n)
	build_bus()

func cabin():
	# A raised floor hides the wheel arches. Leave the front door and aisle clear.
	for side in [-1,1]:
		for row in 7:
			if side<0 and row==1: continue
			var x=-3.37+row*1.12
			var base=Vector3(x,1.23,side*.637)
			if (side==1 and row in [0,3,5]) or (side==-1 and row in [2,6]):
				var rider=preload("res://npc/person.gd").new()
				bus.add_child(rider)
				rider.build(18 if row==0 else row+3)
				rider.scale=Vector3.ONE*.85
				rider.rotation.y=-PI/2
				rider.position=base
				rider.sit(1.)
				if row==0:
					rider.pose_hand(Vector4(.21,1.17,.47,1.))

func build_bus():
	add_child(bus)
	cabin()
	Kit.single(bus,"Businnen")
	Kit.single(bus,"Busteile")
	glazing(bus,"GlasBus",Vector3.ZERO,Color(.13,.31,.37,.24))
	bus.add_child(preload("res://stadt/markt/Linienbus.scn").instantiate())
	for side in [-1,1]:
		var door=Node3D.new()
		bus.add_child(door)
		panels.append(door)
		door.add_child(preload("res://stadt/markt/Bustuer.scn").instantiate())
		var wheel=Kit.single(bus,"Busrad",Vector3.ZERO)
		wheel.position.x=side*2.86
		wheel.scale=Vector3(1.23,1.23,1.14)
		wheel.position.y=.396
		wheels.append(wheel)
	bus.add_child(step_board)
	step_board.add_child(preload("res://stadt/markt/Tritt.scn").instantiate())
	# Front mask, laminated glass seals, wipers and a recessed service grille.
	for end in [-1,1]:
		var plate=label(bus,"B • KC 1414",Vector3(4.32*end,.72,0),.076)
		plate.rotation.y=end*PI/2
	for side in [-1,1]:
		var logo=label(bus,"14    /    KIEZ MOBIL",Vector3(.02,.81,side*1.09),.195)
		logo.rotation.y=PI if side<0 else 0.
		var destination=label(bus,"14   LINDENVIERTEL",Vector3(-.08,2.53,side*1.118),.132)
		destination.rotation.y=logo.rotation.y
		destination.modulate=Color(GOLD)
	var signboard=label(bus,"14   LINDENVIERTEL",Vector3(-4.243,2.57,0),.145)
	signboard.rotation.y=-PI/2
	signboard.modulate=Color(GOLD)
	bus.add_child(blink)
	Kit.single(blink,"Busblinker")
	for j in 3:
		var person=preload("res://npc/person.gd").new()
		add_child(person)
		person.build(14+j)
		riders.append(person)
	var audio=AudioStreamWAV.new()
	var samples=PackedByteArray()
	for i in 11025:
		var v=TAU*i/11025.
		samples.append(clampi(roundi(128+19*sin(v*54.)+7*sin(v*108.+sin(v*3.))+4*sin(v*213.)),0,255))
	audio.mix_rate=11025
	audio.data=samples
	audio.loop_mode=AudioStreamWAV.LOOP_FORWARD
	audio.loop_end=samples.size()
	sound.stream=audio
	sound.unit_size=4.
	sound.max_distance=28.
	sound.volume_db=-24.
	bus.add_child(sound)

func blocks(p):
	if !is_visible_in_tree() or !bus.visible: return false
	if Rect2(6.23,8.52,3.8,1.06).has_point(p): return true
	# No moving wall as the bus leaves. Keep the curb and open step accessible.
	if absf(bus.position.x-10.72)>.001: return false
	var body=Rect2(6.3,10.03,8.84,2.52)
	if !body.has_point(p): return false
	var boarding=absf(p.x-8.4)<.41 and step_board.position.z< -1.16
	if boarding and p.y<10.41: return false
	# Anyone already on the roadway when it stops can walk out.
	var here=get_parent().get_parent().pos
	return !body.has_point(here) or (absf(here.x-8.4)<.41 and here.y<10.41 and (p.y>=10.41 or absf(p.x-8.4)>=.41))

const ENTER=-2.4
const LEAVE=26.6
static func course(t):
	var dx=maxf(0.,8.-t)-maxf(0.,t-16.)
	return 10.72+dx*absf(dx)*.98

# Place and heading of a parked car, by the seconds until its bay is free.
static func drive(bay,left):
	var offset=maxf(0.,left-64.)
	var leave=maxf(0.,5.-left)
	var ramp=smoothstep(.0,3.,offset+leave)
	return [Vector3(SPOTS[bay]+.93*(offset*offset-leave*leave),0,11.02+1.85*ramp),PI+.28*sin(ramp*PI)*(1 if leave>0 else -1),ramp]

# Seat of the passenger in the street, for the guest who rides along.
func passenger(bay,left):
	var place=drive(bay,left)
	var seat=vehicles[bay].get_meta("sitz")*.92
	var at=place[0]+seat.rotated(Vector3.UP,place[1])
	return [Vector2(at.x,at.z),wrapf(place[1]+PI/2.,-PI,PI),at.y]

func step(game,dt):
	var s=game.state
	var flags=s.get("district",0)
	visible=flags!=0 and game.playing
	if !visible:
		sound.stop()
		return
	for i in 4:
		parts[i].visible=bool(flags&(1 if i<2 else 8))
		var car=vehicles[i]
		var until=s.get("parking_until",[0.,0.,0.,0.])[i]
		var left=until-s.time
		car.visible=parts[i].visible and left>0
		vacancy[i].text="BELEGT" if left>0 else "FREI"
		vacancy[i].modulate=Color("f7b466" if left>0 else "95ffd2")
		if car.visible:
			var place=drive(i,left)
			car.position=place[0]
			car.rotation.y=place[1]
			for axle in ["Axle0","Axle1"]: car.get_node(axle).rotation.z=place[0].x/(.35*.92)
			car.get_node("Tuer").rotation.y=1.12*(game.guests.car_door(s,i) if game.guests.has_method("car_door") else 0.)
			indicators[i].visible=place[2]>0 and fmod(s.time,.72)<.36
	parts[4].visible=bool(flags&2)
	parts[5].visible=bool(flags&4)
	bus.visible=bool(flags&16)
	for j in 3: parts[6+j].visible=bus.visible and j==(2 if flags&64 else (1 if flags&32 else 0))
	if !bus.visible:
		sound.stop()
		for r in riders: r.hide()
		return
	var period=60 if flags&64 else 90
	var t=fposmod(s.time,period)
	var sign=parts[8 if flags&64 else (7 if flags&32 else 6)].get_node("Fahrplan")
	var next_departure=int(s.minute+fposmod(16.-t,period))
	var display="14  KIEZ CAFÉ\nAlle %d Min.\nAb %02d:%02d"%[period,int(next_departure/60)%24,next_departure%60]
	if sign.text!=display: sign.text=display
	# The bus drives in from beyond the town gate and leaves below the railway.
	var ride=clampf(t-period if t>period+ENTER else t,ENTER,LEAVE)
	var phase=ride-8.
	var dx=maxf(0.,-phase)-maxf(0.,phase-8.)
	var x=course(ride)
	var door_open=smoothstep(0.,.75,phase)*(1.-smoothstep(6.6,7.5,phase))
	step_board.position=Vector3(-2.32,.23,-.81-.44*door_open)
	bus.position=Vector3(x,0,11.28+1.8*smoothstep(0.,4.,absf(dx)))
	for j in 2:
		panels[j].position.x=-2.32+(-1 if j==0 else 1)*(.29+.61*door_open)
		wheels[j].rotation.z=-x/.42
	blink.visible=absf(dx)<3.3 and fmod(t,.76)<.38
	for j in 3:
		var rider=riders[j]
		var age=t-9.-j*1.18
		rider.visible=age>=-.41 and age<24.
		if j==2:
			for trip in s.get("travel",{}).values():
				if trip[0].y>10. and absf(trip[1]-(s.time-t+11.35))<.05: rider.hide()
		if !rider.visible: continue
		var walk=maxf(age-2.25,0.)
		var step_y=.27*(1.-smoothstep(.06,.32,age))+.14*(1.-smoothstep(-.28,-.04,age))
		var z=10.22-1.83*minf(.21,age)-1.63*smoothstep(1.36,2.25,age)
		rider.position=Vector3(8.4+1.93*smoothstep(.21,1.36,age)+walk*(1.24 if j!=1 else -1.35),step_y,z)
		rider.rotation.y=PI if walk==0. else (PI/2 if j!=1 else -PI/2)
		rider.walk(dt,1.)
	var outside=game.pos.y>6. and game.pos.y<21.5 and absf(game.pos.x)<49.
	if outside and absf(dx)<6. and game.sound.traffic_volume>0:
		sound.volume_db=-21.+linear_to_db(game.sound.traffic_volume)
		if !sound.playing: sound.play()
	elif sound.playing: sound.stop()
