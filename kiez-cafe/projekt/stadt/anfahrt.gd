extends Node3D
const Craft=preload("res://kern/crafts.gd")
const Detail=preload("res://produkte/barista.gd")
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
	var a=Craft.new(n,true)
	var m=Detail.new(n)
	if k in [0,3]:
		for side in [-1,1]:
			a.box(Vector3(side*2.52,.012,0),Vector3(.082,.017,2.14),WHITE)
			a.box(Vector3(0,.012,side*1.07),Vector3(5.1,.017,.068),WHITE)
		a.rod(Vector3(-2.31,0,-1.34),Vector3(-2.31,2.28,-1.34),.067,"939d9a")
		m.casing(Vector3(-2.31,2.02,-1.335),Vector3(.58,.68,.069),.042,"295b9b",.25)
		m.casing(Vector3(0,.026,-.998),Vector3(4.92,.109,.138),.033,"858983",.12)
		for x in [-1.62,1.62]:
			m.casing(Vector3(x,.082,-.958),Vector3(.67,.112,.187),.039,"303d40",.16)
			for dx in [-.19,.19]:
				a.box(Vector3(x+dx,.11,-.86),Vector3(.158,.048,.009),GOLD)
			a.box(Vector3(x,.016,.952),Vector3(.64,.02,.174),"263436")
			for i in 10: a.box(Vector3(x-.279+i*.062,.031,.952),Vector3(.021,.013,.162),"929f9f")
		for side in [-1,1]:
			for j in range(5): a.box(Vector3(2.42*side,.026,-.74+.37*j),Vector3(.067,.016,.169),GOLD,Vector3(0,side*.37,0))
		a.box(Vector3(-2.31,2.388,-1.331),Vector3(.61,.061,.17),GREEN)
		a.box(Vector3(-2.31,2.35,-1.262),Vector3(.52,.018,.041),"ffefb3",Vector3.ZERO,true)
		label(n,"P",Vector3(-2.31,2.04,-1.291),.38)
		label(n,"KIEZ",Vector3(-2.31,1.79,-1.29),.076)
	elif k==1:
		for j in 4:
			var x=(j-1.5)*.81
			for side in [-1,1]:
				var foot=Vector3(x,.035,.43*side)
				a.box(foot,Vector3(.142,.063,.17),GREEN)
				a.rod(foot,foot+Vector3.UP*.86,.062,"a7b3b4")
			a.rod(Vector3(x,.895,-.43),Vector3(x,.895,.43),.069,GREEN)
			a.box(Vector3(x,.48,0),Vector3(.046,.131,.83),GOLD)
	elif k==2:
		for side in [-1,1]:
			var p=Vector3(side*1.57,0,0)
			m.casing(p+Vector3.UP*.27,Vector3(1.11,.54,.69),.033,GREEN,.19)
			for i in 12:
				a.box(p+Vector3((i-5.5)*.088,.276,.346),Vector3(.071,.451,.026),"965d34")
				a.ball(p+Vector3(.394*cos(i*3.),.62+i%4*.084,.159*sin(i)),Vector3(.38,.41,.32),["35633c","739047","486f42"][i%3])
		a.rod(Vector3.ZERO,Vector3.UP*2.65,.094,GREEN)
		a.shape("pot",Vector3.UP*2.56,Vector3(.54,.32,.49),GREEN)
		a.ball(Vector3.UP*2.44,Vector3(.42,.12,.42),"ffdc98",true)
	else:
		n.add_child(preload("res://stadt/markt/Busbank.scn").instantiate())
		a.rod(Vector3(-1.7,0,0),Vector3(-1.7,2.49,0),.067,GREEN)
		a.shape("tube",Vector3(-1.7,2.37,0),Vector3(.74,.08,.74),GOLD,Vector3(PI/2,0,0))
		label(n,"H",Vector3(-1.7,2.37,.05),.47).modulate=Color(GREEN)
		m.casing(Vector3(-1.69,1.36,0),Vector3(.67,.91,.086),.027,GREEN,.2)
		var timetable=label(n,"14  KIEZ CAFÉ",Vector3(-1.69,1.53,.056),.067)
		timetable.name="Fahrplan"
		for j in 7: a.box(Vector3(-1.7,1.329-j*.047,.048),Vector3(.49-j%3*.065,.012,.007),WHITE)
		if k>=5:
			for x in [-1.34,1.35]:
				a.box(Vector3(x,1.24,-.35),Vector3(.081,2.48,.082),GREEN)
			m.casing(Vector3(0,2.5,0),Vector3(3.12,.126,1.36),.047,GREEN,.3)
			a.box(Vector3(0,2.43,.327),Vector3(2.55,.018,.091),"fff1c8",Vector3.ZERO,true)
			preload("res://produkte/manufaktur.gd").glass(n,Vector3(0,1.32,-.37),Vector3(2.65,2.17,.029))
	a.finish()
	return n

func accessible_bay(n):
	var a=Craft.new(n,true)
	# Flush boarding area on the pavement side of the western parking bay.
	a.box(Vector3(.15,.044,-1.49),Vector3(4.46,.012,.78),"305d90")
	for i in 10:
		a.box(Vector3(-1.83+i*.44,.054,-1.49),Vector3(.076,.01,.75),WHITE,Vector3(0,.35,0))
	var sign_base=Vector3(-2.31,2.016,-1.38)
	a.box(sign_base,Vector3(.51,.62,.045),"295b9b")
	var center=sign_base+Vector3(.035,-.086,-.034)
	for i in 18:
		var t=TAU*i/18.
		var u=TAU*(i+1)/18.
		a.rod(center+Vector3(cos(t),sin(t),0)*.115,center+Vector3(cos(u),sin(u),0)*.115,.022,WHITE)
	a.ball(center+Vector3(.028,.271,0),Vector3.ONE*.083,WHITE)
	a.rod(center+Vector3(.028,.21,0),center+Vector3(0,.049,0),.032,WHITE)
	a.rod(center+Vector3(0,.05,0),center+Vector3(-.14,.05,0),.032,WHITE)
	a.rod(center+Vector3(-.14,.05,0),center+Vector3(-.215,-.078,0),.032,WHITE)
	a.finish()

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
		var car=city.cars[i].duplicate(0)
		add_child(car)
		car.scale=Vector3.ONE*.92
		vehicles.append(car)
		var turn=Node3D.new()
		car.add_child(turn)
		for side in [-1,1]:
			Craft.new(turn).box(Vector3(side*2.18,.71,.68),Vector3(.056,.118,.24),"ff9d19",Vector3.ZERO,true)
		indicators.append(turn)
	for i in range(1,7):
		if i==3: continue
		var n=furniture(i)
		add_child(n)
		n.position=Vector3(-15.9 if i==1 else (-23. if i==2 else 8.44),0,9.12)
		parts.append(n)
	build_bus()

func pane(p,size,glass):
	var window=MeshInstance3D.new()
	window.mesh=BoxMesh.new()
	window.mesh.size=size
	window.position=p
	window.material_override=glass
	window.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	bus.add_child(window)

func cabin(a,m):
	# A raised floor hides the wheel arches. Leave the front door and aisle clear.
	a.box(Vector3(0,1.18,0),Vector3(8.06,.08,1.97),"555f62")
	for side in [-1,1]:
		a.rod(Vector3(-3.63,2.669,side*.37),Vector3(3.76,2.669,side*.37),.031,GOLD)
		for row in 7:
			if side<0 and row==1: continue
			var x=-3.37+row*1.12
			var base=Vector3(x,1.23,side*.637)
			a.rod(base,base+Vector3.UP*.38,.065,"748580")
			m.casing(base+Vector3.UP*.39,Vector3(.51,.123,.552),.047,"226365",.38)
			m.casing(base+Vector3(.236,.688,0),Vector3(.115,.62,.55),.042,"265254",.38)
			a.rod(base+Vector3(.24,.98,-.21),base+Vector3(.24,.98,.21),.029,GOLD)
			if row%2==0:
				a.rod(Vector3(x+.26,1.22,side*.37),Vector3(x+.26,2.67,side*.37),.03,GOLD)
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
					a.box(Vector3(-3.89,1.68,.56),Vector3(.25,.39,.66),"223438")
					a.rod(Vector3(-3.76,1.97,.41),Vector3(-3.76,1.97,.78),.046,"12282e")

func build_bus():
	add_child(bus)
	var m=Detail.new(bus)
	var a=Craft.new(bus,true)
	var glass=StandardMaterial3D.new()
	glass.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color=Color(.13,.31,.37,.24)
	glass.roughness=.17
	cabin(a,m)
	m.casing(Vector3(0,.84,0),Vector3(8.42,.97,2.12),.122,GREEN,.34)
	m.casing(Vector3(0,2.88,0),Vector3(8.36,.186,2.14),.074,WHITE,.26)
	m.casing(Vector3(.5,3.05,0),Vector3(3.7,.224,1.53),.063,"667474",.48)
	for k in 18: a.box(Vector3(.1+k*.11,3.168,0),Vector3(.043,.014,1.18),GREEN)
	for side in [-1,1]:
		pane(Vector3(4.09*side,2.,0),Vector3(.02,1.52,2.07),glass)
		for i in 7:
			if side<0 and i==1: continue
			var x=-3.48+1.16*i
			pane(Vector3(x,2.02,1.01*side),Vector3(1.15,1.55,.01),glass)
			a.box(Vector3(x-.54,2.02,1.067*side),Vector3(.076,1.57,.087),GREEN)
			a.box(Vector3(x,2.35,1.068*side),Vector3(1.12,.031,.011),"839891")
			a.box(Vector3(x,1.14,1.07*side),Vector3(1.16,.144,.034),GOLD)
		a.box(Vector3(-4.218,.732,.76*side),Vector3(.062,.194,.36),"fff4c2",Vector3.ZERO,true)
		a.box(Vector3(4.219,.731,.76*side),Vector3(.049,.22,.21),"f13a24",Vector3.ZERO,true)
		var door=Node3D.new()
		bus.add_child(door)
		panels.append(door)
		var d=Craft.new(door,true)
		d.box(Vector3(0,1.588,-1.115),Vector3(.579,2.39,.06),GREEN)
		d.box(Vector3(0,1.749,-1.151),Vector3(.502,1.97,.026),"1b3338")
		d.rod(Vector3(0,.864,-1.19),Vector3(0,1.99,-1.19),.022,GOLD)
		d.finish()
		var wheel=preload("res://stadt/strasse.gd").axle(bus,side*2.86,1)
		wheel.scale=Vector3(1.23,1.23,1.14)
		wheel.position.y=.396
		wheels.append(wheel)
	bus.add_child(step_board)
	var step_mesh=Craft.new(step_board,true)
	step_mesh.box(Vector3.ZERO,Vector3(1.14,.074,.46),"869496")
	for k in 6:
		step_mesh.box(Vector3(0,.039,-.165+k*.062),Vector3(1.09,.009,.02),"273336")
	step_mesh.box(Vector3(0,.027,-.224),Vector3(1.14,.039,.022),GOLD)
	step_mesh.finish()
	# Front mask, laminated glass seals, wipers and a recessed service grille.
	for end in [-1,1]:
		var nose=4.208*end
		m.casing(Vector3(nose,.51,0),Vector3(.19,.235,2.1),.072,"192b30",.45)
		m.casing(Vector3(nose*1.019,.72,0),Vector3(.036,.16,.59),.014,WHITE,.15)
		var plate=label(bus,"B • KC 1414",Vector3(4.32*end,.72,0),.076)
		plate.rotation.y=end*PI/2
		for j in 6:
			a.box(Vector3(nose,.87+.048*j,0),Vector3(.055,.027,1.34),"18282f")
		for side in [-1,1]:
			var z=side*.87
			a.rod(Vector3(nose,1.27,z),Vector3(nose,2.76,z),.055,"101e23")
			if end<0:
				a.rod(Vector3(-4.22,1.32,z*.32),Vector3(-4.22,1.63,z*.78),.019,"0c1419")
				a.rod(Vector3(-4.23,1.54,z*.14),Vector3(-4.23,1.68,z*.92),.024,"101919")
				a.rod(Vector3(-3.94,2.68,side),Vector3(-4.37,2.58,side*1.33),.035,"1c2a2a")
				m.casing(Vector3(-4.37,2.36,side*1.33),Vector3(.13,.5,.221),.053,GREEN,.37)
				m.casing(Vector3(-4.3,2.36,side*1.33),Vector3(.022,.418,.186),.009,"9cbdc3",.76)
			for j in 3:
				a.ball(Vector3(4.26*end,.749,side*(.705+.093*j)),Vector3(.068,.086,.076),"fff4d4" if end<0 else "ff4535",true)
	for side in [-1,1]:
		for axle in [-2.86,2.86]:
			for j in 14:
				var p=Vector3(axle,.397,side*1.102)
				var angle=PI*j/14.
				a.rod(p+.535*Vector3(cos(angle),sin(angle),0),p+.535*Vector3(cos(angle+PI/14.),sin(angle+PI/14.),0),.046,"222e32")
		for i in 7:
			if side<0 and i==1: continue
			var x=-3.48+i*1.16
			a.box(Vector3(x,2.719,side*1.101),Vector3(1.13,.052,.026),"82999d")
			a.box(Vector3(x+.26,2.03,side*1.087),Vector3(.044,1.17,.012),"486572",Vector3(0,0,-.32))
			if i in [2,3,4]:
				a.box(Vector3(x,.506,side*1.071),Vector3(1.144,.041,.013),GOLD)
				a.box(Vector3(x+.561,.833,side*1.071),Vector3(.012,.563,.015),"0f302d")
				a.box(Vector3(x+.39,.988,side*1.084),Vector3(.162,.031,.026),"afb9b5")
		var logo=label(bus,"14    /    KIEZ MOBIL",Vector3(.02,.81,side*1.09),.195)
		logo.rotation.y=PI if side<0 else 0.
		var destination=label(bus,"14   LINDENVIERTEL",Vector3(-.08,2.53,side*1.118),.132)
		destination.rotation.y=logo.rotation.y
		destination.modulate=Color(GOLD)
		for j in 8:
			a.box(Vector3(3.834,.587+.06*j,side*1.074),Vector3(.446,.029,.018),"132c30")
	var signboard=label(bus,"14   LINDENVIERTEL",Vector3(-4.243,2.57,0),.145)
	signboard.rotation.y=-PI/2
	signboard.modulate=Color(GOLD)
	a.finish()
	bus.add_child(blink)
	for side in [-1,1]: Craft.new(blink).box(Vector3(4.231*side,1.03,-.935),Vector3(.082,.124,.23),"ffab1b",Vector3.ZERO,true)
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
			var offset=maxf(0.,left-64.)
			var leave=maxf(0.,5.-left)
			var ramp=smoothstep(.0,3.,offset+leave)
			car.position=Vector3(SPOTS[i]+.93*(offset*offset-leave*leave),0,11.02+1.85*ramp)
			car.rotation.y=PI+.28*sin(ramp*PI)*(1 if leave>0 else -1)
			indicators[i].visible=ramp>0 and fmod(s.time,.72)<.36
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
	var wait_minutes=ceili(fposmod(16.-t,period))
	var display="14  KIEZ CAFÉ\nAlle %d Min.\nAb in %d Min."%[period,wait_minutes]
	if sign.text!=display: sign.text=display
	var phase=clampf(t-8.,-8.,16.)
	var dx=maxf(0.,-phase)-maxf(0.,phase-8.)
	var x=10.72+dx*absf(dx)*.98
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
