extends RefCounted
# The branches from inside. Each room owns a stretch of the map beyond x=500
# and only exists while somebody stands in it. The mesh brings its walking plan,
# seats, lamps and the three places where something can be done.
const Kit=preload("res://laden/einbau.gd")
const Net=preload("res://spielsystem/netz.gd")
const Local=preload("res://spielsystem/nachbarn.gd")
const Person=preload("res://npc/person.gd")
const Apron=preload("res://npc/schuerze.gd")
const Management=preload("res://spielsystem/management.gd")
const Tag=preload("res://laden/arbeitsplatz.gd")
const Arrival=preload("res://stadt/anfahrt.gd")
const CITIES=["HAMBURG","LEIPZIG","KOPENHAGEN","WARSCHAU","BREMEN","PRAG","DRESDEN","WIEN"]
const FIRST=600.
const STEP=60.
const LAYER=1<<13
const BODY=.24
const WORK=2.2
# Team colours per shop.
const COATS=["3f7566","2f6a78","d9702e","26343a","4f8a5c","4a2c1c"]
# Where the product only this shop sells stands, in front of the counter.
const SHOW=[[1.9,-2.1],[2.4,-1.1],[-1.7,-2.],[3.1,-1.85],[1.7,-2.3],[-.6,-2.2]]
# What the team sets up for the busy days: x, z, turn, width and depth on the floor.
const BUSY_SPOT=[[-4.5,1.7,PI/2.,.66,1.4],[3.6,2.5,PI,1.4,.66],[-3.8,4.5,PI,1.36,.66],[-1.65,3.6,PI/2.,.66,1.5],[-2.7,-2.15,0.,1.36,.62],[1.85,3.65,-PI/2.,.6,1.4]]
# A bigger shop has a second counter, the biggest one more table: x, z, turn.
const GROWN=[[[1.4,3.55,-PI/2.],[-3.6,-1.35,PI/2.]],[[2.05,2.1,PI],[-3.45,1.9,0.]],[[-3.95,-3.3,0.],[5.3,-2.05,PI/2.]],[[-5.25,-2.,0.],[-5.15,3.2,0.]],[[-4.8,2.85,PI/2.],[-5.,.35,PI/2.]],[[-5.1,-3.65,PI/2.],[-1.1,1.65,PI/2.]]]
var g
var room
var product
var booth
var at=-1
var plan={}
var spots=[]
var crew=[]
var guests=[]
var visitor
var chief
var train
# Hands of the station clock and the lines of the departure board.
var hands=[]
var board=[]
var departure=-1
# Paint of the world outside the windows.
var view
# The cup in the film of the cinema and its flame.
var film=[]
var home=Vector2(0,7.2)
var facing=0.
# The shop whose door is in front of us, or -1.
var door=-1
var aim=-1
var busy=-1
var work=0.

# A teammate may finish a job in the shop they are standing in.
func may_help(order,pos): return order>=Net.HELP and order<Net.HELP+4*Net.PLACES.size() and which(pos)==int((order-Net.HELP)/4)

static func middle(p): return Vector2(FIRST+p*STEP,0)
static func which(pos): return clampi(roundi((pos.x-FIRST)/STEP),0,Net.PLACES.size()+Local.SHOPS.size()-1) if pos.x>500 and pos.x<1250 else -1

# Rooms from number six on are the shops next door.
static func shop(p): return p-Net.PLACES.size()

static func refusal(s,p):
	if shop(p)>=0: return Local.closed(s,shop(p))
	var place=s.net.places[p]
	if !place.kind: return "Filiale fehlt"
	return "Umbau bis Tag %d"%place.ready if Net.building(s,p) else ""

func travel(p):
	var why=refusal(g.state,p)
	if why or g.lesson.active or g.build.active:
		g.message(why if why else "Erst fertig werden")
		return
	if g.seat_camera!=null: g.toggle_seat("")
	if g.pos.x<500:
		home=Vector2(0,7.2)
		facing=0.
		if shop(p)>=0:
			var at_door=Local.SHOPS[shop(p)][3]
			facing=0. if at_door.y>14. else PI
			home=at_door+Vector2(0,-.9 if at_door.y>14. else .9)
	arrive(middle(p)+Vector2(0,doorstep(p)),0.)
	g.menu("")
	if shop(p)>=0:
		g.message(Local.SHOPS[shop(p)][0])
		return
	g.message("%s · %s"%[Net.PLACES[p][0],Net.occasion(p,g.state.day)[0] if Net.occasion(p,g.state.day) else "Alltag"])

static func sheet(p): return load("res://stadt/filialen/Raum%d.res"%p)
static func doorstep(p): return sheet(p).get_meta("plan").size[1]/2.-1.1

func arrive(spot,yaw):
	g.pos=spot
	g.yaw=yaw
	g.pitch=0.
	g.jump_height=0.
	g.jump_speed=0.
	g.support_height=0.
	veil()

# A short dark moment hides the trip and the loading.
func veil():
	if g.shot: return
	var layer=CanvasLayer.new()
	layer.layer=5
	g.add_child(layer)
	var dark=ColorRect.new()
	dark.color=Color("0d1a18")
	dark.set_anchors_preset(Control.PRESET_FULL_RECT)
	dark.mouse_filter=Control.MOUSE_FILTER_IGNORE
	layer.add_child(dark)
	var fade=g.create_tween()
	fade.tween_interval(.15)
	fade.tween_property(dark,"modulate:a",0.,.45)
	fade.tween_callback(layer.queue_free)

func leave():
	arrive(home,facing)

func clear(p):
	var id=which(p)
	if id<0: return false
	var data=plan if id==at else sheet(id).get_meta("plan")
	var q=p-middle(id)
	if absf(q.x)>data.size[0]/2.-BODY-.06 or absf(q.y)>data.size[1]/2.-BODY-.06: return false
	for b in data.block:
		if Rect2(b[0],b[1],b[2],b[3]).grow(BODY-.04).has_point(q): return false
	return true

func walk(p,d): return p+d if clear(p+d) else p

func close():
	if is_instance_valid(room): room.queue_free()
	room=null
	at=-1
	plan={}
	spots=[]
	crew=[]
	guests=[]
	visitor=null
	chief=null
	train=null
	hands=[]
	board=[]
	departure=-1
	view=null
	film=[]
	product=null
	booth=null
	banner=null
	brewer=null
	aim=-1
	busy=-1

func figure(i,role,x,z,turn,tone=""):
	var a=Person.new()
	room.add_child(a)
	a.build(i,role)
	a.position=Vector3(x,0,z)
	a.rotation.y=turn
	if tone: a.fabric.set_shader_parameter("coat",Color(tone))
	return a

# The next person not in the room yet. Twelve faces go round before one returns,
# and a returning face wears the other coat: below 24 their own, from 24 on the street one.
static func stranger(i,faces):
	for widen in 3:
		for k in 36:
			var who=12+posmod(i-12+k,36)
			var free=true
			for j in faces.size():
				var same=faces[j]%12==who%12
				if same and (widen==0 or (widen==1 and (faces[j]>=24)==(who>=24)) or j>=faces.size()-5): free=false
			if free:
				faces.append(who)
				return who
	return i

# The teammate of the second counter comes right after the first one.
func grow(p):
	for k in clampi(g.state.net.places[p].size-1,0,2):
		var e=GROWN[p][k]
		var part=MeshInstance3D.new()
		part.name=["Theke","Tisch"][k]
		part.mesh=load("res://stadt/filialen/%s%d.res"%[part.name,p])
		part.material_override=preload("res://kern/farbe.gd").coat(true)
		part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		part.position=Vector3(e[0],0,e[1])
		part.rotation.y=e[2]
		room.add_child(part)
		var size=Vector2(1.5,1.2) if k==0 else Vector2(2.1,.75)
		if absf(sin(e[2]))>.5: size=Vector2(size.y,size.x)
		plan.block.append([e[0]-size.x/2.,e[1]-size.y/2.,size.x,size.y])
		var spot=func(x,z): return Vector2(e[0],e[1])+Vector2(x,z).rotated(-e[2])
		if k==0:
			var q=spot.call(0.,-.33)
			plan.staff.insert(1,[q.x,q.y,e[2]])
			continue
		for side in [-1,1]:
			# The station has a rail to lean on.
			var q=spot.call(side*.72,0.) if p!=1 else spot.call(side*.5,side*.42)
			if p==1: plan.stand.append([q.x,q.y,e[2]+(PI if side>0 else 0.)])
			else: plan.seats.append([q.x,q.y,e[2]-side*PI/2.,0.])

# Everybody behind a counter wears an apron in the colour of the shop.
func worker(i,role,x,z,tone,turn=0.):
	var a=figure(i,role,x,z,turn)
	Apron.fit(a,false,tone)
	return a

func open(p):
	close()
	at=p
	var s=g.state
	var mesh=sheet(p)
	plan=mesh.get_meta("plan").duplicate(true)
	room=Node3D.new()
	room.name="Filialraum"
	g.add_child(room)
	room.position=Vector3(middle(p).x,0,middle(p).y)
	var shell=MeshInstance3D.new()
	shell.mesh=mesh
	shell.material_override=preload("res://kern/farbe.gd").coat(true)
	shell.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	room.add_child(shell)
	view=null
	if ResourceLoader.exists("res://stadt/filialen/Blick%d.res"%p):
		var outside=MeshInstance3D.new()
		outside.name="Ausblick"
		outside.mesh=load("res://stadt/filialen/Blick%d.res"%p)
		view=ShaderMaterial.new()
		view.shader=preload("res://stadt/ausblick.gdshader")
		outside.material_override=view
		outside.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		room.add_child(outside)
		look_out()
	for e in plan.glass:
		var pane=Kit.pane(room,Vector3(e[0],e[1],e[2]),Vector3(e[3],e[4],.012))
		pane.rotation.y=e[5]
	for e in plan.lamps:
		var lamp=OmniLight3D.new()
		room.add_child(lamp)
		lamp.position=Vector3(e[0],e[1],e[2])
		lamp.omni_range=6.5
		lamp.omni_attenuation=.9
		lamp.light_energy=e[3]*.95
		lamp.light_color=Color(e[4])
	# Team, manager or partner, and as many guests as the day brings.
	var local=shop(p)
	var place=s.net.places[p] if local<0 else {"staff":1,"kind":3,"lead":0}
	if local<0: grow(p)
	for k in mini(plan.staff.size(),maxi(1,place.staff)):
		var a=worker(9+(p*3+k)%8,[9,6,3,0,7,2][(p+k*2)%6],plan.staff[k][0],plan.staff[k][1],Net.LOOKS[s.net.get("look",0)][1] if s.net.get("look",0) else COATS[p],plan.staff[k][2])
		crew.append(a)
	if local>=0:
		chief=figure([31,8,19,26][local],[2,5,11,8][local],plan.lead[0],plan.lead[1],plan.lead[2],["6f8f5a","5a3f34","c8603a","7a2733"][local])
		if local==0: Apron.fit(chief,false,"d8b9a0")
	elif place.kind==2 or place.lead>=0:
		const Visits=preload("res://spielsystem/besuche.gd")
		var who=Visits.face(place)
		chief=figure(who,who%12,plan.lead[0],plan.lead[1],plan.lead[2],Visits.coat(place))
	var wish=Net.demand(s,p)/float(maxi(1,Net.PLACES[p][4])) if local<0 else .8
	var hour=clampf(1.-absf(s.minute-780.)/620.,.35,1.)
	var faces=[]
	for list in [plan.seats,plan.stand]:
		for k in list.size():
			if hash([p,s.day,k,list==plan.seats])%100>=90.*minf(1.,wish*.75)*hour: continue
			var e=list[k]
			var a=figure(stranger(12+(s.day*5+k*7+p*11+(40 if list==plan.stand else 0))%36,faces),-1,e[0],e[1],e[2])
			if list==plan.seats:
				a.position.y=e[3]
				a.sit(1.)
			guests.append(a)
	if !plan.way.is_empty():
		visitor=figure(stranger(24+(s.day+p)%18,faces),-1,plan.way[0][0],plan.way[0][1],PI)
	if p==1:
		train=Node3D.new()
		room.add_child(train)
		var coach=MeshInstance3D.new()
		coach.mesh=load("res://stadt/filialen/Zug.res")
		coach.material_override=preload("res://kern/farbe.gd").coat(true)
		coach.rotation.y=PI
		train.add_child(coach)
		for k in 2:
			var hand=MeshInstance3D.new()
			hand.mesh=load("res://stadt/filialen/Uhrzeiger%d.res"%k)
			hand.material_override=preload("res://kern/farbe.gd").coat(true)
			hand.position=Vector3(-6.872+k*.01,2.2,0)
			hand.rotation.y=PI/2.
			room.add_child(hand)
			hands.append(hand)
		for row in 4:
			for column in 3:
				var text=Arrival.label(room,"",Vector3([-2.4,-1.1,2.1][column],2.85-row*.25,-2.814),.17)
				text.horizontal_alignment=HORIZONTAL_ALIGNMENT_LEFT
				text.modulate=Color("fff3d8" if column==1 else "ffc64a")
				board.append(text)
		station()
	if p==Net.PLACES.size()+3:
		for kind in ["Filmtasse","Filmflamme"]:
			var part=MeshInstance3D.new()
			part.mesh=load("res://stadt/filialen/%s.res"%kind)
			part.material_override=preload("res://kern/farbe.gd").coat(true)
			part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			room.add_child(part)
			film.append(part)
		play_film()
	for k in 3:
		var mark=Tag.label(room,"",Vector3(plan.spots[k][0],1.98,plan.spots[k][1]),.06 if local<0 else .05,"fff3d2")
		mount(mark)
		spots.append(mark)
	show_product()
	show_action()
	show_look()
	show_machine()
	refresh()
	# The sun stays outside: everything in here sits on a layer of its own.
	for part in room.find_children("*","VisualInstance3D",true,false):
		if part is Light3D: part.light_cull_mask=LAYER|1
		elif !(part is Label3D): part.layers=LAYER
	for sun in g.city.find_children("*","DirectionalLight3D",true,false): sun.light_cull_mask&=~LAYER

# Bought for thousands, so it stands where everybody sees it. Bought during a
# visit it appears at once.
func show_product():
	if product or shop(at)>=0: return
	# A partner allowed to sell a dish of their own shows it here as well.
	var place=g.state.net.places[at]
	if !place.get("special",false) and !(place.kind==2 and place.get("dish",false)): return
	product=MeshInstance3D.new()
	product.mesh=load("res://stadt/filialen/Hausprodukt%d.res"%at)
	product.material_override=preload("res://kern/farbe.gd").coat(true)
	product.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	product.position=Vector3(SHOW[at][0],0,SHOW[at][1])
	product.layers=LAYER
	room.add_child(product)
	plan.block.append([SHOW[at][0]-.22,SHOW[at][1]-.22,.44,.44])

# The new coffee machine a partner asked for covers the old one. Place and groups.
const BREWER=[[2.4,-2.8,2],[-2.2,-1.85,3],[-1.6,-3.15,2],[-1.5,-2.85,3],[1.,-3.05,2],[-1.1,-3.05,2]]
var brewer
func show_machine():
	if brewer or shop(at)>=0 or !g.state.net.places[at].get("boost",0): return
	brewer=MeshInstance3D.new()
	brewer.mesh=load("res://stadt/filialen/Neumaschine%d.res"%BREWER[at][2])
	brewer.material_override=preload("res://kern/farbe.gd").coat(true)
	brewer.position=Vector3(BREWER[at][0],1.03,BREWER[at][1])
	brewer.layers=LAYER
	room.add_child(brewer)

# One look for the whole chain: its banner hangs in every shop. Place and turn.
const BANNER=[[4.62,2.3,-4.49,0.],[4.6,2.25,-2.99,0.],[5.99,2.25,-2.4,-PI/2],[6.465,2.25,-2.2,-PI/2],[-4.72,2.1,-4.97,0.,.68],[4.5,2.25,-4.465,0.]]
var banner
func show_look():
	if shop(at)>=0: return
	var look=int(g.state.net.get("look",0))
	var name=str(g.state.brand)
	if banner!=null:
		if banner.get_meta("look")==[look,name]: return
		banner.queue_free()
		banner=null
	if !look: return
	banner=MeshInstance3D.new()
	banner.mesh=load("res://stadt/filialen/Kette%d.res"%look)
	banner.material_override=preload("res://kern/farbe.gd").coat()
	banner.set_meta("look",[look,name])
	var spot=BANNER[at]
	banner.position=Vector3(spot[0],spot[1],spot[2])
	banner.rotation.y=spot[3]
	if spot.size()>4: banner.scale=Vector3.ONE*spot[4]
	room.add_child(banner)
	var title=Arrival.label(banner,name,Vector3(0,-.235,.056),minf(.15,2.3/maxi(1,name.length())))
	title.modulate=Color("fff3df")
	banner.layers=LAYER

# Faces tell how a shop is doing: whoever runs it by mood or quality, the guests
# by the name of the shop, the crew by whether there are enough of them.
func tempers():
	if shop(at)>=0: return
	var place=g.state.net.places[at]
	if chief: chief.calm=clampf((place.mood-35.)/50. if place.kind==2 else (Net.quality(g.state,at)-Net.PLACES[at][6]+25.)/50.,.05,.95)
	for k in guests.size(): guests[k].calm=clampf((place.rep-25.)/60.+.06*(k%3-1),.1,.9)

# What stands on the free spot of the room today. An own team sets up what was
# paid for the busy day, a franchise partner brings something of their own.
func extra():
	if shop(at)>=0: return ""
	var place=g.state.net.places[at]
	if place.kind==2: return "Partner%d"%place.partner
	return "Aktion%d"%at if place.kind==1 and Net.busy(at,g.state.day) and Net.planned(g.state,at) else ""

# Nobody gets it on their feet or is shut in, it waits until they have stepped away.
func show_action():
	if shop(at)>=0: return
	var e=BUSY_SPOT[at]
	var foot=Rect2(e[0]-e[3]/2.,e[1]-e[4]/2.,e[3],e[4])
	var wanted=extra()
	var standing=str(booth.get_meta("stueck")) if booth!=null else ""
	if wanted==standing or (wanted!="" and foot.grow(1.2).has_point(g.pos-middle(at))): return
	var wall=[foot.position.x,foot.position.y,e[3],e[4]]
	if booth!=null:
		booth.queue_free()
		booth=null
		plan.block.erase(wall)
	if wanted=="": return
	booth=MeshInstance3D.new()
	booth.name="Aktion"
	booth.set_meta("stueck",wanted)
	booth.mesh=load("res://stadt/filialen/%s.res"%wanted)
	booth.material_override=preload("res://kern/farbe.gd").coat(true)
	booth.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	booth.position=Vector3(e[0],0,e[1])
	booth.rotation.y=e[2]
	booth.layers=LAYER
	room.add_child(booth)
	plan.block.append(wall)

# The day the trains fail, announced in spielsystem/ereignisse.gd.
func stranded():
	var event=g.state.get("event",{})
	return event.get("id",-1)==16 and event.day==g.state.day

# The clock shows the time of the game and the board the next four trains.
func station():
	var now=float(g.state.minute)
	for k in 2: hands[k].rotation.z=-TAU*fposmod(now/[720.,60.][k],1.)
	var next=ceili(now/9.)
	if next==departure: return
	departure=next
	for row in 4:
		var n=next+row
		var minute=n*9%1440
		board[row*3].text="%02d:%02d"%[minute/60,minute%60]
		board[row*3+1].text=g.tr("FÄLLT AUS") if stranded() else CITIES[n%CITIES.size()]
		board[row*3+2].text=str(n*5%9+1)

# Time of day, weather and season as the sky over the city has them.
func look_out():
	var sky=g.city.sky_env.sky.sky_material
	var evening=bool(g.state.evening)
	var glow=maxf(g.city.sunset,g.city.dusk)
	view.set_shader_parameter("sky_top",sky.sky_top_color)
	view.set_shader_parameter("sky_low",sky.sky_horizon_color)
	view.set_shader_parameter("night",1.-.35*glow if evening else .3*glow)
	view.set_shader_parameter("daylight",Color("ffffff" if g.state.get("weather",0)==0 else "c9d2da").lerp(Color("ffc39a"),glow))
	view.set_shader_parameter("season",Management.season(g.state))

# The film: a cup takes off behind the roofs, rests on the moon and flies on.
# Returns place on the screen, tilt, size and whether the engine burns.
static func scene(time):
	var t=fposmod(time,30.)
	if t<2.: return [Vector2(-2.1,.6),0.,.9,false]
	if t<12.:
		var q=(t-2.)/10.
		var a=Vector2(-2.1,.6).lerp(Vector2(-1.9,3.6),q)
		var b=Vector2(-1.9,3.6).lerp(Vector2(1.5,3.75),q)
		var c=Vector2(1.5,3.75).lerp(Vector2(1.5,2.95),q)
		var spot=a.lerp(b,q).lerp(b.lerp(c,q),q)
		return [spot,-.75*sin(PI*q)*(1.-.3*q),lerpf(.9,.5,q),q<.93]
	if t<22.: return [Vector2(1.5,2.95),.05*sin(t*1.7),.5,false]
	var up=(t-22.)/8.
	return [Vector2(1.5,2.95+2.2*up*up),0.,.5,true]

func play_film():
	var shot=scene(g.state.time)
	for k in 2:
		film[k].position=Vector3(shot[0].x,shot[0].y,-plan.size[1]/2.+.194)
		film[k].rotation.z=shot[1]
		film[k].scale=Vector3(shot[2],shot[2]*(1.+.14*sin(g.state.time*23.)*k),1.)
		# The valance hides the way out at the top.
		film[k].visible=shot[0].y<4.15 and (k==0 or shot[3])

# A small plate behind the words, so they never get lost in front of a menu.
func mount(mark):
	mark.visibility_range_end=6.5
	for kind in ["Hinweis","Hinweisspitze"]:
		var part=MeshInstance3D.new()
		part.name=kind
		part.mesh=load("res://stadt/filialen/%s.res"%kind)
		part.material_override=preload("res://kern/farbe.gd").coat()
		part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		part.visibility_range_end=6.5
		part.position.z=-.006
		mark.add_child(part)

# Words on a plate of matching width.
func write(mark,text):
	if mark.text==text: return
	mark.text=text
	mark.get_node("Hinweis").scale.x=mark.font.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,mark.font_size).x*mark.pixel_size+.1

func refresh():
	if shop(at)>=0:
		for k in spots.size():
			var offer=Local.OFFERS[shop(at)][k]
			spots[k].visible=!(offer[3]==2 and Local.owned(g.state,shop(at),k))
			write(spots[k],"%s · %d €"%[g.tr(offer[0]),offer[1]])
		return
	var done=Net.helped(g.state,at)
	for k in spots.size():
		spots[k].visible=!(done&(1<<k))
		write(spots[k],g.tr(Net.JOBS[at][k]))

# Where a visitor is on the way to the counter and back.
static func stroll(way,time):
	var length=0.
	for i in way.size()-1: length+=Vector2(way[i][0],way[i][1]).distance_to(Vector2(way[i+1][0],way[i+1][1]))
	var t=fposmod(time,length/.55+13.)
	var gone=t*1.1
	var back=false
	if gone>length:
		if gone<length+11.: return [Vector2(way[-1][0],way[-1][1]),PI,false,false]
		gone=2.*length-(gone-11.)
		back=true
	if gone<0.: return [Vector2(way[0][0],way[0][1]),0.,false,true]
	for i in way.size()-1:
		var a=Vector2(way[i][0],way[i][1])
		var b=Vector2(way[i+1][0],way[i+1][1])
		var l=a.distance_to(b)
		if gone<=l or i==way.size()-2:
			var d=(a-b) if back else (b-a)
			return [a.lerp(b,clampf(gone/l,0.,1.)),atan2(d.x,d.y),true,false]
		gone-=l
	return [Vector2(way[0][0],way[0][1]),0.,false,true]

func report():
	var s=g.state
	if shop(at)>=0:
		var i=shop(at)
		var all=Local.data(s).spent
		var spent=all[i] if i<all.size() else 0
		return "%s · %s"%[Local.SHOPS[i][1],g.tr(["Schön, dass du da bist. Was darf es sein?","Danke für deine Treue, das hilft uns sehr","Ohne dich gäbe es uns hier nicht mehr"][int(spent>=100)+int(spent>=600)])]
	var place=s.net.places[at]
	var day=Net.forecast(s)[at]
	var name=Net.PARTNERS[place.partner][0] if place.kind==2 else Net.LEADS[place.lead][0]
	if place.kind==2 and place.get("wish",-1)>=0: return "%s %s"%[name,g.tr(Net.WISHES[place.wish][0])]
	if place.kind==2:
		return "%s · %s"%[name,g.tr("Die Gebühr drückt gerade sehr" if place.mood<45 else ("Läuft gut, schau dich ruhig um" if place.mood>=65 else "Es geht, mehr Freiheit wäre schön"))]
	var next=Net.upcoming(at,s.day)
	if day[1]>day[0]*.15: return "%s · %s"%[name,g.tr("%d Gäste gehen heute leer aus, uns fehlen Hände")%day[1]]
	if Net.quality(s,at)<Net.PLACES[at][6]: return "%s · %s"%[name,g.tr("Die Gäste hier erwarten besseren Kaffee")]
	if next and next[1]<=3: return "%s · %s"%[name,g.tr("Morgen   ·   %s")%g.tr(next[0][0]) if next[1]==1 else g.tr("In %d Tagen: %s")%[next[1],g.tr(next[0][0])]]
	return "%s · %s"%[name,g.tr("Heute rechnen wir mit %d Gästen und %+d €")%[day[0],day[6]]]

func enter():
	var i=door
	if g.shot or Local.closed(g.state,i)=="": travel(Net.PLACES.size()+i)
	else: g.message(Local.closed(g.state,i))

# Front doors of the neighbours, seen from the pavement.
func doors():
	door=-1
	g.get_tree().set_group("posies","visible",Local.left(g.state,0)>0)
	if !g.playing or g.page!="" or g.build.active or g.lesson.active or g.jump_height>0. or absf(g.pos.y-14.)>9.: return
	# A parcel for the same house comes first.
	if g.state.carrier==g.multiplayer.get_unique_id() or !(g.target in [-1,5,6,7]): return
	var face=Vector2(-sin(g.yaw),-cos(g.yaw))
	for i in Local.SHOPS.size():
		var d=Local.SHOPS[i][3]-g.pos
		if d.length()>1.9 or d.normalized().dot(face)<.7: continue
		door=i
		g.target=-14
		g.hint.show()
		var why=Local.closed(g.state,i)
		g.hint.text=why if why else "E   ·   %s"%(g.tr("%s betreten")%Local.SHOPS[i][0])

func use():
	if at<0:
		if door>=0: enter()
		return
	if shop(at)>=0 and aim>=0 and aim<3:
		g.send(Local.ORDER+shop(at)*3+aim)
		return
	if aim==3: leave()
	elif aim==4:
		# Shops next door only have a word to spare.
		if shop(at)>=0: g.message(report())
		else: g.menu("besuch")
	elif aim>=0 and busy<0:
		busy=aim
		work=0.

func update(dt):
	var p=which(g.pos) if g.playing else -1
	if p<0:
		if at>=0: close()
		doors()
		return
	if refusal(g.state,p):
		leave()
		return
	if p!=at: open(p)
	show_product()
	show_action()
	show_look()
	show_machine()
	tempers()
	var here=g.pos-middle(p)
	for mark in spots:
		mark.rotation.y=atan2(here.x-mark.position.x,here.y-mark.position.z)
	for a in crew+guests+([chief] if chief else []):
		a.walk(dt,0.)
		a.express(a.calm,0.,dt)
	if chief:
		var d=here-Vector2(chief.position.x,chief.position.z)
		if d.length()<3.2: chief.rotation.y=lerp_angle(chief.rotation.y,atan2(d.x,d.y),1.-exp(-4.*dt))
	if visitor:
		var pose=stroll(plan.way,g.state.time)
		visitor.visible=!pose[3] and pose[0].distance_squared_to(here)>.16
		visitor.position=Vector3(pose[0].x,0,pose[0].y)
		visitor.rotation.y=lerp_angle(visitor.rotation.y,pose[1],1.-exp(-8.*dt))
		visitor.walk(dt,float(pose[2]))
	if film: play_film()
	if view: look_out()
	if train:
		station()
		# Comes in, waits at the platform and leaves, once every 48 seconds.
		var t=fposmod(g.state.time,48.)
		var x=0.
		if t<7.: x=-34.*pow(1.-t/7.,2.)
		elif t>19.: x=34.*pow(minf(1.,(t-19.)/7.),2.)
		train.position=Vector3(x,.15,plan.size[1]/2.+4.05)
		train.visible=t<27. and !stranded()
	aim=-1
	if g.page!="" or g.build.active: return
	refresh()
	var face=Vector2(-sin(g.yaw),-cos(g.yaw))
	var best=.35
	var goals=plan.spots.duplicate()
	goals.append([0,plan.size[1]/2.])
	goals.append([chief.position.x,chief.position.z] if chief else [INF,INF])
	for k in goals.size():
		if k<3 and !spots[k].visible: continue
		var d=Vector2(goals[k][0],goals[k][1])-here
		if !d.is_finite() or d.length()>(2.3 if k!=3 else 1.7): continue
		var score=d.normalized().dot(face)-.1*d.length() if d.length()>.35 else .8
		if score>best:
			best=score
			aim=k
	if busy>=0:
		if aim!=busy: busy=-1
		else:
			work+=dt
			if work>=WORK:
				g.send(Net.HELP+at*4+busy)
				busy=-1
	if aim<0: return
	g.target=-14
	g.hint.show()
	if busy>=0: g.hint.text="%s   ·   %d %%"%[g.tr(Net.JOBS[at][busy]),roundi(work/WORK*100)]
	elif aim<3 and shop(at)>=0: g.hint.text="E   ·   %s   ·   %s"%[spots[aim].text,g.tr(Local.OFFERS[shop(at)][aim][2])]
	elif aim<3: g.hint.text="E   ·   "+g.tr(Net.JOBS[at][aim])
	elif shop(at)>=0: g.hint.text="E   ·   "+(g.tr("Hinausgehen") if aim==3 else g.tr("Mit %s sprechen")%Local.SHOPS[shop(at)][1])
	else: g.hint.text="E   ·   "+(g.tr("Zurück zum Café") if aim==3 else g.tr("Mit %s sprechen")%(Net.PARTNERS[g.state.net.places[at].partner][0] if g.state.net.places[at].kind==2 else Net.LEADS[g.state.net.places[at].lead][0]))
