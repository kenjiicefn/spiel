extends Node3D
const Form=preload("res://produkte/barista.gd")
const Craft=preload("res://kern/crafts.gd")
const WOOD="965b39"
const DARK="182029"
var tv=Node3D.new()
var console=Node3D.new()
var ball
var paddles=[]
var screen
var film=Node3D.new()
var match_view=Node3D.new()

func setup(city):
	name="Teamzimmer"
	city.wing.store.add_child(self)
	hide()
	var a=Craft.new(self,true)
	var m=Form.new(self)
	for z in [-10.,-14.4]: a.box(Vector3(9,1.77,z),Vector3(6,.18+3.36,.18),"59766e")
	a.box(Vector3(12,1.77,-12.2),Vector3(.18,3.54,4.4),"e0d1b4")
	a.box(Vector3(9,3.55,-12.2),Vector3(6,.15,4.4),"eee4d7")
	for k in 23:
		a.box(Vector3(9,-.055,-10.11-k*.19),Vector3(6,.11,.189),[WOOD,"865337","a56842"][k%3])
	for k in 28:
		a.box(Vector3(7.245+k*.13,1.7,-14.267),Vector3(.085,3.4,.09),WOOD)
	for z in [-11.2,-12.8]:
		a.box(Vector3(6,1.27,z),Vector3(.24,2.54,.1),DARK)
	a.box(Vector3(6,2.57,-12),Vector3(.24,.13,1.7),DARK)
	var label=city.signpost("T E A M",5.86,2.86,-12,.14,-PI/2)
	label.reparent(self,false)
	for x in [7.6,10.4]:
		a.rod(Vector3(x,3.55,-12),Vector3(x,2.8,-12),.018,DARK)
		m.turn(Vector3(x,2.56,-12),[[214,0],[215,15],[79,198],[54,227],[0,227]],"bf8051",.49)
		a.ball(Vector3(x,2.558,-12),Vector3(.315,.045,.315),"fff0cd",true)
	# Upholstery, bent legs, piping and individual seat cushions.
	m.casing(Vector3(8.95,.26,-10.76),Vector3(3.47,.26,1.08),.09,"163b3a",0.)
	for x in [7.38,10.52]:
		for z in [-10.37,-11.12]: a.rod(Vector3(x,.185,z),Vector3(x,.01,z-.06),.068,DARK)
		m.casing(Vector3(x,.528,-10.78),Vector3(.26,.41,1.09),.088,"235652",0.)
	for x in [8.4,9.5]:
		m.casing(Vector3(x,.46,-10.87),Vector3(1.086,.164,.87),.065,"31706a",0.)
		m.casing(Vector3(x,.826,-10.35),Vector3(1.087,.81,.24),.108,"285e5a",0.).rotation.x=-.14
		a.rod(Vector3(x-.48,.483,-11.302),Vector3(x+.48,.483,-11.302),.012,"8ab99e")
		for dx in [-.24,0,.24]: a.ball(Vector3(x+dx,.83,-10.475),Vector3.ONE*.039,"143831")
	for side in [-1,1]:
		m.casing(Vector3(8.95+side*1.26,.77,-10.78),Vector3(.35,.52,.56),.126,"dc974b",0.).rotation.z=.22*side
	a.box(Vector3(9,.009,-12.15),Vector3(3.95,.014,1.62),"b27551")
	for j in 17: a.box(Vector3(7.2+j*.225,.018,-12.15),Vector3(.018,.004,1.54),"f3c397")
	m.casing(Vector3(9,.36,-13.93),Vector3(3.13,.53,.49),.034,WOOD,0.)
	for j in 3:
		a.box(Vector3(8+j,.36,-13.672),Vector3(.973,.47,.03),"593b2b")
		a.box(Vector3(8+j,.49,-13.64),Vector3(.35,.022,.03),"cf9c5e")
	a.finish()
	city.wing.light(self,Vector3(9,2.39,-12))
	add_child(tv)
	add_child(console)
	Form.new(tv).casing(Vector3(9,1.63,-14.107),Vector3(2.58,1.483,.104),.046,DARK,.37)
	screen=Craft.new(tv).box(Vector3(9,1.63,-14.049),Vector3(2.496,1.396,.013),"162d48",Vector3.ZERO,true)
	tv.add_child(film)
	tv.add_child(match_view)
	var f=Craft.new(film,true)
	f.ball(Vector3(9.51,1.81,-14.029),Vector3(.51,.51,.01),"ffb66c",true)
	for k in 18:
		var h=.18+.49*absf(sin(k*4.92))
		f.box(Vector3(7.84+k*.136,.94+h*.5,-14.01),Vector3(.134,h,.012),"172033")
		for r in int(h/.099): f.box(Vector3(7.84+k*.136,1.+r*.094,-13.999),Vector3(.052,.032,.006),"efaf75",Vector3.ZERO,true)
	f.finish()
	var game=Craft.new(match_view)
	ball=game.ball(Vector3.ZERO,Vector3(.079,.079,.014),"ffeabe",true)
	for side in [-1,1]:
		paddles.append(game.box(Vector3(9+side*1.11,1.6,-14.02),Vector3(.046,.29,.012),"53edc3" if side<0 else "ff9268",Vector3.ZERO,true))
	for j in 11: game.box(Vector3(9,1.03+.119*j,-14.034),Vector3(.009,.058,.006),"8797ac")
	var pad=Form.new(console)
	pad.casing(Vector3(9,.693,-13.91),Vector3(.66,.124,.319),.04,DARK,.42)
	var c=Craft.new(console,true)
	c.box(Vector3(9,.715,-13.744),Vector3(.52,.006,.008),"5acff7",Vector3.ZERO,true)
	for x in [8.44,9.56]:
		pad.casing(Vector3(x,.683,-13.87),Vector3(.255,.071,.15),.033,"f1e8dc",0.)
		for d in [-1,1]:
			c.ball(Vector3(x+d*.092,.669,-13.795),Vector3(.078,.08,.157),"dfd7cf")
			c.ball(Vector3(x+d*.046,.731,-13.83),Vector3(.035,.035,.035),DARK)
		for j in 4: c.ball(Vector3(x+.082+.019*sin(j*PI/2),.722,-13.89+.018*cos(j*PI/2)),Vector3.ONE*.012,"33b3d2")
	c.finish()

func sync(s):
	var level=s.get("break_room",0) if s.projects[0] else 0
	visible=level>0
	tv.visible=level>=2
	console.visible=level>=3
	if !tv.visible: return
	var playing=console.visible and (s.care_pos.distance_to(Vector2(9.5,-11.45))<.08 or (s.crew[0]==1 and s.pickup<0 and s.duty[0]))
	film.visible=!playing
	match_view.visible=playing
	var t=s.time
	if playing:
		ball.position=Vector3(9+1.045*(pingpong(t*1.2,2.)-1.),1.63+.55*(pingpong(t*.95,2.)-1.),-14.003)
		for k in 2: paddles[k].position.y=lerpf(1.63,ball.position.y,clampf(1.-absf(paddles[k].position.x-ball.position.x)*.5,0.,1.))
	else: film.position.x=.018*sin(t*.4)

func inside(p):
	if !visible: return false
	if p.x<6.36: return absf(p.y+12)<.49
	if p.x>11.61 or p.y> -10.38 or p.y< -14.: return false
	if p.x>6.98 and p.x<10.92 and p.y> -11.42: return false
	return absf(p.x-9)>1.83 or p.y> -13.32
