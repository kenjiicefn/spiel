extends "res://stadt/filialraum.gd"
# The player's home from inside, built like a branch room further out on the map.
# The mesh keeps the places, the furniture follows the grades in s.home.
const Home=preload("res://spielsystem/zuhause.gd")
const FAR=1300.
const WIDE=80.
const BED=6
const DESK=7
const DOOR=8
const MESS=9
const NEWS=10
const TIN=11
const EXTRA=20
const LETTER=15
const GAME=16
const AWARDS=17
# Games that are played right at the furniture, in the order of Home.GAMES.
const TABLES=[preload("res://stadt/dartspiel.gd"),preload("res://stadt/flipperspiel.gd"),preload("res://stadt/billardspiel.gd")]
const PLAYS=["Dart spielen","Flipper spielen","Billard spielen"]
const IDLE={"Dartscheibe":"Pfeile","Flipper":"FlipperRuhe","Billardtisch":"Kugelsatz"}
const Corner=preload("res://stadt/zockerecke.gd")
const Arcade=preload("res://stadt/kiezkurier.gd")
# Ground the gaming corner needs: middle x, z, width and depth for desk, computer, chair and truss.
const DESKS=[[-.06,.37,1.15,.7],[-.06,.37,1.15,.7],[0.,.4,1.84,.78],[0.,.43,2.1,.86]]
# How far in front of a wide piece its sign stands.
const AHEAD={"Flipper":1.75,"Sportwagen":2.2,"Billardtisch":.9,"Modellbahn":.9}
var corner
var arcade
# The game in progress, its number and the furniture by name.
var table
var match_no=-1
var toys={}
var ray
var sitting=false
var seat=0.
var nudge=0.
var moving=[]
# Three moves for each evening task. The marker runs over the bar, a press inside
# the golden field is a good one. Whoever lets it run through still gets the task done.
const MOVES=[["Schneiden","Umrühren","Anrichten"],["Wasser aufdrehen","Temperatur treffen","Abtrocknen"],["Kleidung","Kartons","Abwasch"],["Sortieren","Aufhängen","Zusammenlegen"],["Hinsetzen","Durchatmen","Abschalten"],["Öffnen","Prüfen","Abheften"]]
const FIELD=[.62,.4,.74]
const SPAN=.085
const PACE=[.85,1.,1.15]
# Move, place of the marker, good ones so far, glow of the last press.
var beat=[]
# Lines over the first minute in bed.
const LINES=["Fünf Jahre Tassen gespült. In Cafés, die anderen gehören.","Die Heizung klopft, und über dir läuft der ganze Kiez vorbei.","Heute stehst du für dich selbst auf."]
var shown=""
var goals=[]
var wake=-1.
var line=""
var dark
var sleeping=false
var agent
var vacancy
var bulb=[]

static func spot(h): return Vector2(FAR+h*WIDE,0)
static func number(p): return clampi(roundi((p.x-FAR)/WIDE),0,4) if p.x>FAR-WIDE*.5 else -1
static func shell(h): return load("res://stadt/wohnungen/Wohnung%d.res"%h)
func inside(): return g.playing and number(g.pos)>=0
func story(): return Home.data(g.state).story if g.playing else 3
# The day stands still until the shop is bought, and in the morning until you leave.
func paused():
	return story()<3 or sleeping or (inside() and g.state.minute<=481. and !g.online)
func still(): return wake>=0. or sleeping or sitting

func visit():
	if g.lesson.active or g.build.active: g.message("Erst fertig werden")
	else:
		if g.seat_camera!=null: g.toggle_seat("")
		g.destination=-1
		enter_home()
		g.menu("")
		g.message("Zuhause   ·   "+Home.HOMES[Home.data(g.state).at][0])

func enter_home():
	var h=Home.data(g.state).at
	arrive(spot(h)+Vector2(shell(h).get_meta("plan").out[0],shell(h).get_meta("plan").out[1]-.8),0.)

# First steps of a new game: in bed, looking at the ceiling.
func wake_up(intro=false):
	var h=Home.data(g.state).at
	var at_bed=shell(h).get_meta("plan").start
	arrive(spot(h)+Vector2(at_bed[0],at_bed[1]),PI+at_bed[2])
	if intro: wake=0.

func go_out():
	if story()==0:
		g.message("Ohne dein Erspartes brauchst du gar nicht erst loszugehen")
		return
	if story()<3:
		arrive(Vector2(-9.5,8.6),-PI/2.)
		g.message("Der leere Laden ist gleich hier an der Ecke")
		return
	arrive(Vector2(0,7.2),0.)
	if g.state.minute<=481.: g.message("Tag %d   ·   %s"%[g.state.day,Home.mood(g.state)])

# A new café begins with the story, online or with a saved game it is long over.
func prologue():
	Home.begin(g.state)
	g.set_meta("anzeige",false)
	g.menu("")
	wake_up(true)

# Before the shop is bought only the pavement in front of it is open.
func fenced(p): return g.playing and story()<3 and p.x<500. and !Rect2(-14.,6.6,22.,3.2).has_point(p)

func clear(p):
	var h=number(p)
	if h<0: return false
	var data=plan if at==h and plan.has("solid") else shell(h).get_meta("plan")
	var q=p-spot(h)
	if absf(q.x)>data.size[0]/2.-BODY-.06 or absf(q.y)>data.size[1]/2.-BODY-.06: return false
	for b in data.block+data.get("solid",[]):
		if Rect2(b[0],b[1],b[2],b[3]).grow(BODY-.06).has_point(q): return false
	return true

func close():
	super.close()
	shown=""
	goals=[]
	bulb=[]
	moving=[]
	sitting=false
	corner=null
	arcade=null
	ray=null
	table=null
	toys={}

func piece(name,x,y,z,turn):
	var part=MeshInstance3D.new()
	part.name=name
	part.mesh=load("res://stadt/wohnungen/%s.res"%name)
	part.material_override=preload("res://kern/farbe.gd").coat(true)
	part.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	part.position=Vector3(x,y,z)
	part.rotation.y=turn
	part.layers=LAYER
	room.add_child(part)
	return part

# Everything that changes the furniture of the room.
func key():
	var h=Home.data(g.state)
	return str([h.at,h.items,h.extra,h.done&~16,h.story,Home.Post.open(g.state),Home.parts(g.state),Home.corner(g.state).tone,Home.corner(g.state).best>=Arcade.TABLE[0][1],g.state.get("awards",{}).size()])

func goal(id,x,z,height,text,order=-1): goals.append([id,x,z,height,text,order])

func open(h):
	close()
	at=h
	var mesh=shell(h)
	plan=mesh.get_meta("plan").duplicate(true)
	var s=g.state
	room=Node3D.new()
	room.name="Zuhause"
	g.add_child(room)
	room.position=Vector3(spot(h).x,0,0)
	var walls=MeshInstance3D.new()
	walls.mesh=mesh
	walls.material_override=preload("res://kern/farbe.gd").coat(true)
	walls.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	room.add_child(walls)
	var outside=MeshInstance3D.new()
	outside.name="Ausblick"
	outside.mesh=load("res://stadt/wohnungen/Aussicht%d.res"%h)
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
		lamp.omni_range=7.5 if h>1 else 6.
		lamp.omni_attenuation=.9
		lamp.light_energy=e[3]*.95
		lamp.light_color=Color(e[4])
		lamp.set_meta("power",lamp.light_energy)
		bulb.append(lamp)
	furnish()
	for part in room.find_children("*","VisualInstance3D",true,false):
		if part is Light3D: part.light_cull_mask=LAYER|1
		elif !(part is Label3D): part.layers=LAYER
	for sun in g.city.find_children("*","DirectionalLight3D",true,false): sun.light_cull_mask&=~LAYER

func furnish():
	for part in room.get_children():
		if part.has_meta("moebel"): part.free()
	shown=key()
	goals=[]
	spots=[]
	aim=-1
	busy=-1
	var s=g.state
	var home=Home.data(s)
	plan.solid=[]
	var parts=[]
	for k in 8:
		var e=plan.slots[k]
		parts.append(piece(Home.MODELS[k]+str(Home.grade(s,k)),e[0],.0,e[1],e[2]))
	moving=[]
	toys={}
	table=null
	var own=Home.extras_of(at)
	for k in own.size():
		if !Home.has_extra(s,own[k]): continue
		var e=plan.extras[k]
		parts.append(piece(Home.ART[own[k]],e[0],e[1],e[2],e[3]))
		dress(parts[-1],Home.ART[own[k]])
		toys[own[k]]=parts[-1]
		plan.solid.append_array(plan.foot[k])
		var ahead=Vector2(sin(e[3]),cos(e[3]))*AHEAD.get(Home.ART[own[k]],.5)
		if home.story>2: goal(EXTRA+k,e[0]+ahead.x,e[2]+ahead.y,1.5,PLAYS[game_of(own[k])] if game_of(own[k])>=0 else Home.EXTRAS[own[k]][0],44)
	if !Home.did(s,2):
		for k in 3: parts.append(piece(["Kleiderhaufen","Pizzastapel","Abwasch"][k],plan.mess[k][0],plan.mess[k][1],plan.mess[k][2],plan.mess[k][3]))
	if home.story<3:
		parts.append(piece("Zeitung",-1.8,.795,3.18,PI))
		if home.story==0: parts.append(piece("Keksdose",2.98,.885,-1.0,-PI/2.))
		goal(NEWS,-1.8,3.0,1.15,"Zeitung lesen")
		if home.story==0: goal(TIN,2.9,-1.0,1.35,"Keksdose öffnen",60)
	else:
		for t in Home.TASKS.size():
			if Home.did(s,t): continue
			var k=Home.TASKS[t][1]
			if k<0: goal(MESS,plan.mess[0][0],plan.mess[0][2],.75,Home.TASKS[t][0],42)
			else:
				var e=plan.slots[k]
				var ahead=Vector2(sin(e[2]),cos(e[2]))*[0,.45,.6,.6,.45,.45][k]
				goal(t,e[0]+ahead.x,e[1]+ahead.y,[0,1.35,1.5,1.15,1.15,1.5][k],Home.TASKS[t][0],40+t)
		var bed=plan.slots[0]
		goal(BED,bed[0]+sin(bed[2])*1.1,bed[1]+cos(bed[2])*1.1,1.2,"Schlafen gehen",50)
		var desk=plan.slots[4]
		if Home.did(s,5): goal(DESK,desk[0]+sin(desk[2])*.45,desk[1]+cos(desk[2])*.45,1.15,"Einrichten")
	if Home.Post.open(s)>=0:
		var mat=by_door()
		parts.append(piece("Brief",mat.x,.0,mat.y,0.))
		goal(LETTER,mat.x,mat.y,.75,"Brief lesen")
	if home.story>2 and !s.get("awards",{}).is_empty():
		var wall=preload("res://stadt/pokalwand.gd").build(at,s.awards,LAYER)
		parts.append(wall)
		room.add_child(wall)
		var front=wall.transform*Vector3(0,0,wall.AWAY[at])
		goal(AWARDS,front.x,front.z,1.75,"Erfolge ansehen")
	set_corner()
	goal(DOOR,plan.out[0],plan.out[1],1.6,"Hinausgehen")
	for e in goals:
		var mark=Tag.label(room,"",Vector3(e[1],e[3],e[2]),.05,"fff3d2")
		mount(mark)
		mark.set_meta("moebel",true)
		spots.append(mark)
	for part in parts: part.set_meta("moebel",true)

# What belongs to a big purchase: the lamp over the table, the train, the glowing floor.
func dress(part,name):
	var bits=[]
	match name:
		"Billardtisch": bits=[["Billardlampe",null],["Kugelsatz",null]]
		"Dartscheibe": bits=[["Pfeile",null]]
		"Flipper": bits=[["FlipperRuhe",null]]
		"Modellbahn":
			for k in 3: bits.append(["Zug" if k==0 else "Waggon",null])
		"DjPult": bits=[["DjPultL",0.],["Bodenrahmen",null],["Tanzboden",1.]]
		"Sportwagen": moving.append([part,"turn"])
	for k in bits.size():
		var bit=MeshInstance3D.new()
		bit.name=bits[k][0]
		bit.mesh=load("res://stadt/wohnungen/%s.res"%bits[k][0])
		bit.material_override=preload("res://kern/farbe.gd").coat(true)
		bit.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		bit.layers=LAYER
		part.add_child(bit)
		if bits[k][1]!=null:
			bit.material_override=Corner.glow("res://stadt/leuchten.gdshader",5)
			bit.material_override.set_shader_parameter("tiles",bits[k][1])
		if bits[k][0] in ["Bodenrahmen","Tanzboden"]: bit.position.z=2.25
		if name=="Modellbahn": moving.append([bit,"train",.16*k])
	if name=="DjPult":
		var lamp=OmniLight3D.new()
		part.add_child(lamp)
		lamp.position=Vector3(0,.7,2.1)
		lamp.omni_range=3.2
		lamp.light_energy=.9
		lamp.light_cull_mask=LAYER|1
		moving.append([lamp,"disco"])

# The little train on its track, see oval() in tests/stadt/anschaffungen.py.
static func track(way):
	var a=.39
	var r=.47
	var d=fposmod(way,4.*a+TAU*r)
	if d<2.*a: return Transform3D(Basis(),Vector3(d-a,0,r))
	d-=2.*a
	if d<PI*r: return Transform3D(Basis(Vector3.UP,d/r),Vector3(a+r*sin(d/r),0,r*cos(d/r)))
	d-=PI*r
	if d<2.*a: return Transform3D(Basis(Vector3.UP,PI),Vector3(a-d,0,-r))
	d=(d-2.*a)/r
	return Transform3D(Basis(Vector3.UP,PI+d),Vector3(-a-r*sin(d),0,-r*cos(d)))

func animate():
	for e in moving:
		if !is_instance_valid(e[0]): continue
		match e[1]:
			"turn": e[0].rotation.y=g.tick*.22
			"train":
				e[0].transform=track(g.tick*.34-e[2])
				e[0].position.y=.782
			"disco": e[0].light_color=Color.from_hsv(fmod(floorf(g.tick*2.)*.37,1.),.7,1.)

# Desk, screen and lights on their place, with the game on the screen.
func set_corner():
	corner=null
	arcade=null
	ray=null
	var s=g.state
	var own=Home.parts(s)
	if own.max()==0 or Home.data(s).story<3: return
	var z=Home.corner(s)
	corner=Corner.build(own,z.tone,z.best>=Arcade.TABLE[0][1])
	corner.set_meta("moebel",true)
	room.add_child(corner)
	var e=plan.zock
	corner.position=Vector3(e[0],0,e[1])
	corner.rotation.y=e[2]
	for part in corner.get_children(): part.layers=LAYER
	var desk=maxi(own[1]-1,0)
	var need=[]
	if own[1]: need.append(DESKS[desk])
	if own[0]: need.append([Corner.TOWER[desk],.33,.3,.55])
	if own[2]: need.append([0.,1.02,.5,.5])
	if own[4]>2: need.append([0.,.1,[1.98,2.36][own[4]-3],.25])
	var along=Vector2(cos(e[2]),-sin(e[2])).round()
	var ahead=Vector2(sin(e[2]),cos(e[2])).round()
	for b in need:
		var mid=Vector2(e[0],e[1])+along*b[0]+ahead*b[1]
		var half=(along*b[2]+ahead*b[3]).abs()*.5
		plan.solid.append([mid.x-half.x,mid.y-half.y,half.x*2.,half.y*2.])
	if own[4]>1:
		ray=OmniLight3D.new()
		corner.add_child(ray)
		ray.position=Vector3(0,1.5 if own[4]>2 else .9,.75)
		ray.omni_range=3.4
		ray.light_energy=[0.,0.,.7,1.,1.3][own[4]]
		ray.light_cull_mask=LAYER|1
		shine()
	if own[1]:
		arcade=Arcade.new()
		arcade.set_meta("moebel",true)
		room.add_child(arcade)
		arcade.setup(desk,maxi(own[0]-1,0),z.best)
		corner.get_meta("screen").set_shader_parameter("picture",arcade.get_texture())
		if !own[0]: corner.get_meta("screen").set_shader_parameter("dark",1.)
	var spot_at=Vector2(e[0],e[1])+ahead*.95
	goal(GAME,spot_at.x,spot_at.y,1.55,"Zocken" if Home.can_play(s) else "Zockerecke ausbauen")

# The light in the room follows the colour, in rainbow it wanders.
func shine():
	var tone=Corner.TONES[Home.corner(g.state).tone]
	ray.light_color=Color(tone) if tone else Color.from_hsv(fmod(g.tick*.13,1.),.75,1.)

# Straight from the menu into the chair.
func to_corner():
	if !inside() or arcade==null or !Home.can_play(g.state) or g.page!="": return
	sit()

func sit():
	sitting=true
	seat=0.
	for mark in spots: mark.hide()
	arcade.mode="title"
	arcade.hint=g.controls.named(g.tr("E   ·   Losfahren")+"        "+g.tr("Esc   ·   Aufstehen"))
	arcade.picture()
	g.timer=0.

func stand_up():
	sitting=false
	table=null
	shown=""

# Number of the game that belongs to an extra, or -1.
func game_of(n):
	for k in Home.GAMES.size():
		if Home.extra_of(k)==n: return k
	return -1

func play_at(k):
	var part=toys[Home.extra_of(k)]
	match_no=k
	table=TABLES[k].new()
	part.add_child(table)
	for bit in part.get_children():
		if str(bit.name)==IDLE[Home.GAMES[k][0]]: bit.hide()
	sitting=true
	seat=0.
	for mark in spots: mark.hide()
	g.timer=0.

# Dart, pinball and pool take the mouse, two directions and one button to hold.
func table_keys(e):
	if e is InputEventMouseMotion:
		table.look(e.relative*g.sensitivity/.0025)
		return true
	if e is InputEventMouseButton:
		if e.button_index==MOUSE_BUTTON_LEFT: table.button("click",e.pressed)
		if e.button_index==MOUSE_BUTTON_RIGHT: table.button("click2",e.pressed)
		return true
	if !(e is InputEventKey) or e.keycode in [KEY_F3,KEY_F11]: return false
	if e.echo: return true
	var keys=g.controls.keys
	var cross=e.device==g.controls.RELAYED
	if e.keycode==KEY_ESCAPE:
		if e.pressed: stand_up()
	elif e.keycode in [keys[2],KEY_LEFT] or (cross and e.keycode==KEY_Q): table.button("left",e.pressed)
	elif e.keycode in [keys[3],KEY_RIGHT] or (cross and e.keycode==KEY_F): table.button("right",e.pressed)
	elif e.keycode in [KEY_E,KEY_ENTER,KEY_SPACE]: table.button("fire",e.pressed)
	return true

func at_table(dt):
	seat=minf(1.,seat+dt*2.2)
	if g.controls.device>=0:
		var tilt=Vector2(Input.get_joy_axis(g.controls.device,JOY_AXIS_LEFT_X),Input.get_joy_axis(g.controls.device,JOY_AXIS_LEFT_Y))
		if tilt.length()>.18: table.look(tilt*dt*520.)
	var was=table.mode
	table.play(dt)
	for key in table.heard.slice(0,2): g.sound.play(key,.4)
	table.heard.clear()
	if was=="run" and table.mode=="over": g.send(Home.match_order(match_no,table.score))
	if !sitting: return
	var to=table.get_parent().global_transform*table.eye()
	g.cam.global_transform=g.cam.global_transform.interpolate_with(to,smoothstep(0.,1.,seat))

# Keys while the player sits in front of the screen, nothing else hears them.
func pressed(e):
	if !sitting: return false
	if table!=null: return table_keys(e)
	if e is InputEventMouseButton:
		if e.pressed and e.button_index==MOUSE_BUTTON_LEFT: fire()
		return true
	if !(e is InputEventKey): return false
	if e.keycode in [KEY_F3,KEY_F11]: return false
	if !e.pressed or e.echo: return true
	var keys=g.controls.keys
	# The cross of the gamepad arrives as Q and F, see kern/steuerung.gd.
	var cross=e.device==g.controls.RELAYED
	if e.keycode==KEY_ESCAPE: stand_up()
	elif e.keycode in [keys[2],KEY_LEFT] or (cross and e.keycode==KEY_Q): arcade.steer(-1)
	elif e.keycode in [keys[3],KEY_RIGHT] or (cross and e.keycode==KEY_F): arcade.steer(1)
	elif e.keycode in [KEY_E,KEY_ENTER,keys[0],keys[5],KEY_UP]: fire()
	return true

func fire():
	if arcade.mode=="run": arcade.hop()
	elif seat>=1.: arcade.begin()

func game(dt):
	seat=minf(1.,seat+dt*1.9)
	var was=arcade.mode
	if g.controls.device>=0:
		var tilt=Input.get_joy_axis(g.controls.device,JOY_AXIS_LEFT_X)
		if absf(tilt)>.6 and absf(nudge)<=.6: arcade.steer(int(signf(tilt)))
		nudge=tilt
	arcade.play(dt)
	for key in arcade.heard: g.sound.play(key,.3)
	arcade.heard.clear()
	if was=="run" and arcade.mode=="over":
		arcade.best=maxi(arcade.best,arcade.score)
		arcade.picture()
		g.send(Home.ORDER+Home.ROUND+int(arcade.score/10))
		if !sitting: return
	for part in corner.get_children():
		if str(part.name).begins_with("Stuhl"): part.visible=seat<.45
	# The eyes settle so that the picture fills most of the view.
	var area=Corner.AREA[Home.part(g.state,1)-1]
	var high=tan(deg_to_rad(g.cam.fov*.5))
	var wide=high*g.get_viewport().get_visible_rect().size.aspect()
	var away=maxf(area[3]/(1.24*high),area[2]/(1.72*wide))
	var to=corner.global_transform*Transform3D(Basis(),Vector3(area[0]+area[2]*.5,area[1]-area[3]*.5+.02,.28+away))
	var t=smoothstep(0.,1.,seat)
	g.cam.global_transform=g.cam.global_transform.interpolate_with(to,t)

# A free place on the floor close to the door.
func by_door():
	var door=Vector2(plan.out[0],plan.out[1]-.35)
	for step in [1.,1.25,.8,1.5,1.8]:
		for side in [1,-1]:
			if clear(spot(at)+door+Vector2(side*step,0)): return door+Vector2(side*step,0)
	return door+Vector2(0,-1.)

# Small plates show what is left to do, in the story only the next step.
func plates():
	var s=g.state
	for i in goals.size():
		var id=goals[i][0]
		var on=id<6 or id==MESS or id==TIN or id==NEWS
		if id==NEWS: on=!g.get_meta("anzeige",false)
		if id==TIN: on=g.get_meta("anzeige",false)
		if id==BED: on=Home.evening(s)
		if id==LETTER: on=true
		if id==DOOR: on=story() in [1,2]
		if id<BED and !Home.evening(s): on=false
		if id==MESS and !Home.evening(s): on=false
		if id==GAME: on=Home.evening(s) and Home.corner(s).rounds==0
		spots[i].visible=on and g.page=="" and !still() and busy<0
		if on: write(spots[i],g.tr(goals[i][4])+("   +%d"%Home.worth(s,goals[i][5]-40) if goals[i][5]>=40 and goals[i][5]<46 else ""))

func use():
	if busy>=0 and beat and !still():
		strike()
		return
	if still() or aim<0:
		if agent_near(): g.menu("kaufvertrag")
		return
	var e=goals[aim]
	match e[0]:
		DOOR: go_out()
		DESK: g.menu("zuhause")
		AWARDS: g.menu("erfolge")
		NEWS: g.menu("anzeige")
		BED: sleep()
		GAME:
			if Home.can_play(g.state): sit()
			else:
				g.screens.set_meta("home_look","zock")
				g.menu("zuhause")
		LETTER:
			g.set_meta("brief",-1)
			g.menu("brief")
		_ when e[0]>=EXTRA and game_of(Home.extras_of(at)[e[0]-EXTRA])>=0: play_at(game_of(Home.extras_of(at)[e[0]-EXTRA]))
		_:
			if busy<0:
				busy=aim
				work=0.
				beat=[0,0.,0,0.] if e[5]>=40 and e[5]<46 else []

func strike():
	var good=absf(beat[1]-FIELD[beat[0]])<=SPAN
	beat[2]+=int(good)
	beat[3]=1. if good else -1.
	g.sound.play("sale" if good else "click",.35)
	advance()

# The next move, after the third the task counts.
func advance():
	if goals[busy][0]==MESS:
		var bits=room.get_children().filter(func(n): return str(n.name) in ["Kleiderhaufen","Pizzastapel","Abwasch"])
		if beat[0]<bits.size(): bits[beat[0]].hide()
	beat[0]+=1
	beat[1]=0.
	if beat[0]<3: return
	var order=goals[busy][5]+30*int(beat[2]==3)
	busy=-1
	beat=[]
	g.send(Home.ORDER+order)

func sleep():
	if !Home.evening(g.state):
		g.message("Schlafen geht erst nach Feierabend")
		return
	if sleeping: return
	if !g.can_manage(1):
		g.message("Die Caféleitung beendet den Tag")
		return
	sleeping=true
	var layer=CanvasLayer.new()
	layer.layer=6
	g.add_child(layer)
	dark=ColorRect.new()
	dark.color=Color("0b1514")
	dark.set_anchors_preset(Control.PRESET_FULL_RECT)
	layer.add_child(dark)
	dark.modulate.a=0.
	var fade=g.create_tween()
	fade.tween_property(dark,"modulate:a",1.,.9)
	fade.tween_callback(next_morning)
	fade.tween_interval(.7)
	fade.tween_property(dark,"modulate:a",0.,1.1)
	fade.tween_callback(layer.queue_free)

func next_morning():
	g.send(Home.ORDER+50)
	sleeping=false
	wake_up()
	g.save()

# ------------------------------------------------------------ the empty shop

func street(dt):
	var due=story()<3
	if !due:
		if is_instance_valid(vacancy):
			vacancy.queue_free()
			vacancy=null
			agent=null
		return
	if is_instance_valid(vacancy):
		if agent:
			agent.walk(dt,0.)
			agent.express(agent.calm,0.,dt)
			var d=g.pos-Vector2(agent.position.x,agent.position.z)
			if d.length()<5.: agent.rotation.y=lerp_angle(agent.rotation.y,atan2(d.x,d.y),1.-exp(-4.*dt))
		return
	vacancy=Node3D.new()
	g.city.add_child(vacancy)
	var paper=MeshInstance3D.new()
	paper.name="Leerstand"
	paper.mesh=load("res://stadt/wohnungen/Leerstand.res")
	paper.material_override=preload("res://kern/farbe.gd").coat()
	vacancy.add_child(paper)
	agent=Person.new()
	vacancy.add_child(agent)
	agent.build(31,5)
	agent.position=Vector3(1.55,0,7.35)
	agent.fabric.set_shader_parameter("coat",Color("7a2733"))

func agent_near():
	if story()!=1 or inside() or !is_instance_valid(agent): return false
	var d=Vector2(agent.position.x,agent.position.z)-g.pos
	return d.length()<2.6 and d.normalized().dot(Vector2(-sin(g.yaw),-cos(g.yaw)))>.5

# What the quiet note on the left asks for.
func task():
	match story():
		0: return ["Die Kellerbude","Sieh dir die Zeitung auf dem Tisch an." if !g.get_meta("anzeige",false) else "Hol dein Erspartes aus der Keksdose."]
		1: return ["Der leere Laden","Geh zur Tür hinaus." if inside() else "Sprich mit Frau Brandt vor dem Eingang."]
	return []

func signed():
	g.send(Home.ORDER+61)
	g.sound.play("finish",.7)
	g.menu("")
	veil()
	g.pos=Vector2(0,7.2)
	g.yaw=0.
	start_work()

func start_work():
	g.save()
	if !g.lesson.seen: g.lesson.begin(g,true)
	else: g.lesson.starter(g)

func skip():
	wake=-1.
	line=""
	g.send(Home.ORDER+62)
	arrive(Vector2(0,7.2),0.)
	g.menu("")
	start_work()

func update(dt):
	var h=number(g.pos) if g.playing else -1
	if !g.playing:
		wake=-1.
		sleeping=false
		sitting=false
	if h<0:
		if at>=0: close()
		street(dt)
		if agent_near() and g.page=="":
			g.target=-15
			g.hint.show()
			g.hint.text="E   ·   "+g.tr("Mit %s sprechen")%"Frau Brandt"
		return
	# Somebody moved out while we were in the old home.
	if h!=Home.data(g.state).at:
		enter_home()
		h=number(g.pos)
	if h!=at: open(h)
	elif shown!=key() and !sitting: furnish()
	look_out()
	var here=g.pos-spot(h)
	for mark in spots: mark.rotation.y=atan2(here.x-mark.position.x,here.y-mark.position.z)
	if bulb and at==0: bulb[0].light_energy=bulb[0].get_meta("power")*(.72 if fmod(g.tick,7.3)<.09 or fmod(g.tick+.25,7.3)<.05 else 1.)
	if wake>=0.: dream(dt)
	animate()
	if is_instance_valid(ray) and Home.corner(g.state).tone==5: shine()
	if sitting:
		if table!=null: at_table(dt)
		else: game(dt)
		return
	aim=-1
	plates()
	if g.page!="" or g.build.active or still(): return
	var face=Vector2(-sin(g.yaw),-cos(g.yaw))
	var best=.35
	for k in goals.size():
		var d=Vector2(goals[k][1],goals[k][2])-here
		if d.length()>(2.3 if goals[k][0]!=DOOR else 1.6): continue
		var score=d.normalized().dot(face)-.1*d.length() if d.length()>.35 else .8
		if score>best:
			best=score
			aim=k
	if busy>=0:
		if aim!=busy:
			busy=-1
			beat=[]
			shown=""
		elif beat:
			beat[1]+=dt*PACE[beat[0]]
			beat[3]=move_toward(beat[3],0.,dt*2.5)
			if beat[1]>=1.: advance()
		else:
			work+=dt
			if work>=WORK:
				var order=goals[busy][5]
				busy=-1
				g.send(Home.ORDER+order)
				if order==60: g.sound.play("sale",.5)
				return
	if aim<0: return
	g.target=-15
	g.hint.show()
	if busy>=0 and beat: g.hint.hide()
	elif busy>=0: g.hint.text="%s   ·   %d %%"%[g.tr(goals[busy][4]),roundi(work/WORK*100)]
	else:
		g.hint.text="E   ·   "+g.tr(goals[aim][4])
		if goals[aim][0]==BED and Home.evening(g.state): g.hint.text+="   ·   "+g.tr("Arbeitsqualität morgen %d %%")%Home.rested(g.state)

# Lying in bed: the eyes open on the ceiling, three lines, then up.
func dream(dt):
	wake+=dt
	var t=wake
	line=LINES[mini(2,int(t/3.2))] if t<9.6 else ""
	var up=smoothstep(9.,11.2,t)
	var bed=plan.slots[0]
	var head=Vector3(spot(at).x+bed[0],.42,bed[1]+.45)
	g.cam.position=head.lerp(Vector3(g.pos.x,1.64,g.pos.y),up)
	g.cam.rotation=Vector3(lerpf(1.12-.12*sin(t*.4),0.,up),g.yaw+.1*sin(t*.5)*(1.-up),0.)
	if t>11.2:
		wake=-1.
		line=""
